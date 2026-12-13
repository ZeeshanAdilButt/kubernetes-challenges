// Lab 25.5 part 1: stop the clock.
//
//   node challenges/lab-25-5-troubleshooting/part-1-five-faults/finish.mjs
//
// The context guard first (kind-kc-c25 only). Runs test.mjs against the cluster, then writes
// l25.5.minutes (whole minutes since break.mjs, rounded up), l25.5.faults_fixed and
// l25.5.limit_minutes. A time over the limit is recorded, never failed.

import { guard } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { LAB, LIMITS, MODULE, PART1, minutesUp, passedNumbers, runTests, startedAt } from "../run.mjs";

guard(MODULE);
const start = startedAt(PART1);
if (start === null) {
  console.log("no start time: run node challenges/lab-25-5-troubleshooting/part-1-five-faults/break.mjs first");
  process.exit(1);
}
const { tap, end } = runTests(PART1);
const fixed = passedNumbers(tap, "fault");
const minutes = minutesUp(start, end);
writeFacts({
  [`l${LAB}.minutes`]: minutes,
  [`l${LAB}.faults_fixed`]: fixed.length,
  [`l${LAB}.limit_minutes`]: LIMITS[1],
});
for (const line of tap.split("\n").filter((l) => /^not ok \d+ - fault/.test(l))) console.log(line);
console.log(`${fixed.length} of 5 faults fixed in ${minutes} minutes (limit ${LIMITS[1]})`);
console.log(`facts written: node toolkit/facts.js l${LAB}`);
