// The tiny operator for challenge 16. Given, not changed.
// Every POLL_MS milliseconds it lists Backups and Jobs in c16, asks reconcileBackup
// what should change, and does it with kubectl. Stop it with Ctrl+C.
import { guard, kubectlRun } from "../../../toolkit/kube.js";
import { reconcileBackup } from "../part-2-a-reconcile-function/reconcile.mjs";

guard(16);
const NS = "c16";
const POLL_MS = Number(process.env.POLL_MS || 2000);
const ONCE = process.argv.includes("--once");
let stopping = false;

function log(key, text) {
  console.log(new Date().toTimeString().slice(0, 8) + " " + key + ": " + text);
}

function list(resource) {
  const r = kubectlRun(["get", resource, "-n", NS, "-o", "json"], { allowFail: true });
  if (r.code !== 0) throw new Error(r.stderr.trim());
  return JSON.parse(r.stdout).items;
}

// What this course adds to every Pod: the challenge label, and requests and limits.
function finishJob(job) {
  job.metadata.labels = { ...job.metadata.labels, "kc.challenge": "16" };
  const tpl = job.spec.template;
  tpl.metadata = { ...(tpl.metadata || {}), labels: { ...((tpl.metadata || {}).labels || {}), "kc.challenge": "16" } };
  for (const c of tpl.spec.containers) {
    c.imagePullPolicy = "IfNotPresent";
    c.resources = { requests: { cpu: "50m", memory: "32Mi" }, limits: { cpu: "200m", memory: "64Mi" } };
  }
  return job;
}

function sameStatus(a, b) {
  a = a || {};
  return a.phase === b.phase && a.jobName === b.jobName && a.observedGeneration === b.observedGeneration;
}

function turn() {
  const backups = list("backups.kapra.example");
  const jobs = list("jobs");
  for (const backup of backups) {
    const key = NS + "/" + backup.metadata.name;
    const plan = reconcileBackup(backup, jobs);
    let failed = false;
    for (const job of plan.create) {
      const r = kubectlRun(["create", "-f", "-"], { allowFail: true, input: JSON.stringify(finishJob(job)) });
      if (r.code !== 0) failed = true;
      log(key, r.code === 0 ? "created Job " + job.metadata.name : "create " + job.metadata.name + " failed: " + r.stderr.trim());
    }
    for (const name of plan.delete) {
      const r = kubectlRun(["delete", "job", name, "-n", NS, "--wait=false"], { allowFail: true });
      if (r.code !== 0) failed = true;
      log(key, r.code === 0 ? "deleted Job " + name : "delete " + name + " failed: " + r.stderr.trim());
    }
    // Write status only when this turn's changes worked, so observedGeneration never claims work that failed.
    if (!failed && plan.status && !sameStatus(backup.status, plan.status)) {
      const patch = JSON.stringify({ status: plan.status });
      const r = kubectlRun(["patch", "backup.kapra.example", backup.metadata.name, "-n", NS, "--subresource=status", "--type=merge", "-p", patch], { allowFail: true });
      log(key, r.code === 0 ? "status " + plan.status.phase + ", generation " + plan.status.observedGeneration : "status write failed: " + r.stderr.trim());
    }
  }
}

process.on("SIGINT", () => { stopping = true; });
log("operator", "watching Backups in " + NS + " every " + POLL_MS + " ms (Ctrl+C to stop)");
while (!stopping) {
  try { turn(); } catch (e) { log("operator", "turn failed: " + e.message); }
  if (ONCE) break;
  await new Promise((resolve) => setTimeout(resolve, POLL_MS));
}
log("operator", "stopped");
