// Capstone part 4: the defence, and parts 1 to 3 once more.
//
//   node --test challenges/challenge-14-capstone/part-4-defend-it/test.mjs
//
// It checks DEFENCE.md (the two links, six answers of 40 words or more, six numbers that match
// your facts), then runs the static and facts checks of parts 1 to 3 again. No cluster needed;
// part 2's chart checks need Helm, and part 1's render needs kubectl (or its built-in render).

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../../toolkit/facts.js";
import { part1Facts, part1Static, part2Facts, part2StaticHelm, part2StaticNoHelm, part3Facts, part3Static, part4Checks } from "../tools/checks.mjs";

const facts = readFacts();

describe("DEFENCE.md", () => {
  for (const r of part4Checks(facts)) test(r.name, () => assert.ok(r.ok, r.msg));
});

describe("parts 1 to 3 still pass", () => {
  const groups = [["part 1", [...part1Static(), ...part1Facts(facts)]], ["part 2", [...part2StaticNoHelm(), ...part2StaticHelm(), ...part2Facts(facts)]], ["part 3", [...part3Static(facts), ...part3Facts(facts)]]];
  for (const [label, list] of groups) for (const r of list) test(`${label}: ${r.name}`, () => assert.ok(r.ok, r.msg));
});
