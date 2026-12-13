// rows.mjs: add rows to a Postgres table, or count them, through kubectl exec (lab 22.4, a copy of challenge 7's).
// The same file as challenge 7's, with the guard changed to kind-kc-c22.
//
//   node rows.mjs <app-label> add <n> [--table <name>]
//   node rows.mjs <app-label> count [--table <name>]
//
// It checks the context first (only kind-kc-c22), waits up to 120 s for a ready Pod with the
// label app=<app-label> that is not being deleted, and runs psql inside its postgres container
// over the local socket. The default table is orders.
//
// As a module (run.mjs imports it after its own guard(22)):
//   countRows(appLabel, table)   the number of rows, or null when the table does not exist
//   addRows(appLabel, n)         creates orders if needed and adds n sample rows
//   readyPod(appLabel, opts)     the newest ready Pod of that label (waits up to 120 s)
//   psql(pod, sql)               runs one SQL text in that Pod and returns psql's output

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, waitFor } from "../../toolkit/kube.js";

const TABLE = /^[a-z_]+$/;
const LABEL = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;

export class NoReadyPod extends Error {}

function checkTable(table) {
  if (!TABLE.test(table)) throw new Error(`--table ${table}: use lowercase letters and _ only`);
  return table;
}

function isReady(pod) {
  if (pod.metadata?.deletionTimestamp) return false;
  if (pod.status?.phase !== "Running") return false;
  return (pod.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
}

/**
 * Waits for a ready Pod with app=<appLabel> that is not being deleted and is not in
 * `exclude` (a list of Pod names or UIDs). Returns { name, uid }.
 */
export async function readyPod(appLabel, opts = {}) {
  if (!LABEL.test(appLabel)) throw new Error(`${appLabel} is not a label value`);
  const timeoutMs = opts.timeoutMs ?? 120000;
  const exclude = new Set(opts.exclude ?? []);
  try {
    return await waitFor(() => {
      const list = kubectlJson(["get", "pods", "-l", `app=${appLabel}`]);
      const ready = list.items
        .filter(isReady)
        .filter((p) => !exclude.has(p.metadata.name) && !exclude.has(p.metadata.uid))
        .sort((a, b) => String(b.metadata.creationTimestamp).localeCompare(String(a.metadata.creationTimestamp)));
      return ready.length ? { name: ready[0].metadata.name, uid: ready[0].metadata.uid } : null;
    }, timeoutMs, { intervalMs: 2000, showError: false });
  } catch {
    throw new NoReadyPod(`no ready Pod with app=${appLabel} after ${Math.round(timeoutMs / 1000)} s`);
  }
}

/** Runs SQL in the Pod's postgres container: psql -U kapra -d kapra -v ON_ERROR_STOP=1 -tAc "<sql>". */
export function psql(pod, sql) {
  return kubectl(["exec", pod, "-c", "postgres", "--", "psql", "-U", "kapra", "-d", "kapra", "-v", "ON_ERROR_STOP=1", "-tAc", sql]).trim();
}

function lastLine(out) {
  const lines = out.split("\n").map((s) => s.trim()).filter(Boolean);
  return lines.length ? lines[lines.length - 1] : "";
}

/** Rows in the table of one Pod, or null when the table does not exist. */
export function countIn(pod, table = "orders") {
  checkTable(table);
  const exists = lastLine(psql(pod, `SELECT to_regclass('${table}') IS NOT NULL`));
  if (exists !== "t") return null;
  return Number(lastLine(psql(pod, `SELECT count(*) FROM ${table}`)));
}

/** Creates the table if needed and adds n sample rows in one Pod. */
export function addIn(pod, n, table = "orders") {
  checkTable(table);
  if (!Number.isInteger(n) || n < 1 || n > 100000) throw new Error(`add ${n}: use a whole number from 1 to 100000`);
  psql(pod, `CREATE TABLE IF NOT EXISTS ${table} (id serial PRIMARY KEY, item text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`);
  psql(pod, `INSERT INTO ${table} (item) SELECT 'sample order ' || g FROM generate_series(1, ${n}) g`);
}

/** The number of rows in the table, from the ready Pod of app=<appLabel>; null for no such table. */
export async function countRows(appLabel, table = "orders") {
  const pod = await readyPod(appLabel);
  return countIn(pod.name, table);
}

/** Adds n rows to orders in the ready Pod of app=<appLabel>. */
export async function addRows(appLabel, n) {
  const pod = await readyPod(appLabel);
  addIn(pod.name, n, "orders");
}

export function countLine(table, n) {
  return n === null ? `${table}: no such table` : `${table}: ${n} ${n === 1 ? "row" : "rows"}`;
}

const USAGE = "usage: node rows.mjs <app-label> add <n> [--table <name>]\n       node rows.mjs <app-label> count [--table <name>]";

async function main(argv) {
  guard(22, { quiet: true });
  console.log("context kind-kc-c22: ok");
  const args = [...argv];
  let table = "orders";
  const t = args.indexOf("--table");
  if (t !== -1) {
    table = args[t + 1];
    args.splice(t, 2);
    if (!table || !TABLE.test(table)) {
      console.error(`--table needs a name of lowercase letters and _ only\n${USAGE}`);
      return 2;
    }
  }
  const [label, action, nText] = args;
  if (!label || !["add", "count"].includes(action) || (action === "add" && !/^\d+$/.test(nText ?? ""))) {
    console.error(USAGE);
    return 2;
  }
  let pod;
  try {
    pod = await readyPod(label);
  } catch (err) {
    if (err instanceof NoReadyPod) {
      console.log(err.message);
      return 1;
    }
    throw err;
  }
  console.log(`pod ${pod.name} (ready)`);
  if (action === "add") {
    const n = Number(nText);
    addIn(pod.name, n, table);
    console.log(`added ${n} rows to ${table}`);
  }
  console.log(countLine(table, countIn(pod.name, table)));
  return 0;
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  process.exitCode = await main(process.argv.slice(2));
}
