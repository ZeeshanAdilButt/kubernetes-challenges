// Lab 25.5 part 2: stop the clock.
//
//   node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/finish.mjs
//
// The context guard first (kind-kc-c25 only). Runs test.mjs against the cluster, then writes
// l25.5.p2.fixed and, unless reset.mjs was used, l25.5.p2.minutes (whole minutes since
// break.mjs, rounded up).

import fs from "node:fs";
import path from "node:path";
import { guard } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { LAB, LIMITS, MODULE, PART2, minutesUp, runTests, startedAt } from "../run.mjs";

guard(MODULE);
const start = startedAt(PART2);
if (start === null) {
  console.log("no start time: run node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/break.mjs first");
  process.exit(1);
}
const { tap, code, end } = runTests(PART2);
const fixed = code === 0;
const reset = fs.existsSync(path.join(PART2, ".reset-used"));
const facts = { [`l${LAB}.p2.fixed`]: fixed };
if (!reset) facts[`l${LAB}.p2.minutes`] = minutesUp(start, end);
writeFacts(facts);
for (const line of tap.split("\n").filter((l) => /^not ok \d+ /.test(l))) console.log(line);
console.log(reset
  ? `scheduler ${fixed ? "fixed" : "not fixed"}; restored by reset.mjs, so no time is recorded`
  : `scheduler ${fixed ? "fixed" : "not fixed"} in ${facts[`l${LAB}.p2.minutes`]} minutes (limit ${LIMITS[2]})`);
console.log(`facts written: node toolkit/facts.js l${LAB}.p2`);
