// Challenge 0, part 2: checks your guess, the c0.p2 facts and that kc-c0 is deleted.
// Needs no cluster: it reads prediction.json and facts.json, and asks kind for its list.
//
//   node --test challenges/challenge-0-setup/part-2-first-cluster-and-footprint/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { kindRun } from "../../../toolkit/kube.js";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs";
const facts = readFacts();

test("prediction.json holds your guess as a number", () => {
  const p = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
  assert.ok(typeof p.node_mem_mb_guess === "number" && p.node_mem_mb_guess > 0, "node_mem_mb_guess is not a number above 0: write your guess in MB, then commit prediction.json before you measure");
});

test("the guard refused the wrong context once", () => {
  assert.equal(facts["c0.p2.guard_refused"], true, `no refusal recorded: switch to kc-guard-test and run ${RUN} once (chapter 2.3)`);
});

test("the node's memory was measured", () => {
  const samples = facts["c0.p2.node_mem_samples_mb"];
  assert.ok(Array.isArray(samples) && samples.length === 3 && samples.every((s) => typeof s === "number"), `c0.p2.node_mem_samples_mb does not hold three numbers: run ${RUN} with kind-kc-c0 as the context`);
  assert.ok(facts["c0.p2.node_mem_mb"] > 0, `c0.p2.node_mem_mb is not above 0: run ${RUN}`);
});

test("the cluster ran Kubernetes 1.37", () => {
  const v = facts["c0.p2.k8s_server_version"];
  assert.ok(typeof v === "string" && v.startsWith("v1.37"), v ? `the server version was ${v}; kc-c0 should run v1.37 from the pinned node image` : `c0.p2.k8s_server_version is missing: run ${RUN}`);
});

test("kc-c0 is deleted", () => {
  const r = kindRun(["get", "clusters"]);
  assert.notEqual(r.code, 127, "kind is not on the PATH: node toolkit/check-setup.mjs");
  assert.equal(r.code, 0, `kind get clusters failed: ${(r.stderr || r.stdout).trim()}`);
  const clusters = r.stdout.split("\n").map((s) => s.trim());
  assert.ok(!clusters.includes("kc-c0"), "kc-c0 still exists: run node toolkit/cluster.mjs delete kc-c0");
});
