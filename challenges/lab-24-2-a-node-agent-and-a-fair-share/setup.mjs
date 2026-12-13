// Lab 24.2: prepare the three nodes, install metrics-server and note the start time.
//
//   node challenges/lab-24-2-a-node-agent-and-a-fair-share/setup.mjs
//
// The context guard first (kind-kc-c24 only). Labels kc-c24-worker kapra.io/pool=general and
// kc-c24-worker2 kapra.io/pool=checkout, taints kc-c24-worker2 dedicated=checkout:NoSchedule,
// applies metrics-server-v0.9.1.yaml and waits up to 180 s, and writes .lab-start.json
// (listed in .gitignore).

import fs from "node:fs";
import path from "node:path";
import { guard, kubectl, kubectlJson } from "../../toolkit/kube.js";
import { MODULE, here } from "./run.mjs";

guard(MODULE);
const nodes = kubectlJson(["get", "nodes"]).items.map((n) => n.metadata.name);
if (nodes.length !== 3) {
  console.log("this lab needs three nodes: node toolkit/cluster.mjs create kc-c24 --nodes 3");
  process.exit(1);
}
console.log(`nodes: ${nodes.join(", ")}`);
kubectl(["label", "node", "kc-c24-worker", "kapra.io/pool=general", "--overwrite"]);
console.log("labelled kc-c24-worker kapra.io/pool=general");
kubectl(["label", "node", "kc-c24-worker2", "kapra.io/pool=checkout", "--overwrite"]);
console.log("labelled kc-c24-worker2 kapra.io/pool=checkout");
kubectl(["taint", "node", "kc-c24-worker2", "dedicated=checkout:NoSchedule", "--overwrite"]);
console.log("tainted kc-c24-worker2 dedicated=checkout:NoSchedule");
kubectl(["apply", "-f", path.join(here, "metrics-server-v0.9.1.yaml")]);
console.log("applied metrics-server-v0.9.1.yaml; waiting up to 180 s for it to be Available");
kubectl(["wait", "--for=condition=Available", "deployment/metrics-server", "-n", "kube-system", "--timeout=180s"]);
console.log("metrics-server is Available");
const file = path.join(here, ".lab-start.json");
if (!fs.existsSync(file)) fs.writeFileSync(file, `${JSON.stringify({ started_at: new Date().toISOString() })}\n`);
console.log(`start time: ${JSON.parse(fs.readFileSync(file, "utf8")).started_at} (in .lab-start.json)`);
