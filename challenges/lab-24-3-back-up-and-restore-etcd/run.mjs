// Lab 24.3: back up and restore etcd. Checks the restore you did by hand.
//
//   node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs
//
// The context guard first (kind-kc-c24 only); docker exec only into kc-c24-control-plane.
// It reads: whether etcdutl is in the etcd image; the UIDs of kapra and its three objects
// against the ones setup.mjs recorded; daftar-api ready; the note written after the backup gone;
// the old data folder moved aside on the node; the resourceVersion of a new object (the bump);
// your copy in ~/kc-c24-backup/ and its checksum and mode; no tracked .db file. Writes the
// l24.3 facts and results.md. It never reads a Secret's value and never copies the snapshot.

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dockerExec, guard, kubectl, kubectlJson, kubectlRun, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";

export const LAB = "24.3";
export const MODULE = 24;
export const NODE = "kc-c24-control-plane";
export const here = path.dirname(fileURLToPath(import.meta.url));
export const STATE = path.join(here, ".lab-state.json");
export const BACKUP_DIR = path.join(os.homedir(), "kc-c24-backup");
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

export function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE, "utf8"));
  } catch {
    return {};
  }
}

export function writeState(add) {
  fs.writeFileSync(STATE, `${JSON.stringify({ ...readState(), ...add }, null, 2)}\n`);
}

/** The objects whose UIDs setup.mjs records: [key, kubectl get args]. */
export const OBJECTS = [
  ["namespace", ["namespace", "kapra"]],
  ["configmap", ["configmap", "kapra-settings", "-n", "kapra"]],
  ["secret", ["secret", "db-password", "-n", "kapra"]],
  ["saleday", ["saledays.kapra.example.com", "eid-sale", "-n", "kapra"]],
];

/** The UID of an object, or null. Reads metadata only. */
export function uidOf(args) {
  const r = kubectlRun(["get", ...args, "-o", "jsonpath={.metadata.uid}"]);
  return r.code === 0 && r.stdout.trim() ? r.stdout.trim() : null;
}

/** The first field of a sha256sum or shasum line. */
export function checksumField(text) {
  return String(text).trim().split(/\s+/)[0] ?? "";
}

/** Minutes, one decimal, since the time in .lab-start.json; null without it. */
export function minutesSinceStart(dir = here, now = Date.now()) {
  try {
    const t = Date.parse(JSON.parse(fs.readFileSync(path.join(dir, ".lab-start.json"), "utf8")).started_at);
    return Number.isNaN(t) ? null : Math.round(((now - t) / 60000) * 10) / 10;
  } catch {
    return null;
  }
}

/** Tracked .db files in the challenges repository (the folder two levels up), from git ls-files (read only). */
export function trackedSnapshots(dir = here) {
  const cwd = path.resolve(dir, "..", "..");
  const r = spawnSync("git", ["ls-files", "--", "*.db"], { cwd, encoding: "utf8" });
  if (r.error || r.status !== 0) return null;
  return r.stdout.split("\n").map((s) => s.trim()).filter(Boolean);
}

export async function main() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE);
  const state = readState();
  if (!state.cleanup_ran) {
    say("run node challenges/lab-24-3-back-up-and-restore-etcd/friday-cleanup.mjs first");
    process.exitCode = 1;
    return;
  }
  const facts = { [`${P}.cleanup_ran`]: true };

  facts[`${P}.etcdutl_in_etcd_image`] = kubectlRun(["exec", "-n", "kube-system", `etcd-${NODE}`, "--", "etcdutl", "version"]).code === 0;
  say(`etcdutl in the node's etcd image: ${facts[`${P}.etcdutl_in_etcd_image`] ? "yes" : "no (use etcdutl.mjs)"}`);

  const uids = Object.fromEntries(OBJECTS.map(([k, args]) => [k, uidOf(args)]));
  facts[`${P}.namespace_uid_match`] = Boolean(uids.namespace) && uids.namespace === state.uids?.namespace;
  facts[`${P}.objects_uid_match`] = ["configmap", "secret", "saleday"].every((k) => uids[k] && uids[k] === state.uids?.[k]);
  for (const [k] of OBJECTS) say(`${k.padEnd(10)} ${uids[k] ? (uids[k] === state.uids?.[k] ? "same UID" : "NEW UID") : "missing"}`);

  try {
    await waitFor(() => (kubectlJson(["get", "deployment", "daftar-api", "-n", "kapra"]).status?.readyReplicas ?? 0) === 2, 180000, { intervalMs: 3000 });
    facts[`${P}.app_ready`] = true;
  } catch {
    facts[`${P}.app_ready`] = false;
  }
  facts[`${P}.after_snapshot_gone`] = kubectlRun(["get", "configmap", "note-after-backup", "-n", "default"]).code !== 0;
  facts[`${P}.swap_by_hand`] = dockerExec(NODE, ["test", "-d", "/root/etcd-before-restore/member"], { allowFail: true }).code === 0;
  say(`daftar-api 2 ready: ${facts[`${P}.app_ready`]}; note-after-backup gone: ${facts[`${P}.after_snapshot_gone`]}; old member folder in /root/etcd-before-restore: ${facts[`${P}.swap_by_hand`]}`);

  kubectlRun(["delete", "configmap", "rv-probe", "-n", "kapra", "--ignore-not-found"]);
  const rv = JSON.parse(kubectl(["create", "configmap", "rv-probe", "-n", "kapra", "--from-literal=probe=1", "-o", "json"])).metadata.resourceVersion;
  facts[`${P}.rv_after_restore_digits`] = String(rv).length;
  kubectlRun(["delete", "configmap", "rv-probe", "-n", "kapra"]);
  say(`a new object's resourceVersion has ${String(rv).length} digits`);

  const db = path.join(BACKUP_DIR, "kc-c24-before.db");
  const sumFile = `${db}.sha256`;
  let copyOk = false;
  let mode = null;
  if (fs.existsSync(db) && fs.existsSync(sumFile)) {
    const hash = await new Promise((resolve, reject) => {
      const h = crypto.createHash("sha256");
      fs.createReadStream(db).on("data", (d) => h.update(d)).on("end", () => resolve(h.digest("hex"))).on("error", reject);
    });
    copyOk = hash === checksumField(fs.readFileSync(sumFile, "utf8"));
    if (process.platform !== "win32") mode = (fs.statSync(db).mode & 0o777).toString(8);
  }
  facts[`${P}.offsite_copy_ok`] = copyOk;
  facts[`${P}.offsite_mode`] = mode;
  say(`~/kc-c24-backup/kc-c24-before.db: ${copyOk ? "checksum matches" : "missing, or the checksum does not match"}${mode ? `, mode ${mode}` : ""}`);

  const tracked = trackedSnapshots();
  facts[`${P}.snapshot_in_git`] = tracked === null ? false : tracked.length > 0;
  if (tracked?.length) say(`a snapshot is tracked by Git: ${tracked.join(", ")}`);

  facts[`${P}.minutes`] = minutesSinceStart(here);
  say(`minutes: ${facts[`${P}.minutes`] ?? "unknown (run setup.mjs first)"}`);
  writeFacts(facts);
  say("facts written: node toolkit/facts.js l24.3");
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 24.3 results", "", `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
