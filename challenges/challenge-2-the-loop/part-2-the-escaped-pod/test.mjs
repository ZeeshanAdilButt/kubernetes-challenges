// Challenge 2, part 2: checks the escaped Pod on the live cluster and the c2.p2 facts.
//
//   cd challenges/challenge-2-the-loop/part-2-the-escaped-pod && node --test test.mjs
//
// After part 3 (c2.p3.final_replicas exists) the escaped Pod is deleted on purpose, so the
// live check is skipped and the recorded facts are checked instead. KC_SKIP_LIVE=1 skips
// the live check too (used to check this test on a machine without kc-c2).

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFacts } from "../../../toolkit/facts.js";
import { ESCAPED, isTerminating, liveGuard, podsFor, readyLive } from "../tools/loop.mjs";

const facts = readFacts();
const afterPart3 = "c2.p3.final_replicas" in facts;
const skipLive = afterPart3
  ? "part 3 deleted the escaped Pod on purpose; checking the recorded facts instead"
  : process.env.KC_SKIP_LIVE === "1" ? "KC_SKIP_LIVE=1: needs the cluster kc-c2" : false;

test("exactly one Pod has escaped, with no owner, and 3 still match", { skip: skipLive }, () => {
  liveGuard();
  const escaped = podsFor(ESCAPED).filter((p) => !isTerminating(p));
  assert.equal(escaped.length, 1, `${escaped.length} Pods have ${ESCAPED}: relabel exactly one with kubectl label pod <name> app=daftar-escaped --overwrite`);
  assert.equal((escaped[0].metadata.ownerReferences ?? []).length, 0, "the escaped Pod still has an owner: wait a few seconds and run the test again");
  assert.equal(readyLive(podsFor()).length, 3, "3 Ready Pods should match app=daftar-api: kubectl get pods --show-labels");
});

test("the c2.p2 facts show the Pod escaped and was replaced", () => {
  const names = ["escaped_pod_name", "escaped_owner_count", "escaped_phase", "matching_pods_count", "daftar_pods_total_count", "replacement_pod_name", "replicaset_current_count"].map((n) => `c2.p2.${n}`);
  const missing = names.filter((n) => !(n in facts));
  assert.deepEqual(missing, [], `facts.json has no ${missing.join(", ")}: run node run.mjs in this folder after the relabel`);
  assert.equal(facts["c2.p2.escaped_owner_count"], 0, "the escaped Pod had an owner when run.mjs read it");
  assert.equal(facts["c2.p2.escaped_phase"], "Running", "the escaped Pod was not Running: it should keep running after the relabel");
  assert.equal(facts["c2.p2.matching_pods_count"], 3, "3 Pods should match app=daftar-api");
  assert.equal(facts["c2.p2.daftar_pods_total_count"], 4, "4 Pods should carry the template hash: three counted and the escaped one");
  assert.notEqual(facts["c2.p2.replacement_pod_name"], facts["c2.p2.escaped_pod_name"], "the newest SuccessfulCreate names the escaped Pod: run node run.mjs again");
  assert.equal(facts["c2.p2.replicaset_current_count"], 3, "the ReplicaSet should count 3");
  const rs = facts["c2.p1.replicaset_name"];
  assert.ok(typeof rs === "string" && String(facts["c2.p2.escaped_pod_name"]).startsWith(`${rs}-`), `the escaped Pod should be one of ${rs ?? "the part 1 ReplicaSet"}'s Pods: finish part 1 first`);
});
