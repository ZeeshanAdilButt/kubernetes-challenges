// Challenge 2, part 3: checks predictions.json (filled and committed), the c2.p3 facts and
// the live cluster at the end (no escaped Pod, 3 matching).
//
//   cd challenges/challenge-2-the-loop/part-3-scale-and-read-the-events && node --test test.mjs
//
// The file and Git checks need no cluster. KC_SKIP_LIVE=1 skips the live check (used to
// check this test on a machine without kc-c2).

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { ESCAPED, isTerminating, liveGuard, podsFor, readyLive } from "../tools/loop.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const facts = readFacts();
const skipLive = process.env.KC_SKIP_LIVE === "1" ? "KC_SKIP_LIVE=1: needs the cluster kc-c2" : false;
const git = (args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });

test("predictions.json holds two whole numbers and two booleans", () => {
  const p = JSON.parse(fs.readFileSync(path.join(here, "predictions.json"), "utf8"));
  const nulls = Object.entries(p).filter(([, v]) => v === null).map(([k]) => k);
  assert.deepEqual(nulls, [], `predictions.json still has null for ${nulls.join(", ")}: write your guesses, then commit the file`);
  for (const k of ["scale_up_created_count", "scale_down_deleted_count"]) assert.ok(Number.isInteger(p[k]) && p[k] >= 0, `${k} should be a whole number`);
  for (const k of ["escaped_pod_still_running", "new_replicaset_on_scale"]) assert.equal(typeof p[k], "boolean", `${k} should be true or false`);
});

test("predictions.json is committed, with no change since", () => {
  assert.equal(git(["ls-files", "--error-unmatch", "predictions.json"]).status, 0, "predictions.json is not tracked by Git: git add predictions.json && git commit -m \"Challenge 2 part 3: my predictions\"");
  assert.equal(git(["diff", "--quiet", "HEAD", "--", "predictions.json"]).status, 0, "predictions.json has a change that is not committed: commit it on its own before you run");
});

test("the c2.p3 facts show the loop scaled one ReplicaSet both ways", () => {
  const names = ["scale_up_created_count", "scale_up_created_names", "scale_down_deleted_count", "scale_down_deleted_names", "deleted_were_newest", "replicaset_count", "scaling_events_count", "escaped_pod_untouched", "final_replicas", "predictions_matched_count"].map((n) => `c2.p3.${n}`);
  const missing = names.filter((n) => !(n in facts));
  assert.deepEqual(missing, [], `facts.json has no ${missing.join(", ")}: run node run.mjs in this folder`);
  assert.equal(facts["c2.p3.scale_up_created_count"], 2, "3 to 5 should create 2 Pods");
  assert.equal(facts["c2.p3.scale_down_deleted_count"], 3, "5 to 2 should delete 3 Pods");
  assert.equal(facts["c2.p3.replicaset_count"], 1, "scaling made a new ReplicaSet: only a template change does that");
  assert.ok(facts["c2.p3.scaling_events_count"] >= 2, "the Deployment should record at least 2 ScalingReplicaSet events");
  assert.equal(facts["c2.p3.escaped_pod_untouched"], true, "the escaped Pod was changed or gone during the run: keep it from part 2 and run again");
  assert.equal(facts["c2.p3.final_replicas"], 3, "the Deployment should end at 3 replicas");
});

test("no escaped Pod is left, and 3 Pods match", { skip: skipLive }, () => {
  liveGuard();
  const escaped = podsFor(ESCAPED).filter((p) => !isTerminating(p));
  assert.equal(escaped.length, 0, "the escaped Pod still runs: kubectl delete pod -l app=daftar-escaped");
  assert.equal(readyLive(podsFor()).length, 3, "3 Ready Pods should match app=daftar-api: kubectl scale deployment daftar-api --replicas=3");
});
