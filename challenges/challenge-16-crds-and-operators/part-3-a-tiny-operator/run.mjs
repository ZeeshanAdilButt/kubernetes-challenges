// run.mjs: challenge 16 part 3, a tiny operator.
// Starts operator.mjs as a child process (POLL_MS=2000) and times what it does: the first Job,
// a deleted Job made again, a spec change, a stop with a Job deleted and a new Backup waiting,
// the catch-up after a restart, a Backup deleted with no operator running, and last the CRD
// deleted and applied again. The operator is always stopped in a finally block.
// Stop the operator in terminal A before you run this, so two operators never race.
// Writes the c16.p3 facts and results.md.
// Run: node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/run.mjs
import { guard, kubectlRunAsync, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

guard(16);

const NS = "c16";
const CRD = "backups.kapra.example";
const P3 = "challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator";
const P2 = "challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function";
const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference run uses reference/).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
const part1 = path.join(here, "..", "part-1-a-crd-with-a-schema");
const nightlyYaml = path.join(part1, "samples", "nightly.yaml");
const crdYaml = path.join(part1, "crd.yaml");
const operatorPath = path.join(here, "operator.mjs");
const POLL_MS = "2000";

function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}
class StepError extends Error {}

// The guess must be written and committed before the drill.
const predictionPath = file("prediction.json");
let prediction = null;
try {
  prediction = JSON.parse(fs.readFileSync(predictionPath, "utf8"));
} catch (e) {
  stop(`write your guess in prediction.json first (it does not read as JSON: ${e.message})`);
}
if (!prediction || prediction.down_guess === null || prediction.down_guess === undefined || String(prediction.down_guess).trim() === "") stop("write your guess in prediction.json first");
const gitCwd = path.dirname(predictionPath);
const gitLog = spawnSync("git", ["log", "-1", "--format=%H", "--", path.basename(predictionPath)], { cwd: gitCwd, encoding: "utf8" });
const gitStatus = spawnSync("git", ["status", "--porcelain", "--", path.basename(predictionPath)], { cwd: gitCwd, encoding: "utf8" });
if (gitLog.status !== 0 || !gitLog.stdout.trim() || gitStatus.status !== 0 || gitStatus.stdout.trim() !== "") {
  stop(`commit prediction.json first: git add ${P3}/prediction.json && git commit -m "Challenge 16 part 3: my guess"`);
}

const k = (args, opts = {}) => kubectlRunAsync(args, opts);
const firstLine = (s) => String(s || "").trim().split("\n")[0] || "";
const secs = (t0) => Math.round((performance.now() - t0) / 10) / 100;

if ((await k(["get", "crd", CRD, "-o", "name"])).code !== 0) stop("apply part 1's crd.yaml first: kubectl apply -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml");

async function getJson(args) {
  const r = await k([...args, "-n", NS, "--ignore-not-found", "-o", "json"]);
  if (r.code !== 0 || !r.stdout.trim()) return null;
  return JSON.parse(r.stdout);
}
const getJob = (name) => getJson(["get", "job", name]);
const getBackup = (name) => getJson(["get", "backup.kapra.example", name]);
async function jobsWith(selector) {
  const r = await k(["get", "jobs", "-n", NS, "-l", selector, "-o", "json"]);
  if (r.code !== 0) throw new Error(`could not list Jobs in c16: ${firstLine(r.stderr)}`);
  return JSON.parse(r.stdout).items;
}
// Polls every 200 ms until fn() gives a truthy value; returns { value, s } or null after timeoutMs.
async function until(t0, fn, timeoutMs) {
  for (;;) {
    const value = await fn();
    if (value) return { value, s: secs(t0) };
    if (performance.now() - t0 > timeoutMs) return null;
    await sleep(200);
  }
}
async function mustRun(args, what, opts = {}) {
  const r = await k(args, opts);
  if (r.code !== 0) throw new StepError(`${what} failed: ${r.stderr.trim()}`);
  return r;
}

// ---------------------------------------------------------------------------
// The operator as a child process

const operatorLog = [];
let child = null;

function startOperator() {
  child = spawn(process.execPath, [operatorPath], { env: { ...process.env, POLL_MS }, stdio: ["ignore", "pipe", "pipe"] });
  const proc = child;
  let errText = "";
  return new Promise((resolve, reject) => {
    let rest = "";
    proc.stdout.setEncoding("utf8");
    proc.stderr.setEncoding("utf8");
    proc.stdout.on("data", (d) => {
      rest += d;
      const parts = rest.split("\n");
      rest = parts.pop();
      for (const line of parts) {
        if (!line.trim()) continue;
        operatorLog.push(line);
        console.log(`  operator | ${line}`);
        if (line.includes("operator: watching Backups")) resolve();
      }
    });
    proc.stderr.on("data", (d) => {
      errText += d;
      for (const line of String(d).split("\n")) if (line.trim()) console.log(`  operator ! ${line}`);
    });
    proc.on("exit", (code) => reject(new StepError(`operator.mjs exited (${code}) before it started watching${errText ? `: ${errText.trim()}` : ""}`)));
  });
}

