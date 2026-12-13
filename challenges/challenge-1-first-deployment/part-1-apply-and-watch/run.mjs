// Challenge 1, part 1: where did the three Pods land?
//
//   node challenges/challenge-1-first-deployment/part-1-apply-and-watch/run.mjs
//
// Guard, wait for the rollout, read the Deployment and its Pods, write the c1.p1 facts.

import { guard, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

guard(1);

const rollout = kubectlRun(["rollout", "status", "deployment/daftar-api", "--timeout=120s"]);
if (rollout.code !== 0) {
  console.error(`the Deployment did not finish its rollout within 120 s:\n  ${(rollout.stderr || rollout.stdout).trim()}`);
  console.error("check kubectl get pods and kubectl describe pods -l app=daftar-api: is the image daftar-api:1.0.0 loaded into kc-c1?");
  process.exit(1);
}

const deploy = kubectlJson(["get", "deployment", "daftar-api"]);
const pods = kubectlJson(["get", "pods", "-l", "app=daftar-api"]).items.filter((p) => !p.metadata.deletionTimestamp);

const nodes = new Set(pods.map((p) => p.spec.nodeName).filter(Boolean));
const facts = {
  "c1.p1.ready_replicas": deploy.status?.readyReplicas ?? 0,
  "c1.p1.nodes_used": nodes.size,
  "c1.p1.pods_on_control_plane": pods.filter((p) => p.spec.nodeName === "kc-c1-control-plane").length,
  "c1.p1.image": deploy.spec.template.spec.containers[0]?.image ?? null,
};

const width = Math.max(3, ...pods.map((p) => p.metadata.name.length));
console.log(`${"POD".padEnd(width)}   NODE`);
for (const p of [...pods].sort((a, b) => a.metadata.name.localeCompare(b.metadata.name))) {
  console.log(`${p.metadata.name.padEnd(width)}   ${p.spec.nodeName ?? "(not scheduled)"}`);
}

writeFacts(facts);
for (const [k, v] of Object.entries(facts)) console.log(`${k} = ${v}`);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json`);
