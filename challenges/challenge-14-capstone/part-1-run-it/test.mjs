// Capstone part 1: what "Kapra runs" means.
//
//   node --test challenges/challenge-14-capstone/part-1-run-it/test.mjs
//
// The static half renders kapra/manifests with kubectl kustomize (no cluster needed) and checks
// every object of the contract. The live half reads the facts run.mjs wrote. On the starter
// it fails with one message per missing piece: together they are your task list.

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../../toolkit/facts.js";
import { part1Facts, part1Static, renderManifests } from "../tools/checks.mjs";

describe(`static: kapra/manifests (${renderManifests().via})`, () => {
  for (const r of part1Static()) test(r.name, () => assert.ok(r.ok, r.msg));
});

describe("live: the facts of part-1-run-it/run.mjs", () => {
  for (const r of part1Facts(readFacts())) test(r.name, () => assert.ok(r.ok, r.msg));
});
