// Lab 25.4: prepare the three-node kc-c25 and start the clock.
//
//   node challenges/lab-25-4-cka-tasks/start.mjs
//
// The context guard first (kind-kc-c25 only). Pulls nginx:1.27 and busybox:1.36 into all three
// nodes, places the six shop Pods on kc-c25-worker (by cordoning kc-c25-worker2 while they
// start), starts the log-agent DaemonSet, creates team-a with reports and api, moves api to the
// tag nginx:1.99 that nobody built (without waiting), then writes the start time to .started.

import fs from "node:fs";
import path from "node:path";
import { dockerExec, guard, kubectl, kubectlJson } from "../../toolkit/kube.js";
import { LIMIT_MINUTES, MODULE, STARTED, here } from "./run.mjs";

guard(MODULE);
const NODES = ["kc-c25-control-plane", "kc-c25-worker", "kc-c25-worker2"];
const names = kubectlJson(["get", "nodes"]).items.map((n) => n.metadata.name).sort();
if (JSON.stringify(names) !== JSON.stringify(NODES)) {
  console.log("this lab needs three nodes: node toolkit/cluster.mjs create kc-c25 --nodes 3");
  process.exit(1);
}
for (const node of NODES) {
  for (const image of ["nginx:1.27", "busybox:1.36"]) {
    console.log(`pulling ${image} into ${node} (not counted in your time)`);
    dockerExec(node, ["crictl", "pull", image]);
  }
}
kubectl(["cordon", "kc-c25-worker2"]);
try {
  kubectl(["apply", "-f", path.join(here, "setup.yaml")]);
  kubectl(["rollout", "status", "deployment/shop", "-n", "default", "--timeout=180s"]);
} finally {
  kubectl(["uncordon", "kc-c25-worker2"]);
}
console.log("shop: 6 Pods on kc-c25-worker; log-agent on every node; team-a with reports");
kubectl(["rollout", "status", "daemonset/log-agent", "-n", "default", "--timeout=180s"]);
kubectl(["rollout", "status", "deployment/reports", "-n", "team-a", "--timeout=180s"]);
kubectl(["apply", "-f", path.join(here, "api.yaml")]);
kubectl(["rollout", "status", "deployment/api", "-n", "team-a", "--timeout=180s"]);
kubectl(["set", "image", "deployment/api", "-n", "team-a", "nginx=nginx:1.99"]);
console.log("api in team-a moved to nginx:1.99 (revision 2), not waited for");
const now = new Date().toISOString();
fs.writeFileSync(STARTED, `${now}\n`);
console.log(`clock started: ${now}. You have ${LIMIT_MINUTES} minutes for six tasks, in any order.`);
