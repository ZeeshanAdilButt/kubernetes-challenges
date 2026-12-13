// Lab 25.5 part 1: break five things in the shop and start the 30 minute clock.
//
//   node challenges/lab-25-5-troubleshooting/part-1-five-faults/break.mjs
//
// The context guard first (kind-kc-c25 only). Pulls nginx:1.27 and busybox:1.36 into all three
// nodes; applies demo.yaml and waits for menu; cordons kc-c25-worker; taints kc-c25-worker2
// maintenance=true:NoSchedule; applies faults.yaml; writes .started (in .gitignore).

import path from "node:path";
import { dockerExec, guard, kubectl, kubectlJson } from "../../../toolkit/kube.js";
import { LIMITS, MODULE, PART1, startClock } from "../run.mjs";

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
kubectl(["apply", "-f", path.join(PART1, "demo.yaml")]);
kubectl(["rollout", "status", "deployment/menu", "-n", "demo", "--timeout=180s"]);
console.log("demo: menu is healthy, to compare with");
kubectl(["cordon", "kc-c25-worker"]);
kubectl(["taint", "node", "kc-c25-worker2", "maintenance=true:NoSchedule", "--overwrite"]);
kubectl(["apply", "-f", path.join(PART1, "faults.yaml")]);
const now = startClock(PART1);
console.log(`clock started: ${now}. You have ${LIMITS[1]} minutes for five faults in the namespace shop.`);
