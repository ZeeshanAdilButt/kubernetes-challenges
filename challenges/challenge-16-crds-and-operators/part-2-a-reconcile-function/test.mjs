// test.mjs: challenge 16 part 2. Run: node --test challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/test.mjs
// Offline: it imports reconcile.mjs and calls reconcileBackup with plain objects. No cluster, no facts.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c16" : false;

const P2 = "challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function";

// Load the learner's function. A missing file or a missing export fails every test with a message, not a crash.
let reconcileBackup = null;
let loadError = null;
const target = file("reconcile.mjs");
if (!fs.existsSync(target)) {
  loadError = `reconcile.mjs is missing in ${P2}: put your reconcileBackup from chapter 16.4 there, with export in front of function reconcileBackup`;
} else {
  try {
    const mod = await import(pathToFileURL(target).href);
    if (typeof mod.reconcileBackup === "function") reconcileBackup = mod.reconcileBackup;
    else loadError = "reconcile.mjs does not export reconcileBackup: keep the word export in front of function reconcileBackup, because the operator of part 3 imports it";
  } catch (e) {
    loadError = `reconcile.mjs does not load: ${e.message}`;
  }
}
function ready() {
  if (loadError) assert.fail(loadError);
}

// Tests 1 to 6: the tests of chapter 16.4, with the same inputs and the same messages.

test("a new Backup gets one Job and the status Pending", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop" } };
  const plan = reconcileBackup(backup, []);
  if (!plan || !Array.isArray(plan.create) || !Array.isArray(plan.delete)) throw new Error("Return an object with the arrays create and delete. Got " + JSON.stringify(plan));
  if (plan.create.length !== 1) throw new Error("A new Backup with no Jobs needs exactly one Job. Got " + plan.create.length);
  const job = plan.create[0];
  if (job.kind !== "Job" || job.metadata.name !== "nightly-g1" || job.metadata.namespace !== "c16") throw new Error("The Job must be kind Job, named nightly-g1, in c16. Got " + job.kind + " " + job.metadata.name + " in " + job.metadata.namespace);
  if (!job.metadata.labels || job.metadata.labels["kapra.example/backup"] !== "nightly") throw new Error("The Job needs the label kapra.example/backup: nightly. Got " + JSON.stringify(job.metadata.labels));
  const ref = (job.metadata.ownerReferences || [])[0];
  if (!ref || ref.uid !== "u-1" || ref.controller !== true || ref.kind !== "Backup" || ref.name !== "nightly") throw new Error("The Job needs an owner reference to Backup nightly with uid u-1 and controller true. Got " + JSON.stringify(ref));
  if (job.spec.backoffLimit !== 2) throw new Error("retries is missing, so backoffLimit is the schema default 2. Got " + job.spec.backoffLimit);
  const pod = job.spec.template.spec;
  if (pod.restartPolicy !== "Never") throw new Error("A Job's Pods need restartPolicy Never here. Got " + pod.restartPolicy);
  const env = (pod.containers[0].env || []).find((e) => e.name === "DATABASE");
  if (!env || env.value !== "shop") throw new Error("The container needs env DATABASE with the value shop. Got " + JSON.stringify(pod.containers[0].env));
  if (plan.delete.length !== 0) throw new Error("There is nothing to delete. Got " + JSON.stringify(plan.delete));
  if (!plan.status || plan.status.phase !== "Pending" || plan.status.jobName !== "nightly-g1" || plan.status.observedGeneration !== 1) throw new Error("The status must be phase Pending, jobName nightly-g1, observedGeneration 1. Got " + JSON.stringify(plan.status));
});

test("an existing Job is not created twice, and its conditions set the phase", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop", retries: 2 } };
  const job = (conditions) => ({ metadata: { name: "nightly-g1", ownerReferences: [{ uid: "u-1" }] }, status: { conditions } });
  const done = reconcileBackup(backup, [job([{ type: "Complete", status: "True" }])]);
  if (done.create.length !== 0) throw new Error("nightly-g1 already exists and is owned by this Backup. Creating it again copies the database again. Got " + done.create.length + " Job(s) to create");
  if (done.delete.length !== 0) throw new Error("The wanted Job must not be deleted. Got " + JSON.stringify(done.delete));
  if (done.status.phase !== "Succeeded") throw new Error("A Complete condition with status True means Succeeded. Got " + done.status.phase);
  const running = reconcileBackup(backup, [job(undefined)]);
  if (running.create.length !== 0 || running.status.phase !== "Running") throw new Error("A Job with no conditions yet is Running, and nothing is created. Got " + running.create.length + " to create and phase " + running.status.phase);
  const failed = reconcileBackup(backup, [job([{ type: "Failed", status: "True" }])]);
  if (failed.status.phase !== "Failed") throw new Error("A Failed condition with status True means Failed. Got " + failed.status.phase);
});

