// Lab 23.5: drain and upgrade without downtime. Shared helpers, and a status view.
//
//   node challenges/lab-23-5-drain-and-upgrade/run.mjs
//
// Run on its own, it clears the two contexts kind-kc-c23 and kind-kc-c23b (guardContexts; only
// kind-kc-c23 must exist), and prints, for each cluster that exists, the server version, the Ready
// api and stock-sync Pods and the budgets in kapra. It changes nothing and writes no fact.
// The lab's scripts are drain.mjs (guard(23)), check-apis.mjs and move.mjs (guardContexts).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guardContexts, kubectlJson, kubectlRun } from "../../toolkit/kube.js";

export const LAB = "23.5";
export const MODULE = 23;
export const NS = "kapra";
export const OLD = "kind-kc-c23";
export const NEW = "kind-kc-c23b";
export const here = path.dirname(fileURLToPath(import.meta.url));

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

export const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
export const nodeReady = (n) => (n.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
export const round1 = (x) => Math.round(x * 10) / 10;

/** The minor version number of a kubectl version block, "37+" giving 37. */
export const minorOf = (v) => Number(String(v?.minor ?? "").replace(/\D+$/, ""));

/** True when a budget selects app=<app>. */
export function selects(pdb, app) {
  const sel = pdb.spec?.selector ?? {};
  if (sel.matchLabels?.app === app) return true;
  return (sel.matchExpressions ?? []).some((e) => e.key === "app" && e.operator === "In" && (e.values ?? []).includes(app));
}

function status(context) {
  const v = kubectlRun(["version", "-o", "json"], { context });
  if (v.code !== 0) return `${context}: no answer`;
  const server = JSON.parse(v.stdout).serverVersion?.gitVersion ?? "?";
  const pods = kubectlJson(["get", "pods", "-n", NS], { context }).items;
  const count = (app) => pods.filter((p) => p.metadata.labels?.app === app && isReady(p)).length;
  const pdbs = kubectlJson(["get", "pdb", "-n", NS], { context }).items.map((b) => `${b.metadata.name} allows ${b.status?.disruptionsAllowed ?? "?"}`);
  return `${context}: server ${server}   api Ready ${count("daftar-api")}   stock-sync Ready ${count("stock-sync")}   budgets: ${pdbs.join(", ") || "none"}`;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  const found = guardContexts([OLD, NEW], { require: [OLD] });
  for (const context of found) console.log(status(context));
}
