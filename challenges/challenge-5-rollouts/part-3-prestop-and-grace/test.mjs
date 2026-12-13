// test.mjs: challenge 5 part 3.
//   node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs
// "files" reads deployment.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs writes from your own cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readDeployment, assertReadiness, assertPreStopAndGrace, factsReader } from "../checks.mjs";

const RUN = "node challenges/challenge-5-rollouts/part-3-prestop-and-grace/run.mjs";
const file = new URL("./deployment.yaml", import.meta.url);

describe("files", () => {
  test("a preStop sleep of 3 s or more and a grace period longer than it", () => {
    const { c, pod } = readDeployment(file);
    assertPreStopAndGrace(c, pod);
  });

  test("the readiness probe of part 2 is still there", () => {
    assertReadiness(readDeployment(file).c);
  });
});

describe("facts", () => {
  const { facts, need } = factsReader(RUN);

  test("zero failed requests", () => {
    const n = need("c5.p3.failed_requests");
    assert.equal(n, 0, `c5.p3.failed_requests is ${n}, the goal is 0. Raise the preStop sleep and the grace period, then run again.`);
  });

  test("no container restarted", () => {
    assert.equal(need("c5.p3.restarts_count"), 0, `c5.p3.restarts_count is ${facts["c5.p3.restarts_count"]}: look at the liveness probe`);
  });
});