test("a Job of an older generation is deleted and the new one created", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 2 }, spec: { database: "shop", retries: 3 } };
  const old = { metadata: { name: "nightly-g1", ownerReferences: [{ uid: "u-1" }] }, status: { conditions: [{ type: "Complete", status: "True" }] } };
  const plan = reconcileBackup(backup, [old]);
  if (JSON.stringify(plan.delete) !== JSON.stringify(["nightly-g1"])) throw new Error("nightly-g1 belongs to generation 1, an old spec, so delete it. Got " + JSON.stringify(plan.delete));
  if (plan.create.length !== 1 || plan.create[0].metadata.name !== "nightly-g2") throw new Error("Generation 2 wants a Job called nightly-g2. Got " + JSON.stringify(plan.create.map((j) => j.metadata.name)));
  if (plan.create[0].spec.backoffLimit !== 3) throw new Error("retries is 3, so backoffLimit is 3. Got " + plan.create[0].spec.backoffLimit);
  if (plan.status.phase !== "Pending" || plan.status.observedGeneration !== 2 || plan.status.jobName !== "nightly-g2") throw new Error("The status must say Pending, nightly-g2 and observedGeneration 2. Got " + JSON.stringify(plan.status));
});

test("Jobs owned by another uid are left alone, even with a matching name", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop" } };
  const weekly = { metadata: { name: "weekly-g1", ownerReferences: [{ uid: "u-2" }] }, status: {} };
  const ghost = { metadata: { name: "nightly-g3", labels: { "kapra.example/backup": "nightly" }, ownerReferences: [{ uid: "u-old" }] }, status: {} };
  const plain = { metadata: { name: "migrate-db" }, status: {} };
  let plan;
  try {
    plan = reconcileBackup(backup, [weekly, ghost, plain]);
  } catch (e) {
    throw new Error("A Job with no ownerReferences, like migrate-db, is normal. It must not throw. It threw: " + e.message);
  }
  if (plan.delete.length !== 0) throw new Error("None of these Jobs is owned by uid u-1, so none may be deleted. Match the uid, not the name or the label. Got " + JSON.stringify(plan.delete));
  if (plan.create.length !== 1 || plan.create[0].metadata.name !== "nightly-g1") throw new Error("No owned Job has the wanted name, so create nightly-g1. Got " + JSON.stringify(plan.create.map((j) => j.metadata.name)));
});

test("retries 0 means try once, not the default", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop", retries: 0 } };
  const plan = reconcileBackup(backup, []);
  if (plan.create[0].spec.backoffLimit !== 0) throw new Error("retries is 0, so backoffLimit must be 0. retries || 2 turns 0 into 2; check for undefined instead. Got " + plan.create[0].spec.backoffLimit);
});

test("a Backup being deleted gets no new work", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 2, deletionTimestamp: "2026-11-15T10:00:00Z" }, spec: { database: "shop" } };
  const old = { metadata: { name: "nightly-g1", ownerReferences: [{ uid: "u-1" }] }, status: {} };
  const plan = reconcileBackup(backup, [old]);
  if (!plan || plan.create.length !== 0 || plan.delete.length !== 0) throw new Error("A Backup with a deletionTimestamp gets nothing to create or delete; the garbage collector removes its Jobs. Got " + JSON.stringify(plan && { create: plan.create.length, delete: plan.delete }));
  if (plan.status !== null) throw new Error("Write no status for a Backup that is being deleted: return status null. Got " + JSON.stringify(plan.status));
});

// Tests 7 and 8: what the operator of part 3 needs on top.

test("it settles: the Job it planned, fed back, gives an empty plan", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop" } };
  const first = reconcileBackup(backup, []);
  if (!first || !Array.isArray(first.create) || first.create.length !== 1) throw new Error("A new Backup with no Jobs needs exactly one Job. Got " + JSON.stringify(first && first.create && first.create.length));
  // What the operator lists on its next turn: the Job it just created, with no conditions yet.
  const existing = JSON.parse(JSON.stringify(first.create[0]));
  const second = reconcileBackup(backup, [existing]);
  if (second.create.length !== 0 || second.delete.length !== 0) throw new Error("Fed back the Job it planned, your function must plan nothing more, or the operator creates a Job on every turn (AlreadyExists). Is there an owner reference with the Backup's uid on the Job you create? Got " + second.create.length + " to create and delete " + JSON.stringify(second.delete));
  if (!second.status || second.status.phase !== "Running") throw new Error("The planned Job now exists with no conditions, so the phase is Running. Got " + JSON.stringify(second.status));
});

test("only the stray owned Job goes", () => {
  ready();
  const backup = { metadata: { name: "nightly", namespace: "c16", uid: "u-1", generation: 1 }, spec: { database: "shop" } };
  const wanted = { metadata: { name: "nightly-g1", ownerReferences: [{ uid: "u-1" }] }, status: {} };
  const stray = { metadata: { name: "nightly-g0", ownerReferences: [{ uid: "u-1" }] }, status: { conditions: [{ type: "Complete", status: "True" }] } };
  const plan = reconcileBackup(backup, [wanted, stray]);
  if (JSON.stringify(plan.delete) !== JSON.stringify(["nightly-g0"])) throw new Error("nightly-g0 is owned by this Backup but is not the wanted nightly-g1, so delete it, and only it. Got " + JSON.stringify(plan.delete));
  if (plan.create.length !== 0) throw new Error("nightly-g1 already exists and is owned by this Backup, so create nothing. Got " + JSON.stringify(plan.create.map((j) => j.metadata.name)));
});
