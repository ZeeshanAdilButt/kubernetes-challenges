// Challenge 13 part 4: break an upgrade, read it, roll it back (the measured run).
//
//   node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/run.mjs
//
// Case A: an upgrade whose render fails (managed-db.yaml, no db.host) stores nothing.
// Looking first: kubectl diff and a server dry run of release-1.0.1.yaml.
// Case B: the bad release without --wait, 90 s of watching, the events, a rollback; then the
// same release with --wait, to answer your guess.
// Case C: stuck.mjs leaves a revision pending-upgrade, the next upgrade is refused, a rollback
// recovers, and a last upgrade puts the release back to deployed.

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { CHART, VALUES, firstError, helmLocal, prediction, printer, secondsSince, writeResults } from "../lib.mjs";

guard(13);

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/run.mjs";
const DEV = path.join(VALUES, "dev.yaml");
const BAD = path.join(here, "release-1.0.1.yaml");
const facts = {};
const { lines, say } = printer();

const history = () => {
  const r = helmRun(["history", "daftar-api", "-n", "daftar", "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : [];
};
const newest = () => history().at(-1) ?? null;
const lastDeployed = () => [...history()].reverse().find((h) => h.status === "deployed")?.revision ?? null;
const readyReplicas = () => Number(kubectlRun(["-n", "daftar", "get", "deployment", "daftar-api", "-o", "jsonpath={.status.readyReplicas}"]).stdout.trim() || 0);

// 1. The baseline.
const base = newest();
if (!base || base.status !== "deployed") {
  console.error("the release is not deployed: finish part 3 first, or roll back");
  process.exit(1);
}
const baseline = base.revision;
facts["c13.p4.baseline_revision"] = baseline;
say(`baseline: revision ${baseline} deployed`);

// 2. Case A: the render fails before Helm stores anything.
const lenA = history().length;
const a = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "-f", path.join(here, "managed-db.yaml")]);
facts["c13.p4.required_upgrade_exit_code"] = a.code;
facts["c13.p4.required_message_seen"] = /db\.host is required when postgres\.enabled is false/.test(a.stderr);
facts["c13.p4.revisions_added_by_required_failure"] = history().length - lenA;
say(`case A: upgrade with managed-db.yaml exit ${a.code}, required message ${facts["c13.p4.required_message_seen"] ? "yes" : "no"}, revisions added ${facts["c13.p4.revisions_added_by_required_failure"]}`);

// 3. Look first: the diff and a server dry run.
const tpl = helmLocal(["template", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "-f", BAD, "--no-hooks"]);
const diff = kubectlRun(["diff", "-n", "daftar", "--server-side", "--force-conflicts", "-f", "-"], { input: tpl.stdout });
facts["c13.p4.diff_exit_code"] = diff.code;
facts["c13.p4.diff_shows_healthz"] = /^\+.*\/healthz/m.test(diff.stdout);
const lenD = history().length;
helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "-f", BAD, "--dry-run=server"]);
facts["c13.p4.dry_run_added_revision"] = history().length !== lenD;
say(`look first: diff exit ${diff.code}, shows /healthz ${facts["c13.p4.diff_shows_healthz"] ? "yes" : "no"}, dry run added a revision ${facts["c13.p4.dry_run_added_revision"] ? "yes" : "no"}`);

// 4. Case B: the bad release, no wait.
const t0 = Date.now();
const b = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "-f", BAD]);
facts["c13.p4.nowait_s"] = secondsSince(t0);
const bad = newest();
facts["c13.p4.nowait_status"] = b.code === 0 ? bad?.status ?? "" : "failed";
facts["c13.p4.bad_revision"] = bad?.revision ?? null;
say(`case B: bad release without --wait: ${facts["c13.p4.nowait_status"]}, revision ${facts["c13.p4.bad_revision"]}, in ${facts["c13.p4.nowait_s"]} s`);

// 5. Watch the Pods for 90 s.
let maxRestarts = 0;
let crashloop = false;
for (let i = 0; i < 18; i += 1) {
  await sleep(5000);
  const pods = kubectlJson(["get", "pods", "-n", "daftar", "-l", "app.kubernetes.io/name=daftar-api"]).items;
  for (const p of pods) {
    for (const c of p.status?.containerStatuses ?? []) {
      maxRestarts = Math.max(maxRestarts, c.restartCount ?? 0);
      if (c.state?.waiting?.reason === "CrashLoopBackOff") crashloop = true;
    }
  }
}
facts["c13.p4.max_restarts"] = maxRestarts;
facts["c13.p4.crashloop_seen"] = crashloop;
say(`watched 90 s: max restarts ${maxRestarts}, CrashLoopBackOff ${crashloop ? "seen" : "not seen"}`);