async function stopOperator() {
  const proc = child;
  child = null;
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const exited = new Promise((resolve) => proc.once("exit", resolve));
  proc.kill("SIGINT");
  const done = await Promise.race([exited.then(() => true), sleep(15000).then(() => false)]);
  if (!done) {
    proc.kill("SIGKILL");
    await exited;
  }
}

// ---------------------------------------------------------------------------
// The drill

const facts = {};
const f = (name, value) => { facts[`c16.p3.${name}`] = value; };

async function drill() {
  // Start clean: no Backup and no Backup Job in c16.
  await mustRun(["delete", "backup.kapra.example", "--all", "-n", NS, "--wait=true"], "deleting the Backups in c16");
  await mustRun(["delete", "jobs", "-n", NS, "-l", "kapra.example/backup", "--ignore-not-found", "--wait=true"], "deleting old Backup Jobs in c16");

  // 1. The first Job.
  console.log("step 1: start the operator, apply nightly");
  await startOperator();
  let t0 = performance.now();
  await mustRun(["apply", "-n", NS, "-f", nightlyYaml], "kubectl apply of part 1's samples/nightly.yaml");
  const first = await until(t0, () => getJob("nightly-g1"), 60000);
  if (!first) throw new StepError("no Job nightly-g1 within 60 s: read the operator log above");
  f("first_job_s", first.s);
  const ref = (first.value.metadata.ownerReferences || [])[0];
  f("owner_kind_name", ref ? `${ref.kind}/${ref.name}` : null);

  // 2. The status follows the Job.
  console.log("step 2: wait for phase Succeeded");
  t0 = performance.now();
  const done = await until(t0, async () => {
    const b = await getBackup("nightly");
    return b && b.status && b.status.phase === "Succeeded" ? b : null;
  }, 90000);
  if (!done) {
    const b = await getBackup("nightly");
    const phase = (b && b.status && b.status.phase) || "unset";
    throw new StepError(`Backup nightly is still ${phase} after 90 s. If the operator logs create nightly-g1 failed: ... AlreadyExists, your reconcileBackup creates a Job it already owns: run node --test ${P2}/test.mjs. If it logs status write failed, the CRD has no status subresource (part 1). If the Job's Pod shows ErrImageNeverPull or ImagePullBackOff, run kind load docker-image daftar-api:1.0.0 --name kc-c16`);
  }
  f("phase_final", done.value.status.phase);
  f("observed_generation", done.value.status.observedGeneration ?? null);

  // 3. Delete the Job: the next turn makes it again.
  console.log("step 3: delete Job nightly-g1");
  const oldUid = first.value.metadata.uid;
  t0 = performance.now();
  await mustRun(["delete", "job", "nightly-g1", "-n", NS, "--wait=true"], "kubectl delete job nightly-g1");
  const again = await until(t0, async () => {
    const j = await getJob("nightly-g1");
    return j && j.metadata.uid !== oldUid ? j : null;
  }, 60000);
  if (!again) throw new StepError("Job nightly-g1 was not made again within 60 s: read the operator log above");
  f("recreate_s", again.s);

  // 4. A spec change: a new generation wants a new Job, and the old one goes.
  console.log("step 4: patch spec.retries to 3");
  t0 = performance.now();
  await mustRun(["patch", "backup.kapra.example", "nightly", "-n", NS, "--type=merge", "-p", "{\"spec\":{\"retries\":3}}"], "the spec patch");
  const moved = await until(t0, async () => {
    const g2 = await getJob("nightly-g2");
    const g1 = await getJob("nightly-g1");
    return g2 && !g1 ? g2 : null;
  }, 60000);
  if (!moved) throw new StepError("within 60 s of the spec patch, nightly-g2 did not appear or nightly-g1 was not deleted: read the operator log above");
  f("new_generation_job", moved.value.metadata.name);
  f("old_job_deleted", true);
  f("backoff_limit_g2", moved.value.spec.backoffLimit);

  // 5. Stop the operator, delete its Job, add a Backup, and wait.
  console.log("step 5: stop the operator, delete nightly-g2, apply weekly, wait 10 s");
  await stopOperator();
  await mustRun(["delete", "job", "nightly-g2", "-n", NS, "--wait=true"], "kubectl delete job nightly-g2");
  const weekly = { apiVersion: "kapra.example/v1", kind: "Backup", metadata: { name: "weekly", labels: { "kc.challenge": "16" } }, spec: { database: "shop" } };
  await mustRun(["apply", "-n", NS, "-f", "-"], "kubectl apply of Backup weekly", { input: JSON.stringify(weekly) });
  await sleep(10000);
  f("no_recreate_while_down", !(await getJob("nightly-g2")) && !(await getJob("weekly-g1")));

  // 6. Start it again: one turn catches up on both.
  console.log("step 6: start the operator again");
  t0 = performance.now();
  await startOperator();
  const caught = await until(t0, async () => (await getJob("nightly-g2")) && (await getJob("weekly-g1")), 60000);
  f("catch_up_s", caught ? caught.s : null);
  f("caught_up_after_restart", Boolean(caught));

  // 7. Stop it, delete weekly: the garbage collector removes its Job.
  console.log("step 7: stop the operator, delete Backup weekly");
  await stopOperator();
  await mustRun(["delete", "backup.kapra.example", "weekly", "-n", NS, "--wait=true"], "kubectl delete backup weekly");
  t0 = performance.now();
  const gone = await until(t0, async () => (await jobsWith("kapra.example/backup=weekly")).length === 0, 30000);
  f("gc_without_operator", Boolean(gone));

  // 8. Delete the CRD (only ours, checked by its label), then apply it again.
  console.log("step 8: delete the CRD, then apply part 1's crd.yaml again");
  const crdRun = await k(["get", "crd", CRD, "-o", "json"]);
  if (crdRun.code !== 0) throw new StepError(`could not read crd/${CRD}: ${firstLine(crdRun.stderr)}`);
  const labels = JSON.parse(crdRun.stdout).metadata.labels || {};
  if (labels["kc.challenge"] !== "16") throw new StepError(`crd/${CRD} has no label kc.challenge: "16", so this script does not delete it. Apply part 1's crd.yaml, which carries the label`);
  await mustRun(["delete", "crd", CRD, "--wait=true"], `kubectl delete crd ${CRD}`);
  t0 = performance.now();
  let left = [];
  await until(t0, async () => {
    left = await jobsWith("kapra.example/backup");
    return left.length === 0;
  }, 30000);
  f("jobs_after_crd_delete", left.length);
  await mustRun(["apply", "-f", crdYaml], "kubectl apply of part 1's crd.yaml");
  await mustRun(["wait", "--for=condition=Established", `crd/${CRD}`, "--timeout=60s"], "kubectl wait for Established");
  t0 = performance.now();
  const listed = await until(t0, async () => {
    const r = await k(["get", "backup.kapra.example", "-n", NS, "-o", "json"]);
    return r.code === 0 ? JSON.parse(r.stdout).items : null;
  }, 30000);
  if (!listed) throw new StepError("could not list Backups within 30 s of applying the CRD again");
  f("backups_after_crd_reapply", listed.value.length);
}

