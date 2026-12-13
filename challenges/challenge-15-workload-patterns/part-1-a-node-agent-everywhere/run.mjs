// run.mjs: challenge 15 part 1. A node agent on every node, rolled out one node at a time.
// Run: node challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere/run.mjs [--record]
//
// Measures the control copy of the starter (node-agent-control) next to your node-agent:
// DESIRED, READY, the node of each Pod, then a rollout of your agent, counting the agent
// Pods on each node every second. Writes the c15.p1 facts, and results.md with --record.

import { guard, kubectl, kubectlJson, kubectlRun, kubectlRunAsync, waitFor, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

guard(15);

const here = path.dirname(fileURLToPath(import.meta.url));
const rel = "challenges/challenge-15-workload-patterns/part-1-a-node-agent-everywhere";
const record = process.argv.includes("--record");
const lines = ["context guard: ok (kind-kc-c15)"];
const out = (line) => {
  console.log(line);
  lines.push(line);
};
const stop = (...msg) => {
  for (const m of msg) console.error(m);
  process.exit(1);
};

// 1. Three nodes, two of them tainted.
const nodes = kubectlJson(["get", "nodes"]).items;
if (nodes.length !== 3) {
  stop(
    `kubectl get nodes lists ${nodes.length} node(s); challenge 15 needs three. Make the cluster again:`,
    "  node toolkit/cluster.mjs delete kc-c15",
    "  node toolkit/cluster.mjs create kc-c15 --nodes 3",
  );
}
const hard = (t) => t.effect === "NoSchedule" || t.effect === "NoExecute";
const tainted = nodes.filter((n) => (n.spec?.taints ?? []).some(hard)).map((n) => n.metadata.name);
const worker2 = nodes.find((n) => n.metadata.name === "kc-c15-worker2");
const reserved = (worker2?.spec?.taints ?? []).some((t) => t.key === "dedicated" && t.value === "checkout" && t.effect === "NoSchedule");
if (!reserved) {
  stop("kc-c15-worker2 has no taint dedicated=checkout:NoSchedule. Reserve it first:", "  kubectl taint nodes kc-c15-worker2 dedicated=checkout:NoSchedule");
}
out(`nodes: ${nodes.length}, tainted NoSchedule or NoExecute: ${tainted.length} (${tainted.join(", ")})`);

const mine = kubectlRun(["get", "daemonset", "node-agent", "-o", "json"]);
if (mine.code !== 0) {
  stop("your DaemonSet node-agent is not in the cluster. Apply it first:", `  kubectl apply -f ${rel}/node-agent.yaml`);
}

// 2. The control: the starter, applied, counted and deleted.
kubectl(["apply", "-f", path.join(here, "control.yaml")]);
let controlDesired;
try {
  const ds = await waitFor(() => {
    const d = kubectlJson(["get", "daemonset", "node-agent-control"]);
    return (d.status?.observedGeneration ?? 0) >= d.metadata.generation ? d : null;
  }, 30000, { message: "node-agent-control has no status after 30 s" });
  controlDesired = ds.status.desiredNumberScheduled ?? 0;
} finally {
  kubectlRun(["delete", "-f", path.join(here, "control.yaml"), "--ignore-not-found", "--wait=true", "--timeout=60s"]);
}
out(`control node-agent-control (no tolerations): DESIRED ${controlDesired}`);

// 3. Yours: DESIRED, READY and the node of each Pod (waits up to 120 s for READY to catch up).
const readDs = () => kubectlJson(["get", "daemonset", "node-agent"]);
let ds = readDs();
try {
  ds = await waitFor(() => {
    const d = readDs();
    const s = d.status ?? {};
    return (s.observedGeneration ?? 0) >= d.metadata.generation && s.numberReady === s.desiredNumberScheduled ? d : null;
  }, 120000);
} catch {
  ds = readDs();
}
const yoursDesired = ds.status?.desiredNumberScheduled ?? 0;
const yoursReady = ds.status?.numberReady ?? 0;
const agentPods = () => kubectlJson(["get", "pods", "-l", "app=node-agent"]).items;
const yoursNodes = [...new Set(agentPods().filter((p) => !p.metadata.deletionTimestamp).map((p) => p.spec.nodeName).filter(Boolean))].sort();
out(`your node-agent: DESIRED ${yoursDesired}, READY ${yoursReady}, on ${yoursNodes.join(", ") || "no node"}`);

// 4. The prediction.
let predicted = null;
try {
  const p = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
  predicted = typeof p.agent_pods === "number" ? p.agent_pods : null;
} catch {
  predicted = null;
}
out(`your prediction: ${predicted === null ? "none (agent_pods is not a number)" : `${predicted} agent Pods`}`);
const gitLog = spawnSync("git", ["log", "-1", "--format=%h", "--", "prediction.json"], { cwd: here, encoding: "utf8" });
if (gitLog.status === 0 && !gitLog.stdout.trim()) {
  console.log("  note: prediction.json is not committed yet; the test checks that it was committed before node-agent.yaml changed");
}

// 5. A rollout of your agent: count the agent Pods per node every second until it ends.
const version = `run-${Math.floor(Date.now() / 1000)}`;
const started = Date.now();
kubectl(["set", "env", "daemonset/node-agent", `AGENT_VERSION=${version}`]);
let done = false;
const status = kubectlRunAsync(["rollout", "status", "daemonset/node-agent", "--timeout=180s"]).then((r) => {
  done = true;
  return r;
});
let maxPerNode = 0;
while (!done) {
  const r = await kubectlRunAsync(["get", "pods", "-l", "app=node-agent", "-o", "json"]);
  if (r.code === 0) {
    const perNode = {};
    for (const p of JSON.parse(r.stdout).items) {
      if (p.metadata.deletionTimestamp || !p.spec.nodeName) continue;
      perNode[p.spec.nodeName] = (perNode[p.spec.nodeName] ?? 0) + 1;
    }
    maxPerNode = Math.max(maxPerNode, ...Object.values(perNode), 0);
  }
  if (!done) await sleep(1000);
}
const rollout = await status;
const rolloutS = Math.round((Date.now() - started) / 100) / 10;
if (rollout.code !== 0) {
  out(`rollout AGENT_VERSION=${version}: not finished after ${rolloutS} s (${(rollout.stderr || rollout.stdout).trim()})`);
} else {
  out(`rollout AGENT_VERSION=${version}: done in ${rolloutS} s, at most ${maxPerNode} agent Pod(s) per node`);
}

writeFacts({
  "c15.p1.node_count": nodes.length,
  "c15.p1.tainted_node_count": tainted.length,
  "c15.p1.predicted_agent_pods": predicted,
  "c15.p1.control_desired": controlDesired,
  "c15.p1.yours_desired": yoursDesired,
  "c15.p1.yours_ready": yoursReady,
  "c15.p1.yours_nodes": yoursNodes,
  "c15.p1.rollout_s": rollout.code === 0 ? rolloutS : null,
  "c15.p1.max_agent_pods_per_node": maxPerNode,
});
console.log(`facts written: node toolkit/facts.js c15.p1`);

if (record) {
  const text = [
    "# Challenge 15 part 1: results",
    "",
    `Recorded ${new Date().toISOString()} with \`node ${rel}/run.mjs --record\` against kind-kc-c15.`,
    "",
    "```text",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log(`results.md written`);
}
