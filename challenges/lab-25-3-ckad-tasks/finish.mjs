// Lab 25.3: stop the clock.
//
//   node challenges/lab-25-3-ckad-tasks/finish.mjs
//
// The context guard first (kind-kc-c25 only). Runs test.mjs against the cluster, then writes
// l25.3.minutes (whole minutes since start.mjs, rounded up), l25.3.tasks_passed and
// l25.3.limit_minutes. A time over the limit is recorded, never failed.

import { guard } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { LAB, LIMIT_MINUTES, MODULE, TASKS, minutesUp, runTests, startedAt } from "./run.mjs";

guard(MODULE);
const start = startedAt();
if (start === null) {
  console.log("no start time: run node challenges/lab-25-3-ckad-tasks/start.mjs first");
  process.exit(1);
}
const { passed, end, output } = runTests();
const minutes = minutesUp(start, end);
writeFacts({
  [`l${LAB}.minutes`]: minutes,
  [`l${LAB}.tasks_passed`]: passed.length,
  [`l${LAB}.limit_minutes`]: LIMIT_MINUTES,
});
for (const line of output.split("\n").filter((l) => /^not ok \d+ - task/.test(l))) console.log(line);
console.log(`${passed.length} of ${TASKS} tasks passed in ${minutes} minutes (limit ${LIMIT_MINUTES})`);
console.log(`facts written: node toolkit/facts.js l${LAB}`);
