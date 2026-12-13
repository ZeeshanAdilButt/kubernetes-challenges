// Challenge 11 part 2: the fixed budget file, your plan, the facts of the move, and which
// clusters are left.
//   node --test challenges/challenge-11-operations/part-2-upgrade-by-replacement/test.mjs
// Run it before you delete kc-c11b: the live check reads kind get clusters.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const file = (name) => new URL(`./${name}`, import.meta.url);
const P2 = "challenges/challenge-11-operations/part-2-upgrade-by-replacement";
const RUN = `node ${P2}/run.mjs`;
const CHECK = `node ${P2}/check-apis.mjs kind-kc-c11b`;

function resolveCount(v, replicas) {
  if (typeof v === "number") return v;
  const m = String(v).match(/^(\d+)%$/);
  return m ? Math.ceil((Number(m[1]) * replicas) / 100) : NaN;
}

function fact(name, writer) {
  const facts = readFacts();
  assert.ok(name in facts, `${name} is missing: run ${writer}`);
  return facts[name];
}

test("app/pdb.yaml uses an apiVersion the new cluster serves", () => {
  const pdb = readYaml(file("app/pdb.yaml"));
  assert.notEqual(pdb.apiVersion, "policy/v1beta1", "app/pdb.yaml uses policy/v1beta1, which is no longer served as of 1.25: use policy/v1");
  assert.equal(pdb.apiVersion, "policy/v1", `app/pdb.yaml uses ${pdb.apiVersion}: use policy/v1`);
  assert.equal(pdb.kind, "PodDisruptionBudget");
});

test("app/pdb.yaml still keeps 2 of 3 Pods and allows 1", () => {
  const spec = readYaml(file("app/pdb.yaml")).spec ?? {};
  assert.equal(spec.selector?.matchLabels?.app, "daftar-api", "the budget must still select app: daftar-api");
  const hasMin = spec.minAvailable !== undefined;
  const hasMax = spec.maxUnavailable !== undefined;
  assert.ok(hasMin !== hasMax, "set exactly one of minAvailable and maxUnavailable");
  if (hasMax) assert.equal(resolveCount(spec.maxUnavailable, 3), 1, "maxUnavailable must resolve to 1 of 3");
  if (hasMin) assert.equal(resolveCount(spec.minAvailable, 3), 2, "minAvailable must resolve to 2 of 3");
  assert.equal(spec.unhealthyPodEvictionPolicy, "AlwaysAllow", "keep unhealthyPodEvictionPolicy: AlwaysAllow");
});

test("runbook.md has every blank filled", () => {
  const text = fs.readFileSync(file("runbook.md"), "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in runbook.md");
  const numbered = text.split(/\r?\n/).filter((l) => /^\s*\d+\.\s+\S/.test(l)).length;
  assert.ok(numbered >= 10, `runbook.md has ${numbered} numbered lines: keep the 10 steps`);
});

test("check-apis.mjs found every file served by kind-kc-c11b", () => {
  const ctx = fact("c11.p2.apis_checked_context", CHECK);
  const notServed = fact("c11.p2.apis_not_served_count", CHECK);
  assert.ok(ctx === "kind-kc-c11b" && notServed === 0, "run check-apis.mjs against kind-kc-c11b until every file is served");
});

test("the new cluster is exactly one minor newer", () => {
  const oldMinor = fact("c11.p2.old_server_minor", RUN);
  const newMinor = fact("c11.p2.new_server_minor", RUN);
  assert.equal(newMinor, oldMinor + 1, `the old server is minor ${oldMinor} and the new one ${newMinor}: upgrade one minor at a time`);
});

test("the smoke test and the move failed nothing, and both clusters served", () => {
  assert.equal(fact("c11.p2.smoke_failed", RUN), 0, "the smoke test of the new cluster failed requests: fix the new cluster before you move traffic");
  const failed = fact("c11.p2.move_failed_requests", RUN);
  assert.equal(failed, 0, `c11.p2.move_failed_requests is ${failed}, the goal is 0`);
  assert.ok(fact("c11.p2.move_requests_old", RUN) > 0, "no request went to the old cluster: run the move again");
  assert.ok(fact("c11.p2.move_requests_new", RUN) > 0, "no request went to the new cluster: run the move again");
});

test("the old cluster is gone and the new one is left", (t) => {
  const r = spawnSync("kind", ["get", "clusters"], { encoding: "utf8" });
  if (r.error || r.status !== 0) {
    t.skip("kind is not installed: live check skipped, facts checked");
    return;
  }
  const names = `${r.stdout}\n${r.stderr}`.split(/\r?\n/).map((s) => s.trim());
  assert.ok(!names.includes("kc-c11"), "the old cluster kc-c11 still exists: delete it when you trust the new one");
  if (!names.includes("kc-c11b")) t.skip("no clusters left: live check skipped, facts checked");
});