// 6. The events.
const ev = kubectlRun(["events", "-n", "daftar", "--types", "Warning", "-o", "json"]);
let liveness = false;
try {
  const items = JSON.parse(ev.stdout).items ?? [];
  liveness = items.some((e) => e.reason === "Unhealthy" && String(e.message ?? e.note ?? "").startsWith("Liveness probe failed"));
} catch { liveness = /Liveness probe failed/.test(ev.stdout); }
facts["c13.p4.liveness_event_seen"] = liveness;
say(`events: Unhealthy with Liveness probe failed ${liveness ? "seen" : "not seen"}`);

// 7. Roll back to the baseline.
helmRun(["rollback", "daftar-api", String(baseline), "-n", "daftar", "--wait", "--timeout", "180s"]);
facts["c13.p4.rollback_revision"] = newest()?.revision ?? null;
facts["c13.p4.ready_after_rollback"] = readyReplicas();
say(`rollback to ${baseline}: revision ${facts["c13.p4.rollback_revision"]}, ready replicas ${facts["c13.p4.ready_after_rollback"]}`);

// 8. The same bad release with --wait: does the wait catch it? Measured, not judged.
const wu = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "-f", BAD, "--wait", "--timeout", "120s"]);
facts["c13.p4.wait_upgrade_exit_code"] = wu.code;
say(`bad upgrade with --wait: exit ${wu.code}`);
helmRun(["rollback", "daftar-api", String(baseline), "-n", "daftar", "--wait", "--timeout", "180s"]);

// 9. Case C: a stuck release.
const stuck = spawnSync(process.execPath, [path.join(here, "stuck.mjs")], { encoding: "utf8", env: process.env, timeout: 180000 });
for (const l of `${stuck.stdout}`.trim().split("\n").filter(Boolean)) say(`stuck.mjs: ${l}`);
if (stuck.status !== 0) say(`stuck.mjs: ${(stuck.stderr || "").trim().split("\n").pop()}`);
facts["c13.p4.stuck_status"] = newest()?.status ?? "";
const blocked = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV]);
facts["c13.p4.blocked_error_seen"] = /another operation \(install\/upgrade\/rollback\) is in progress/.test(blocked.stderr);
say(`case C: newest revision ${facts["c13.p4.stuck_status"]}; next upgrade ${facts["c13.p4.blocked_error_seen"] ? "blocked: another operation is in progress" : `not blocked (exit ${blocked.code})`}`);

// 10. Recover.
const good = lastDeployed();
const rb = helmRun(["rollback", "daftar-api", String(good), "-n", "daftar", "--wait", "--timeout", "180s"]);
facts["c13.p4.recovered_by_rollback"] = rb.code === 0;
const fin = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", DEV, "--wait", "--timeout", "300s"]);
facts["c13.p4.final_status"] = fin.code === 0 ? newest()?.status ?? "" : "failed";
say(`rollback to ${good}: ${rb.code === 0 ? "ok" : firstError(rb.stderr)}; final upgrade: ${facts["c13.p4.final_status"]}`);

// 11. The record.
const h = history();
facts["c13.p4.history"] = h.map((x) => ({ revision: x.revision, status: x.status, description: x.description }));
facts["c13.p4.pending_left_in_history"] = h.some((x) => x.status === "pending-upgrade");
facts["c13.p4.release_secret_count"] = kubectlRun(["get", "secrets", "-n", "daftar", "-l", "owner=helm,name=daftar-api", "-o", "name"]).stdout.split("\n").filter(Boolean).length;
for (const x of h) say(`history: ${x.revision} ${x.status} ${x.description}`);

const guess = prediction(here, "wait_catches_liveness_typo");
if (typeof guess === "boolean") facts["c13.p4.prediction_wait_catches_liveness_typo"] = guess;
writeFacts(facts);
writeResults(path.join(here, "results.md"), { title: "Results: challenge 13 part 4", command: RUN, lines, note: `Bad release ${facts["c13.p4.nowait_status"]} without --wait; with --wait exit ${wu.code}; recovered by rollback.` });
console.log("facts written: c13.p4");
