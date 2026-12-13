// Lab 25.5 part 2: put the scheduler's original static Pod file back, for when you are stuck.
//
//   node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/reset.mjs
//
// The context guard first (kind-kc-c25 only); docker exec only into kc-c25-control-plane.
// Writes .scheduler-backup.yaml back to /etc/kubernetes/manifests/kube-scheduler.yaml and leaves
// a marker .reset-used, so the test says "restored by reset.mjs" and finish.mjs records no time.

import fs from "node:fs";
import path from "node:path";
import { dockerExec, guard } from "../../../toolkit/kube.js";
import { MODULE, NODE, PART2 } from "../run.mjs";

guard(MODULE);
const backup = path.join(PART2, ".scheduler-backup.yaml");
if (!fs.existsSync(backup)) {
  console.log("no .scheduler-backup.yaml: run break.mjs first");
  process.exit(1);
}
dockerExec(NODE, ["sh", "-c", "cat > /etc/kubernetes/manifests/kube-scheduler.yaml"], { input: fs.readFileSync(backup, "utf8") });
fs.writeFileSync(path.join(PART2, ".reset-used"), `${new Date().toISOString()}\n`);
console.log("static Pod files are back in /etc/kubernetes/manifests: the kubelet restarts the scheduler within about 20 s");
console.log("this attempt's time is not recorded; run break.mjs to try again");
