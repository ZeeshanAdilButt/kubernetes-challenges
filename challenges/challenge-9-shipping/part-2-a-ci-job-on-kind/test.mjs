// test.mjs: the grade of challenge 9 part 2.
//
//   node --test challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs
//
// Reads your copy of the workflow, .github/workflows/challenge-9.yml at the repository root
// (not the starter in this folder), and the c9.p2 facts that ci-local.mjs wrote.
// No check here talks to the cluster. CRLF line endings are fine.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { readFacts } from "../../../toolkit/facts.js";
import { parseSteps, repoRoot, WORKFLOW, PINNED } from "./ci-local.mjs";

const RUN = "run node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs";
const COPY = "copy the workflow first: mkdir -p .github/workflows, then cp challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/challenge-9.yml .github/workflows/challenge-9.yml";

function workflow() {
  const file = path.join(repoRoot(), WORKFLOW);
  assert.ok(fs.existsSync(file), `no .github/workflows/challenge-9.yml: ${COPY}`);
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  return { text, steps: parseSteps(text) };
}

function runIndex(steps, re) {
  return steps.findIndex((s) => s.run && re.test(s.run));
}

describe("files", () => {
  test("the workflow is in .github/workflows", () => {
    workflow();
  });

  test("the job runs on ubuntu-latest", () => {
    const { text } = workflow();
    assert.match(text, /^\s+runs-on:\s*ubuntu-latest\s*$/m, "the job chart-on-kind should say runs-on: ubuntu-latest");
  });

  test("every action is pinned to a full commit SHA", () => {
    const { steps } = workflow();
    const unpinned = steps.filter((s) => s.uses && !PINNED.test(s.uses));
    const lines = unpinned.map((s) => {
      const [repo, ref] = s.uses.split("@");
      const [owner, name] = repo.split("/");
      return `${s.uses} is not pinned to a 40-character commit SHA: look it up with git ls-remote https://github.com/${owner}/${name} refs/tags/${ref ?? "<tag>"}`;
    });
    assert.equal(unpinned.length, 0, lines.join("\n"));
  });

  test("the kind action makes kc-c9 from the toolkit's one-node config", () => {
    const { steps } = workflow();
    const k = steps.find((s) => s.uses.startsWith("helm/kind-action@"));
    assert.ok(k, "no helm/kind-action step: the job needs a kind cluster");
    assert.equal(k.with.cluster_name, "kc-c9", "the kind action should set cluster_name: kc-c9, so the context is kind-kc-c9");
    assert.equal(k.with.config, "toolkit/kind/one-node.yaml", "the kind action should set config: toolkit/kind/one-node.yaml (the node image pinned by digest)");
  });

  test("setup-helm installs a fixed Helm 4 version", () => {
    const { steps } = workflow();
    const h = steps.find((s) => s.uses.startsWith("azure/setup-helm@"));
    assert.ok(h, "no azure/setup-helm step: the job needs Helm");
    assert.match(String(h.with.version ?? ""), /^v4\.\d+\.\d+$/, `setup-helm version is ${h.with.version ?? "not set"}: write a fixed v4 version such as v4.3.2, not latest`);
  });

  test("the built image is loaded into the kind node before the install", () => {
    const { steps } = workflow();
    const b = runIndex(steps, /docker build\b/);
    assert.notEqual(b, -1, "no docker build step");
    const image = (steps[b].run.match(/-t\s+(\S+)/) ?? [])[1];
    const l = runIndex(steps, /kind load docker-image\s+\S+\s+--name\s+kc-c9\b/);
    assert.notEqual(l, -1, `no step loads the image into the kind node: add a step after the build that runs kind load docker-image ${image ?? "<image>"} --name kc-c9`);
    const loaded = steps[l].run.match(/kind load docker-image\s+(\S+)/)[1];
    assert.equal(loaded, image, `the load step loads ${loaded}, but the build makes ${image}`);
    const inst = runIndex(steps, /helm upgrade --install\b/);
    assert.ok(l > b, "the load step must come after the docker build step");
    assert.ok(inst === -1 || l < inst, "the load step must come before the helm upgrade --install step");
  });

  test("the install waits, with a timeout, for the image it built", () => {
    const { steps } = workflow();
    const i = runIndex(steps, /helm upgrade --install\b/);
    assert.notEqual(i, -1, "no helm upgrade --install step");
    const run = steps[i].run;
    const missing = ["--wait", "--timeout"].filter((f) => !new RegExp(`(^|\\s)${f}(\\s|=|$)`).test(run));
    assert.equal(missing.length, 0, `the install has no ${missing.join(" and no ")}: without them Helm reports success before the Pods are ready; add --wait --timeout 180s`);
    const b = runIndex(steps, /docker build\b/);
    const tag = b === -1 ? undefined : ((steps[b].run.match(/-t\s+(\S+)/) ?? [])[1] ?? "").split(":")[1];
    const set = (run.match(/--set\s+(?:\S*,)?image\.tag=([^\s,]+)/) ?? [])[1];
    assert.equal(set, tag, `the install sets image.tag=${set ?? "(nothing)"}, but the build tags ${tag ?? "(nothing)"}`);
  });

  test("the token can only read, and no secret is used", () => {
    const { text } = workflow();
    assert.match(text, /^permissions:\s*\n\s+contents:\s*read\s*$/m, "the workflow should have permissions: contents: read");
    assert.doesNotMatch(text, /:\s*write\b/, "the workflow gives the token a write permission: keep contents: read only");
    assert.doesNotMatch(text, /secrets\./, "the workflow uses a secret: this job needs none");
  });
});

function fact(facts, name) {
  assert.ok(name in facts, `${name} is missing: ${RUN}`);
  return facts[name];
}

describe("facts", () => {
  test("every run step passed on kc-c9", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p2.failed_step"), "", `the step ${f["c9.p2.failed_step"]} failed: fix it and ${RUN} again`);
    assert.ok(fact(f, "c9.p2.run_steps_count") >= 6, `c9.p2.run_steps_count is ${f["c9.p2.run_steps_count"]}: the fixed job has at least 6 run steps; ${RUN}`);
    assert.equal(fact(f, "c9.p2.steps_passed"), f["c9.p2.run_steps_count"], `${f["c9.p2.steps_passed"]} of ${f["c9.p2.run_steps_count"]} steps passed: ${RUN}`);
  });

  test("the run used pinned actions and loaded the image", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p2.uses_pinned_count"), fact(f, "c9.p2.uses_count"), `${f["c9.p2.uses_pinned_count"]} of ${f["c9.p2.uses_count"]} actions were pinned in that run: pin them and ${RUN} again`);
    assert.equal(fact(f, "c9.p2.kind_load_present"), true, `c9.p2.kind_load_present is not true: add the load step and ${RUN} again`);
  });

  test("the smoke test passed", () => {
    const f = readFacts();
    assert.equal(fact(f, "c9.p2.helm_test_phase"), "Succeeded", `c9.p2.helm_test_phase is ${f["c9.p2.helm_test_phase"] || "empty"}, not Succeeded: ${RUN}`);
  });
});
