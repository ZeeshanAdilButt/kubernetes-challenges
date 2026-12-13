// Lab 25.3: prepare kc-c25 and start the clock.
//
//   node challenges/lab-25-3-ckad-tasks/start.mjs
//
// The context guard first (kind-kc-c25 only). Applies demo.yaml (the namespaces demo and ckad,
// each with the LimitRange kc-defaults, and the sample Deployment menu), pulls the three images
// into the node so the download is not counted, then writes the start time to .started
// (in .gitignore). Run it again to start the clock again.

import fs from "node:fs";
import path from "node:path";
import { dockerExec, guard, kubectl } from "../../toolkit/kube.js";
import { LIMIT_MINUTES, MODULE, STARTED, here } from "./run.mjs";

guard(MODULE);
kubectl(["apply", "-f", path.join(here, "demo.yaml")]);
console.log("applied demo.yaml: namespaces demo and ckad with the LimitRange kc-defaults, Deployment menu in demo");
for (const image of ["nginx:1.27", "nginx:1.28", "busybox:1.36"]) {
  console.log(`pulling ${image} into kc-c25-control-plane (not counted in your time)`);
  dockerExec("kc-c25-control-plane", ["crictl", "pull", image]);
}
const now = new Date().toISOString();
fs.writeFileSync(STARTED, `${now}\n`);
console.log(`clock started: ${now}. You have ${LIMIT_MINUTES} minutes for six tasks, in any order.`);
