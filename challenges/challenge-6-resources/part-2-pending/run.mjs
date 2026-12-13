// run.mjs: challenge 6 part 2, two Pods that wait, on the three-node kc-c6.
//
//   node challenges/challenge-6-resources/part-2-pending/run.mjs [--record]
//
// 1. Checks there are 3 nodes; reads every node's allocatable memory and the control-plane taints.
// 2. Applies two controls with the starter settings: Pod report-job-control (256Gi) and
//    Deployment spread-control (3 replicas, maxSkew 1, no nodeTaintsPolicy); waits 30 s.
// 3. Reads the controls (phase, FailedScheduling message, Pending count) and yours
//    (report-job and Deployment daftar-api), deletes the controls, writes the c6.p2 facts.
//    With --record, writes results.md. Memory facts named _mb are in MiB.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, sleep, parseMemBytes } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

guard(6, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes("--record");
const lines = [];
const say = (s = "") => {
  console.log(s);
  lines.push(s);
};
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};
const mib = (q) => (q ? Math.round(parseMemBytes(q) / 1024 ** 2) : null);

const resources = (memory) => ({ requests: { cpu: "100m", memory }, limits: { cpu: "500m", memory } });
const container = (name, memory) => ({ name, image: "daftar-api:1.0.0", imagePullPolicy: "IfNotPresent", ports: [{ containerPort: 8080 }], resources: resources(memory) });

// The starter big-request.yaml, renamed.
const BIG_CONTROL = {
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "report-job-control", labels: { app: "report-job-control", "kc.challenge": "6" } },
  spec: { containers: [container("report-job", "256Gi")] },
};

// The starter spread.yaml, renamed, with the selector and the spread selector on its own label.
const SPREAD_CONTROL = {
  apiVersion: "apps/v1",
  kind: "Deployment",
  metadata: { name: "spread-control", labels: { app: "spread-control", "kc.challenge": "6" } },
  spec: {
    replicas: 3,
    selector: { matchLabels: { app: "spread-control" } },
    template: {
      metadata: { labels: { app: "spread-control", "kc.challenge": "6" } },
      spec: {
        topologySpreadConstraints: [{ maxSkew: 1, topologyKey: "kubernetes.io/hostname", whenUnsatisfiable: "DoNotSchedule", labelSelector: { matchLabels: { app: "spread-control" } } }],
        containers: [container("daftar-api", "128Mi")],
      },
    },
  },
};

function pods(app) {
  return kubectlJson(["get", "pods", "-l", `app=${app}`]).items.filter((p) => !p.metadata.deletionTimestamp);
}
const pendingCount = (app) => pods(app).filter((p) => p.status?.phase === "Pending").length;

function latestSchedulingEvent(podName) {
  const list = kubectlJson(["get", "events", "--field-selector", `involvedObject.name=${podName},reason=FailedScheduling`]);
  const when = (e) => Date.parse(e.lastTimestamp ?? e.eventTime ?? e.metadata?.creationTimestamp ?? 0) || 0;
  const items = [...list.items].sort((a, b) => when(a) - when(b));
  return items.length ? items[items.length - 1].message ?? "" : "";
}

say("context kind-kc-c6: ok");

// 1. The nodes.
const nodes = kubectlJson(["get", "nodes"]).items;
if (nodes.length !== 3) {
  stop(`this part needs three nodes and kc-c6 has ${nodes.length}: run node toolkit/cluster.mjs delete kc-c6, then node toolkit/cluster.mjs create kc-c6 --nodes 3, then kind load docker-image daftar-api:1.0.0 --name kc-c6`);
}
let maxAlloc = 0;
for (const n of nodes) {
  const m = mib(n.status?.allocatable?.memory);
  maxAlloc = Math.max(maxAlloc, m ?? 0);
  say(`node ${n.metadata.name}: allocatable memory ${m} MiB`);
}
const cp = nodes.find((n) => n.metadata.name.endsWith("-control-plane") || "node-role.kubernetes.io/control-plane" in (n.metadata.labels ?? {}));
const taint = (cp?.spec?.taints ?? []).map((t) => `${t.key}:${t.effect}`).join(",");
say(`control-plane taint: ${taint || "none"}`);

// 2. The controls.
say("");
say("controls: report-job-control (256Gi) and spread-control (no nodeTaintsPolicy), waiting 30 s");
kubectl(["delete", "pod", "report-job-control", "--ignore-not-found", "--wait=true"]);
kubectl(["apply", "-f", "-"], { input: JSON.stringify({ apiVersion: "v1", kind: "List", items: [BIG_CONTROL, SPREAD_CONTROL] }) });
await sleep(30000);

const bigControl = kubectlJson(["get", "pod", "report-job-control"]);
const controlBigStatus = bigControl.status?.phase ?? "Unknown";
const controlBigEvent = latestSchedulingEvent("report-job-control");
say(`report-job-control: ${controlBigStatus}`);
if (controlBigEvent) say(`  FailedScheduling: ${controlBigEvent}`);
const controlSpreadPending = pendingCount("spread-control");
say(`spread-control: ${pods("spread-control").length} Pods, ${controlSpreadPending} Pending`);

// 3. Yours.
say("");
const mine = kubectlRun(["get", "pod", "report-job", "-o", "json"]);
if (mine.code !== 0) {
  kubectl(["delete", "pod", "report-job-control", "--ignore-not-found", "--wait=false"]);
  kubectl(["delete", "deployment", "spread-control", "--ignore-not-found", "--wait=false"]);
  stop("Pod report-job not found: apply your fixed big-request.yaml first: kubectl apply -f challenges/challenge-6-resources/part-2-pending/big-request.yaml");
}
const report = JSON.parse(mine.stdout);
const reportReq = mib((report.spec.containers[0]?.resources?.requests ?? {}).memory);
const reportStatus = report.status?.phase ?? "Unknown";
const reportNode = report.spec?.nodeName ?? "";
say(`report-job: ${reportStatus} on ${reportNode || "<none>"}, memory request ${reportReq} MiB`);
const yoursPods = pods("daftar-api");
const yoursSpreadPending = yoursPods.filter((p) => p.status?.phase === "Pending").length;
say(`daftar-api: ${yoursPods.length} Pods, ${yoursSpreadPending} Pending`);
for (const p of yoursPods) say(`  ${p.metadata.name}   ${p.status?.phase}   ${p.spec?.nodeName ?? "<none>"}`);

kubectl(["delete", "pod", "report-job-control", "--ignore-not-found", "--wait=false"]);
kubectl(["delete", "deployment", "spread-control", "--ignore-not-found", "--wait=false"]);

writeFacts({
  "c6.p2.node_count": nodes.length,
  "c6.p2.control_plane_taint": taint,
  "c6.p2.max_alloc_memory_mb": maxAlloc,
  "c6.p2.control_big_status": controlBigStatus,
  "c6.p2.control_big_event": controlBigEvent,
  "c6.p2.yours_report_request_mb": reportReq,
  "c6.p2.yours_report_status": reportStatus,
  "c6.p2.yours_report_node": reportNode,
  "c6.p2.control_spread_pending_count": controlSpreadPending,
  "c6.p2.yours_spread_pending_count": yoursSpreadPending,
});
say("");
say("facts written: c6.p2 (node toolkit/facts.js c6.p2)");

if (record) {
  const body = [
    "# Results: challenge 6 part 2",
    "",
    `Recorded by run.mjs on ${new Date().toISOString()}.`,
    "",
    "```",
    "$ node challenges/challenge-6-resources/part-2-pending/run.mjs --record",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), body);
  console.log("results.md written");
}
