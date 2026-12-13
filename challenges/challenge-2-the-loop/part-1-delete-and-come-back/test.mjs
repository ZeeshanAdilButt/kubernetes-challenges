// Challenge 2, part 1: checks deployment.yaml, the live Deployment and the c2.p1 facts.
//
//   cd challenges/challenge-2-the-loop/part-1-delete-and-come-back && node --test test.mjs
//
// The file checks need no cluster. The live checks call the guard first; KC_SKIP_LIVE=1
// skips them (used to check this test on a machine without kc-c2).

import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { kubectlRun, kubectlJson } from "../../../toolkit/kube.js";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { liveGuard } from "../tools/loop.mjs";

const file = fileURLToPath(new URL("./deployment.yaml", import.meta.url));
const deploy = readYaml(file);
const facts = readFacts();
const skipLive = process.env.KC_SKIP_LIVE === "1" ? "KC_SKIP_LIVE=1: needs the cluster kc-c2" : false;
const HINT = "make the template labels match the selector";

test("the template labels match the selector", () => {
  const selector = deploy?.spec?.selector?.matchLabels ?? {};
  const labels = deploy?.spec?.template?.metadata?.labels ?? {};
  for (const [k, v] of Object.entries(selector)) {
    assert.equal(labels[k], v, `the selector asks for ${k}=${v} and spec.template.metadata.labels has ${k}=${labels[k] ?? "(none)"}: ${HINT}`);
  }
});

test("the selector is still app: daftar-api", () => {
  assert.deepEqual(deploy?.spec?.selector?.matchLabels, { app: "daftar-api" }, "spec.selector.matchLabels changed: leave the selector as app: daftar-api and fix the template labels instead");
  assert.equal(deploy?.spec?.selector?.matchExpressions, undefined, "the selector has matchExpressions: leave it as matchLabels app: daftar-api");
});

test("the API server accepts deployment.yaml", { skip: skipLive }, () => {
  liveGuard();
  const r = kubectlRun(["apply", "--dry-run=server", "-f", file]);
  const line = (r.stderr || r.stdout).trim().split("\n").pop();
  assert.equal(r.code, 0, `${line}\n  ${HINT}`);
});

test("deployment/daftar-api has 3 ready replicas", { skip: skipLive }, () => {
  liveGuard();
  const d = kubectlJson(["get", "deployment", "daftar-api"]);
  assert.equal(d.status?.readyReplicas ?? 0, 3, "the Deployment does not have 3 ready replicas: kubectl apply -f deployment.yaml, then kubectl rollout status deployment/daftar-api");
});

test("the c2.p1 facts show a replacement owned by the same ReplicaSet", () => {
  const names = ["replicaset_name", "deleted_pod_name", "replacement_pod_name", "replacement_owner_name", "pods_after_delete_count", "names_reused_count", "replicaset_created_events_count", "replicaset_count"].map((n) => `c2.p1.${n}`);
  const missing = names.filter((n) => !(n in facts));
  assert.deepEqual(missing, [], `facts.json has no ${missing.join(", ")}: run node run.mjs in this folder`);
  assert.notEqual(facts["c2.p1.replacement_pod_name"], facts["c2.p1.deleted_pod_name"], "the replacement has the deleted Pod's name: run node run.mjs again");
  assert.equal(facts["c2.p1.replacement_owner_name"], facts["c2.p1.replicaset_name"], "the replacement's owner is not the ReplicaSet that owned the Pods");
  assert.equal(facts["c2.p1.pods_after_delete_count"], 3, "3 Pods should be Ready after the delete");
  assert.equal(facts["c2.p1.names_reused_count"], 0, "a deleted Pod's name came back: names are new every time");
  assert.equal(facts["c2.p1.replicaset_count"], 1, "the Deployment owns more than one ReplicaSet: deleting Pods never makes a new one");
});
