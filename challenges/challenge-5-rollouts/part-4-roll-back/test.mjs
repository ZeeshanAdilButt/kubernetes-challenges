// test.mjs: challenge 5 part 4.
//   node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs
// "files" reads deployment.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs writes from your own cluster.
// "cluster" reads the live Deployment and its history from kc-c5, so run it before you delete the cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readDeployment, assertReadiness, assertPreStopAndGrace, factsReader } from "../checks.mjs";
import { guard, kubectl, kubectlJson } from "../../../toolkit/kube.js";

const RUN = "node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs";
const file = new URL("./deployment.yaml", import.meta.url);

describe("files", () => {
  test("a progress deadline of 120 s or less", () => {
    const { d } = readDeployment(file);
    const p = d.spec?.progressDeadlineSeconds;
    assert.ok(p !== undefined && p !== null, "progressDeadlineSeconds is not written, so a stuck rollout is reported only after 600 s: add progressDeadlineSeconds: 60 under spec");
    assert.ok(Number.isInteger(p) && p <= 120, `progressDeadlineSeconds is ${p}: use 120 or less (the chapter uses 60)`);
    const min = d.spec?.minReadySeconds ?? 0;
    assert.ok(p > min, `progressDeadlineSeconds ${p} must be greater than minReadySeconds ${min}`);
  });

  test("the readiness probe and the preStop of part 3 are still there", () => {
    const { c, pod } = readDeployment(file);
    assertReadiness(c);
    assertPreStopAndGrace(c, pod);
  });
});

describe("facts", () => {
  const { need } = factsReader(RUN);

  test("the bad release was reported by its deadline", () => {
    assert.equal(typeof need("c5.p4.deadline_exceeded_s"), "number");
  });

  test("zero failed requests through the bad day", () => {
    const n = need("c5.p4.failed_requests");
    assert.equal(n, 0, `c5.p4.failed_requests is ${n}, the goal is 0`);
  });

  test("the bad version never got a ready Pod", () => {
    const n = need("c5.p4.bad_ready_pods_max");
    assert.equal(n, 0, `c5.p4.bad_ready_pods_max is ${n}: a Pod of the bad version became ready, so check the readiness probe`);
  });
});

describe("cluster", () => {
  test("the live Deployment is back on VERSION=1.0.0", () => {
    guard(5, { quiet: true });
    const d = kubectlJson(["get", "deployment", "daftar-api"]);
    const c = d.spec.template.spec.containers.find((x) => x.name === "daftar-api");
    const v = (c.env ?? []).find((e) => e.name === "VERSION")?.value;
    assert.equal(v, "1.0.0", `the live Deployment has VERSION=${v}: run kubectl rollout undo deployment/daftar-api`);
  });

  test("the history holds the bad release with its change cause", () => {
    guard(5, { quiet: true });
    const out = kubectl(["rollout", "history", "deployment/daftar-api"]);
    const rows = out.split(/\r?\n/).filter((l) => /^\d+\s/.test(l.trim()));
    assert.ok(rows.length >= 2, `kubectl rollout history lists ${rows.length} revision(s): release the bad version and undo it`);
    assert.ok(rows.some((l) => l.includes("2.0.0 never ready")), "no revision has the change cause 2.0.0 never ready: run the kubectl set env command of part 4, wait until two ReplicaSets exist, then run the kubectl annotate command");
  });
});
