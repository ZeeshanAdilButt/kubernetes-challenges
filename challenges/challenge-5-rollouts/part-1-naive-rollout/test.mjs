// test.mjs: challenge 5 part 1.
//   node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs
// "files" reads prediction.json and deployment.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs writes from your own cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readDeployment, factsReader } from "../checks.mjs";

const RUN = "node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs";

describe("files", () => {
  test("prediction.json holds your guess", () => {
    const p = JSON.parse(fs.readFileSync(new URL("./prediction.json", import.meta.url), "utf8"));
    const g = p.failed_requests_guess;
    assert.ok(Number.isInteger(g) && g >= 0, "write your guess in prediction.json (a whole number of failed requests, 0 or more) and commit it before the run");
  });

  test("deployment.yaml stays naive: part 1 is the control", () => {
    const { c } = readDeployment(new URL("./deployment.yaml", import.meta.url));
    for (const k of ["readinessProbe", "livenessProbe", "startupProbe", "lifecycle"]) {
      assert.equal(c[k], undefined, `deployment.yaml has a ${k}: part 1 is the control, so keep it with no probe and no hook`);
    }
  });
});

describe("facts", () => {
  const { need } = factsReader(RUN);

  test("the run sent requests", () => {
    assert.ok(need("c5.p1.total_requests") > 0, "c5.p1.total_requests is 0: the load never reached the Service");
  });

  test("three trials were recorded", () => {
    const t = need("c5.p1.failed_requests_trials");
    assert.ok(Array.isArray(t) && t.length === 3, `c5.p1.failed_requests_trials has ${Array.isArray(t) ? t.length : 0} entries, not 3: run all three trials`);
  });

  test("the rollout happened under load", () => {
    assert.ok(need("c5.p1.versions_seen_count") >= 2, "c5.p1.versions_seen_count is below 2: only one version answered, so the load did not see the rollout");
  });
});
