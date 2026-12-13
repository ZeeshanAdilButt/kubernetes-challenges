// test.mjs: the grade of challenge 9 part 1.
//
//   node --test challenges/challenge-9-shipping/part-1-a-chart/test.mjs
//
// It runs the seven template tests of template.test.mjs (Helm, no cluster), helm lint --strict,
// checks your prediction, and reads the c9.p1 facts that run.mjs wrote from your cluster.
// No check here talks to the cluster, so the tests pass after you delete kc-c9.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import "./template.test.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const chart = path.join(here, "chart", "daftar-api");
const RUN = "run node challenges/challenge-9-shipping/part-1-a-chart/run.mjs";

describe("files", () => {
  test("prediction.json holds your guess", () => {
    let p;
    try {
      p = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
    } catch (err) {
      assert.fail(`prediction.json cannot be read (${err.message}): it should look like { "lint_catches_probe_fault": true }`);
    }
    assert.equal(typeof p.lint_catches_probe_fault, "boolean", "write your guess in prediction.json and commit it before you run helm lint");
  });
});

describe("helm lint", () => {
  test("helm lint --strict passes", () => {
    const r = spawnSync("helm", ["lint", chart, "--strict"], { encoding: "utf8" });
    if (r.error && r.error.code === "ENOENT") assert.fail("helm is not installed or not on the PATH: install Helm 4 and check it with helm version");
    const error = `${r.stdout}\n${r.stderr}`.split(/\r?\n/).find((l) => l.includes("[ERROR]") || l.includes("[WARNING]")) ?? "";
    assert.equal(r.status, 0, `helm lint --strict fails: ${error.trim() || "read helm lint's output"}`);
  });
});

function fact(facts, name) {
  assert.ok(name in facts, `${name} is missing: ${RUN}`);
  return facts[name];
}

describe("facts", () => {
  test("the chart installed and its test passed", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p1.install_ok"), true, `c9.p1.install_ok is not true: the install did not become ready; ${RUN} again after a fix`);
    assert.equal(fact(f, "c9.p1.helm_test_phase"), "Succeeded", `c9.p1.helm_test_phase is ${f["c9.p1.helm_test_phase"]}, not Succeeded: run helm test daftar-api -n daftar --logs and read the log`);
  });

  test("the live Deployment has the probe path and limit from values", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p1.live_readiness_path"), "/ready", `c9.p1.live_readiness_path is ${f["c9.p1.live_readiness_path"]}: the readiness probe should read .Values.probes.readiness.path`);
    assert.equal(fact(f, "c9.p1.live_memory_limit"), "128Mi", `c9.p1.live_memory_limit is ${f["c9.p1.live_memory_limit"] || "empty"}: the template should render .Values.resources`);
  });

  test("the bad upgrade failed and was rolled back", () => {
    const f = readFacts();
    assert.notEqual(fact(f, "c9.p1.bad_upgrade_exit_code"), 0, "the bad upgrade passed: does your readiness probe read .Values.probes.readiness.path?");
    const history = [...fact(f, "c9.p1.history")].sort((a, b) => a.revision - b.revision);
    const i = history.findIndex((h, k) => h.status === "failed" && history[k + 1] && history[k + 1].description === "Rollback to 1");
    assert.notEqual(i, -1, "c9.p1.history has no failed revision followed by a Rollback to 1: the bad upgrade was not rolled back");
  });

  test("the rollback to revision 1 brought back 2 replicas", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p1.replicas_after_rollback"), 2, `c9.p1.replicas_after_rollback is ${f["c9.p1.replicas_after_rollback"]}, not 2`);
    assert.equal(fact(f, "c9.p1.deployed_revision"), fact(f, "c9.p1.revisions_count"), "the newest revision is not the deployed one: read helm history daftar-api -n daftar");
  });
});
