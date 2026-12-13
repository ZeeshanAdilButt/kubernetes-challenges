// Lab 23.3: label and taint the workers, apply the ten cases and start the clock.
//
//   node challenges/lab-23-3-ten-broken-workloads/start.mjs             the clock starts once
//   node challenges/lab-23-3-ten-broken-workloads/start.mjs --restart   starts the clock again
//
// The context guard first (kind-kc-c23 only). Needs the three-node cluster.

import path from "node:path";
import { guard, kubectl, kubectlJson, kubectlRun, waitFor } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { LAB, MODULE, here } from "./run.mjs";

guard(MODULE, { quiet: true });
console.log("context kind-kc-c23: ok");

const nodes = kubectlJson(["get", "nodes"]).items;
if (nodes.length !== 3) {
  console.log("this lab needs three nodes: node toolkit/cluster.mjs create kc-c23 --nodes 3");
  process.exit(1);
}

kubectl(["label", "node", "kc-c23-worker", "disk=ssd", "--overwrite"]);
kubectl(["label", "node", "kc-c23-worker2", "pool=payments", "--overwrite"]);
kubectl(["taint", "node", "kc-c23-worker2", "dedicated=payments:NoSchedule", "--overwrite"]);
console.log("kc-c23-worker: disk=ssd; kc-c23-worker2: pool=payments, taint dedicated=payments:NoSchedule");

const order = ["01-label-printer.yaml", "02-payments.yaml", "03-invoice-1.0.yaml", "04-daftar-api.yaml", "05-stock-report.yaml", "06-daftar-api.yaml", "07-stock-worker.yaml", "08-daftar-api.yaml", "10-checkout.yaml", "09-policy.yaml"];
for (const f of order) {
  kubectl(["apply", "-f", path.join(here, "cases", f)]);
  console.log(`applied cases/${f}`);
}

try {
  await waitFor(() => kubectlRun(["run", "l23-vap-test", "--image=daftar-api", "-n", "case-09", "--dry-run=server"]).code !== 0, 60000, { intervalMs: 3000, showError: false });
} catch {
  console.log("the image policy is not active: wait half a minute and run start.mjs again");
  process.exit(1);
}
kubectl(["apply", "-f", path.join(here, "cases", "09-catalog.yaml")]);
console.log("applied cases/09-catalog.yaml");

const key = `l${LAB}.started_at`;
const existing = readFacts()[key];
let started = existing;
if (!existing || process.argv.includes("--restart")) {
  started = new Date().toISOString();
  writeFacts({ [key]: started, [`l${LAB}.minutes`]: undefined, [`l${LAB}.finished_at`]: undefined });
}
console.log(`clock started: ${started}. Target: all ten in 60 minutes.`);
