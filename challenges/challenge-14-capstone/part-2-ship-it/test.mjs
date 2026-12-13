// Capstone part 2: a chart, a pipeline and a deploy by digest.
//
//   node --test challenges/challenge-14-capstone/part-2-ship-it/test.mjs
//
// Three groups: the files (Chart.yaml, values, the workflow; no Helm needed), the chart as
// rendered by helm template (Helm needed, no cluster), and the facts of run.mjs and
// ci-local.mjs. The test cannot see GitHub: the link of your green run goes into DEFENCE.md.

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFacts } from "../../../toolkit/facts.js";
import { part2Facts, part2StaticHelm, part2StaticNoHelm } from "../tools/checks.mjs";

describe("static: the chart files, the values and the workflow", () => {
  for (const r of part2StaticNoHelm()) test(r.name, () => assert.ok(r.ok, r.msg));
});

describe("static: the chart rendered with helm template", () => {
  for (const r of part2StaticHelm()) test(r.name, () => assert.ok(r.ok, r.msg));
});

describe("live: the facts of part-2-ship-it/run.mjs and ci-local.mjs", () => {
  for (const r of part2Facts(readFacts())) test(r.name, () => assert.ok(r.ok, r.msg));
});