try {
  await drill();
} catch (e) {
  await stopOperator();
  if (e instanceof StepError) stop(e.message);
  throw e;
} finally {
  await stopOperator();
}

writeFacts(facts);

const v = (name) => facts[`c16.p3.${name}`];
const lines = [
  `first Job after apply:       ${v("first_job_s")} s`,
  `phase:                       ${v("phase_final")}, observedGeneration ${v("observed_generation")}`,
  `deleted Job made again in:   ${v("recreate_s")} s`,
  `after retries 3:             ${v("new_generation_job")} created, nightly-g1 ${v("old_job_deleted") ? "deleted" : "not deleted"}, backoffLimit ${v("backoff_limit_g2")}`,
  `operator stopped, 10 s:      ${v("no_recreate_while_down") ? "no Job made again, weekly waits" : "a Job was made while the operator was stopped (is a second operator running?)"}`,
  `operator started, caught up: ${v("caught_up_after_restart") ? `${v("catch_up_s")} s (nightly-g2 and weekly-g1)` : "not within 60 s"}`,
  `Backup deleted, no operator: ${v("gc_without_operator") ? "its Jobs gone (garbage collector)" : "a Job was still there after 30 s"}`,
  `CRD deleted:                 ${v("jobs_after_crd_delete")} Jobs left; CRD applied again: ${v("backups_after_crd_reapply")} Backups`,
  `owner of the first Job:      ${v("owner_kind_name")}`,
];
console.log("");
for (const line of lines) console.log(line);

const md = [
  "# Challenge 16 part 3: results",
  "",
  `Written by run.mjs on ${new Date().toISOString()} against kind-kc-c16, with POLL_MS=${POLL_MS}.`,
  "",
  "```text",
  `$ node ${P3}/run.mjs   (summary)`,
  ...lines,
  "```",
  "",
  "The operator's log, both runs:",
  "",
  "```text",
  ...operatorLog,
  "```",
  "",
].join("\n");
fs.writeFileSync(path.join(here, "results.md"), md);
console.log(`\nfacts written: node toolkit/facts.js c16.p3   results: ${P3}/results.md`);
