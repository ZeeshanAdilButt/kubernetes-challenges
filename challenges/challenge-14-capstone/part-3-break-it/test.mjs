// Capstone part 3: three drills and a runbook.
//
//   node --test challenges/challenge-14-capstone/part-3-break-it/test.mjs
//
// It reads prediction.json, RUNBOOK.md and facts.json; no cluster needed. No test asserts a time.

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../../toolkit/facts.js";
import { part3Facts, part3Static } from "../tools/checks.mjs";

const facts = readFacts();

describe("static: the guesses and the runbook", () => {
  for (const r of part3Static(facts)) test(r.name, () => assert.ok(r.ok, r.msg));
});

describe("live: the facts of the three drills", () => {
  for (const r of part3Facts(facts)) test(r.name, () => assert.ok(r.ok, r.msg));
});
