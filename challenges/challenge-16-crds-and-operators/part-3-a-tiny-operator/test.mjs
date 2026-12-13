// test.mjs: challenge 16 part 3. Run: node --test challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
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
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c16" : false;

const P3 = "challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator";
const RUN = `run node ${P3}/run.mjs first`;

function fact(name) {
  const facts = readFacts();
  const key = `c16.p3.${name}`;
  assert.ok(key in facts, `${key} is missing: ${RUN}`);
  return facts[key];
}

// Git checks: skipped in files-only mode and outside a git repository.
function gitSkip() {
  if (filesOnly) return "KC_FILES_ONLY=1: needs git history";
  const r = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: path.dirname(file("prediction.json")), encoding: "utf8" });
  if (r.error || r.status !== 0 || r.stdout.trim() !== "true") return "git is not available here, or this is not a git repository";
  return false;
}

test("files: prediction.json holds your guess", () => {
  const p = file("prediction.json");
  assert.ok(fs.existsSync(p), `prediction.json is missing in ${P3}: write { "down_guess": "..." } there and commit it before the drill`);
  let guess;
  try {
    guess = JSON.parse(fs.readFileSync(p, "utf8"));
  } catch (e) {
    assert.fail(`prediction.json is not valid JSON (${e.message}): write { "down_guess": "..." }`);
  }
  assert.ok(guess && typeof guess === "object" && "down_guess" in guess, "prediction.json needs the key down_guess");
  assert.ok(guess.down_guess !== null && String(guess.down_guess).trim() !== "", "down_guess is null: write what happens to a Job deleted while the operator is stopped, and after it starts again, then commit prediction.json");
});

test("git: prediction.json is committed", { skip: gitSkip() }, () => {
  const p = file("prediction.json");
  const cwd = path.dirname(p);
  const log = spawnSync("git", ["log", "-1", "--format=%H", "--", path.basename(p)], { cwd, encoding: "utf8" });
  assert.ok(log.status === 0 && log.stdout.trim() !== "", `prediction.json was never committed: git add ${P3}/prediction.json && git commit -m "Challenge 16 part 3: my guess"`);
});

test("facts: the operator makes the first Job, owned by the Backup", { skip: needsRun }, () => {
  const s = fact("first_job_s");
  assert.ok(typeof s === "number" && s > 0, `c16.p3.first_job_s should be a number of seconds above 0. Got ${JSON.stringify(s)}`);
  assert.equal(fact("owner_kind_name"), "Backup/nightly", "the Job's first owner reference should be Backup/nightly: your reconcileBackup must set ownerReferences (part 2)");
});

test("facts: the status follows the Job to Succeeded", { skip: needsRun }, () => {
  assert.equal(fact("phase_final"), "Succeeded", "Backup nightly should reach phase Succeeded: read the operator log in results.md");
  assert.equal(fact("observed_generation"), 1, "observedGeneration should be 1, the generation the operator acted on");
});

test("facts: a deleted Job is made again", { skip: needsRun }, () => {
  const s = fact("recreate_s");
  assert.ok(typeof s === "number" && s > 0, `c16.p3.recreate_s should be a number of seconds above 0. Got ${JSON.stringify(s)}`);
});

test("facts: a spec change replaces the Job", { skip: needsRun }, () => {
  assert.equal(fact("new_generation_job"), "nightly-g2", "after the spec patch, generation 2 wants the Job nightly-g2");
  assert.equal(fact("old_job_deleted"), true, "after the spec patch, the Job of the old spec, nightly-g1, should be deleted");
  assert.equal(fact("backoff_limit_g2"), 3, "retries is 3, so nightly-g2 should have backoffLimit 3");
});

test("facts: nothing changes while the operator is stopped, and it catches up", { skip: needsRun }, () => {
  assert.equal(fact("no_recreate_while_down"), true, "a Job was made while the operator was stopped: is a second operator running in terminal A? Stop it before run.mjs");
  assert.equal(fact("caught_up_after_restart"), true, "after the restart the operator should make nightly-g2 and weekly-g1 again");
  const s = fact("catch_up_s");
  assert.ok(typeof s === "number" && s > 0, `c16.p3.catch_up_s should be a number of seconds above 0. Got ${JSON.stringify(s)}`);
});

test("facts: the garbage collector follows the owner reference", { skip: needsRun }, () => {
  assert.equal(fact("gc_without_operator"), true, "the Jobs of a deleted Backup should be gone within 30 s with no operator running: they need an owner reference to the Backup");
});

test("facts: deleting the CRD takes every Backup with it", { skip: needsRun }, () => {
  assert.equal(fact("jobs_after_crd_delete"), 0, "deleting the CRD deletes every Backup, and the garbage collector their Jobs: no Job with the label kapra.example/backup should be left");
  assert.equal(fact("backups_after_crd_reapply"), 0, "a CRD applied again starts empty: no Backup should be listed");
});
