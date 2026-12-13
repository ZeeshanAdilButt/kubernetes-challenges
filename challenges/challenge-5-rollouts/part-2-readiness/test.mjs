// test.mjs: challenge 5 part 2.
//   node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs
// "files" reads deployment.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs writes from your own cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readDeployment, resolveLimit, assertReadiness, factsReader } from "../checks.mjs";

const RUN = "node challenges/challenge-5-rollouts/part-2-readiness/run.mjs";
const file = new URL("./deployment.yaml", import.meta.url);

describe("files", () => {
  test("a readiness probe on /ready, port 8080", () => {
    assertReadiness(readDeployment(file).c);
  });

  test("no liveness probe on /ready", () => {
    const { c } = readDeployment(file);
    assert.notEqual(c.livenessProbe?.httpGet?.path, "/ready", "the livenessProbe checks /ready, which says 503 during the warm-up, so the kubelet restarts each new container: point it at /health or remove it");
  });

  test("the rollout limits are written: surge 1 or more, unavailable 0", () => {
    const { d } = readDeployment(file);
    const ru = d.spec?.strategy?.rollingUpdate;
    assert.ok(ru && ru.maxSurge !== undefined && ru.maxUnavailable !== undefined, "write the rollout limits under spec.strategy.rollingUpdate: maxSurge: 1 and maxUnavailable: 0");
    const replicas = d.spec?.replicas ?? 1;
    const surge = resolveLimit(ru.maxSurge, replicas, true);
    const unavailable = resolveLimit(ru.maxUnavailable, replicas, false);
    assert.equal(unavailable, 0, `maxUnavailable ${ru.maxUnavailable} resolves to ${unavailable} for ${replicas} replicas: it must be 0, so capacity never drops`);
    assert.ok(surge >= 1, `maxSurge ${ru.maxSurge} resolves to ${surge} for ${replicas} replicas: with maxUnavailable 0 it must be 1 or more, or the rollout cannot move`);
  });
});

describe("facts", () => {
  const { facts, need } = factsReader(RUN);

  test("three trials were recorded", () => {
    const t = need("c5.p2.failed_requests_trials");
    assert.ok(Array.isArray(t) && t.length === 3, `c5.p2.failed_requests_trials has ${Array.isArray(t) ? t.length : 0} entries, not 3: the run stopped early`);
  });

  test("no container restarted", () => {
    assert.equal(need("c5.p2.restarts_count"), 0, `c5.p2.restarts_count is ${facts["c5.p2.restarts_count"]}: a liveness probe still kills new containers`);
  });

  test("the rollout happened under load", () => {
    assert.ok(need("c5.p2.versions_seen_count") >= 2, "c5.p2.versions_seen_count is below 2: only one version answered");
  });

  test("no more failures than part 1", () => {
    assert.ok("c5.p1.failed_requests" in facts, "c5.p1.failed_requests is missing: run part 1 first (node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs)");
    const p2 = need("c5.p2.failed_requests");
    assert.ok(p2 <= facts["c5.p1.failed_requests"], `c5.p2.failed_requests is ${p2}, more than part 1's ${facts["c5.p1.failed_requests"]}: check the readiness probe`);
  });
});
