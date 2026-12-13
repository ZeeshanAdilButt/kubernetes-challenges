// test.mjs: challenge 15 part 2. Run: node --test challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c15" : false;

const runCmd = "node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs";

function podSpec() {
  const job = readYamlAll(file("export-job.yaml")).find((d) => d?.kind === "Job" && d?.metadata?.name === "daily-export");
  assert.ok(job, "export-job.yaml has no Job named daily-export");
  const spec = job.spec?.template?.spec;
  assert.ok(spec, "the Job daily-export has no Pod template spec");
  return spec;
}

const SHIPPER_MSG = "log-shipper is a regular container, so the Pod never ends and the Job never completes; move it to initContainers with restartPolicy: Always";

test("files: export is the only regular container", () => {
  const names = (podSpec().containers ?? []).map((c) => c.name);
  assert.ok(!names.includes("log-shipper"), SHIPPER_MSG);
  assert.deepEqual(names, ["export"], `containers holds ${JSON.stringify(names)}: keep export as the one regular container`);
});

test("files: log-shipper is a native sidecar", () => {
  const shipper = (podSpec().initContainers ?? []).find((c) => c.name === "log-shipper");
  assert.ok(shipper, SHIPPER_MSG);
  assert.equal(shipper.restartPolicy, "Always", "log-shipper is under initContainers but has no restartPolicy: Always, so it is a plain init container: tail -F never ends and export never starts");
  assert.ok((shipper.volumeMounts ?? []).some((m) => m.name === "logs" && m.mountPath === "/logs"), "log-shipper must still mount the volume logs at /logs, unchanged");
});

test("files: the Pod restartPolicy stays Never", () => {
  assert.equal(podSpec().restartPolicy, "Never", "the Pod restartPolicy must stay Never: with backoffLimit 0 the export runs once");
});

test("files: every container sets requests and limits", () => {
  const spec = podSpec();
  for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) {
    for (const k of ["requests", "limits"]) {
      for (const r of ["cpu", "memory"]) {
        assert.ok(c.resources?.[k]?.[r], `container ${c.name} has no resources.${k}.${r}: every Pod in this course sets requests and limits`);
      }
    }
  }
});

function fact(name) {
  const facts = readFacts();
  assert.ok(name in facts && facts[name] !== null, `${name} is missing: run ${runCmd}`);
  return facts[name];
}

test("facts: the control (shipper as a regular container) never completed", { skip: needsRun }, () => {
  assert.equal(fact("c15.p2.control_complete"), false, "c15.p2.control_complete is not false: the control Job completed, which the starter should not do");
});

test("facts: your Job completed and the shipper saw the last line", { skip: needsRun }, () => {
  assert.equal(fact("c15.p2.yours_complete"), true, "c15.p2.yours_complete is not true: daily-export did not complete; is log-shipper under initContainers with restartPolicy: Always?");
  assert.equal(fact("c15.p2.yours_shipper_saw_last_line"), true, "c15.p2.yours_shipper_saw_last_line is not true: kubectl logs job/daily-export -c log-shipper does not end with export line 5");
});
