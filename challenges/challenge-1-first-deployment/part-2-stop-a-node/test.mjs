// Challenge 1, part 2: checks your guess and the c1.p2 facts. Reads files only, so it still
// passes after kc-c1 is deleted. No test asserts a particular time.
//
//   node --test challenges/challenge-1-first-deployment/part-2-stop-a-node/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readFacts } from "../../../toolkit/facts.js";

const facts = readFacts();
const RUN = "node challenges/challenge-1-first-deployment/part-2-stop-a-node/run.mjs";

test("prediction.json holds your guess in seconds", () => {
  const p = JSON.parse(fs.readFileSync(new URL("./prediction.json", import.meta.url), "utf8"));
  assert.ok(typeof p.recover_s_guess === "number" && p.recover_s_guess > 0, "recover_s_guess is not a number above 0: write your guess in seconds and commit prediction.json before you run");
});

test("at least one stop was timed", () => {
  assert.ok(facts["c1.p2.runs"] >= 1, `c1.p2.runs is ${facts["c1.p2.runs"] ?? "missing"}: ${RUN}, then docker stop the node it names`);
});

test("the Node went NotReady, and the Pods came back later", () => {
  const notready = facts["c1.p2.notready_s"];
  const recover = facts["c1.p2.recover_s"];
  assert.ok(notready > 0, `c1.p2.notready_s is ${notready ?? "missing"}: ${RUN}`);
  assert.ok(recover > notready, `c1.p2.recover_s (${recover ?? "missing"}) should be later than c1.p2.notready_s (${notready}): the Pods move only after the Node is NotReady`);
});

test("the stopped node held at least one Pod", () => {
  assert.ok(facts["c1.p2.pods_on_stopped_node"] >= 1, `c1.p2.pods_on_stopped_node is ${facts["c1.p2.pods_on_stopped_node"] ?? "missing"}: stop the node run.mjs names, which holds a daftar-api Pod`);
});

test("the node was started again and the Terminating Pods cleared", () => {
  assert.equal(facts["c1.p2.terminating_cleared"], true, `c1.p2.terminating_cleared is ${facts["c1.p2.terminating_cleared"] ?? "missing"}: docker start the node run.mjs named and let the script finish`);
});
