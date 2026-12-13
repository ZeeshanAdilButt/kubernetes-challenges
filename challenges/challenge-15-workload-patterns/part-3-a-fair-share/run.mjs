// run.mjs: challenge 15 part 3. A fair share, and priority for checkout.
// Run: node challenges/challenge-15-workload-patterns/part-3-a-fair-share/run.mjs [--record]
//
// Four experiments, one printed line each:
//   1. a control namespace with the quota and no LimitRange refuses the starter report-worker;
//   2. your team-reports runs 2 workers, and 4 of 6 when scaled (the quota's Pod count);
//   3. a server-side dry run of a kapra-critical Pod in team-reports, which no-critical should refuse;
//   4. preemption: a filler Pod fills each worker, a checkout with no class stays Pending,
//      your checkout (kapra-critical) preempts one filler and runs.
// Writes the c15.p3 facts, and results.md with --record. Cleans up what it made in a finally block.

import { guard, kubectl, kubectlJson, kubectlRun, waitFor, sleep, parseCpuMillis, requestedCpuMillis } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

guard(15);

const here = path.dirname(fileURLToPath(import.meta.url));
const rel = "challenges/challenge-15-workload-patterns/part-3-a-fair-share";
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

const NS = "team-reports";
const CONTROL_NS = "team-reports-control";
const FILLER_NS = "c15-filler";
const exists = (args) => kubectlRun(["get", ...args]).code === 0;
const applyObjects = (items) => kubectl(["apply", "-f", "-"], { input: JSON.stringify({ apiVersion: "v1", kind: "List", items }) });

/** The time an event last happened, in ms. */
const eventTime = (e) => Date.parse(e.series?.lastObservedTime ?? e.lastTimestamp ?? e.eventTime ?? e.firstTimestamp ?? e.metadata?.creationTimestamp ?? 0) || 0;
/** The events of a namespace that match a field selector, newest first. */
const events = (ns, selector) => kubectlJson(["get", "events", "-n", ns, "--field-selector", selector]).items.sort((a, b) => eventTime(b) - eventTime(a));
/** The quota part of a refusal: from "failed quota" or "exceeded quota" on. */
const refusalPart = (msg) => {
  if (!msg) return null;
  const i = msg.search(/(failed|exceeded) quota/);
  return i >= 0 ? msg.slice(i) : msg;
};
const livePods = (ns, selector) => kubectlJson(["get", "pods", "-n", ns, "-l", selector]).items.filter((p) => !p.metadata.deletionTimestamp);
const runningCount = (ns, selector) => livePods(ns, selector).filter((p) => p.status?.phase === "Running").length;
const isReady = (p) => (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const scaleWorker = (n) => kubectl(["scale", "deployment", "report-worker", "-n", NS, `--replicas=${n}`]);

// ---------------------------------------------------------------------------
// Before anything: the taint is gone and your objects exist.

const nodes = kubectlJson(["get", "nodes"]).items;
const worker2 = nodes.find((n) => n.metadata.name === "kc-c15-worker2");
if ((worker2?.spec?.taints ?? []).some((t) => t.key === "dedicated")) {
  stop("kc-c15-worker2 still has the dedicated taint from part 1. Remove it first:", "  kubectl taint nodes kc-c15-worker2 dedicated-");
}
const missing = [];
if (!exists(["namespace", NS])) missing.push(`namespace ${NS}`);
if (!exists(["limitrange", "reports-defaults", "-n", NS])) missing.push(`LimitRange reports-defaults in ${NS}`);
if (!exists(["deployment", "report-worker", "-n", NS])) missing.push(`Deployment report-worker in ${NS}`);
for (const pc of ["kapra-critical", "batch-low"]) if (!exists(["priorityclass", pc])) missing.push(`PriorityClass ${pc}`);
if (missing.length) {
  stop(
    `not in the cluster yet: ${missing.join(", ")}. Apply your files first, classes first:`,
    `  kubectl apply -f ${rel}/priority.yaml`,
    `  kubectl apply -f ${rel}/namespace.yaml`,
    `  kubectl apply -f ${rel}/limitrange.yaml`,
    `  kubectl apply -f ${rel}/report-worker.yaml`,
  );
}

// ---------------------------------------------------------------------------
// 1. The control namespace: the quota, no LimitRange, the starter report-worker.

const starterQuota = {
  apiVersion: "v1",
  kind: "ResourceQuota",
  metadata: { name: "reports-quota", namespace: CONTROL_NS },
  spec: { hard: { "requests.cpu": "500m", "requests.memory": "512Mi", "limits.cpu": "1", "limits.memory": "1Gi", pods: "4" } },
};
const starterWorker = structuredClone(readYaml(path.join(here, "report-worker.yaml")));
starterWorker.metadata.namespace = CONTROL_NS;
delete starterWorker.spec.template.spec.priorityClassName;
for (const c of starterWorker.spec.template.spec.containers) delete c.resources;

kubectlRun(["delete", "namespace", CONTROL_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
let controlPods;
let controlRefusal;
try {
  applyObjects([{ apiVersion: "v1", kind: "Namespace", metadata: { name: CONTROL_NS } }, starterQuota, starterWorker]);
  await sleep(15000);
  controlPods = kubectlJson(["get", "pods", "-n", CONTROL_NS]).items.length;
  controlRefusal = refusalPart(events(CONTROL_NS, "reason=FailedCreate,involvedObject.kind=ReplicaSet")[0]?.message);
} finally {
  kubectlRun(["delete", "namespace", CONTROL_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
}
out(`control namespace: ${controlPods} Pods created, refusal: ${controlRefusal ?? "none"}`);
writeFacts({ "c15.p3.control_pods_created": controlPods, "c15.p3.control_refusal": controlRefusal });

// ---------------------------------------------------------------------------
// 2. Your team-reports: 2 running, then scaled to 6.

const SEL = "app=report-worker";
if (kubectlJson(["get", "deployment", "report-worker", "-n", NS]).spec.replicas !== 2) scaleWorker(2);
await waitFor(() => runningCount(NS, SEL) === 2, 90000).catch(() => null);
const yoursRunning = runningCount(NS, SEL);
const quotaUsed = await waitFor(() => {
  const q = kubectlJson(["get", "resourcequota", "reports-quota", "-n", NS]);
  return Number(q.status?.used?.pods) === livePods(NS, SEL).length ? q.status.used : null;
}, 30000).catch(() => kubectlJson(["get", "resourcequota", "reports-quota", "-n", NS]).status?.used ?? {});
const usedCpuM = parseCpuMillis(quotaUsed["requests.cpu"]);
out(`${NS}: ${yoursRunning} Pods running, quota requests.cpu used ${usedCpuM}m`);

const scaledAt = Date.now();
let scaledRunning;
let scaledRefusal;
try {
  scaleWorker(6);
  await sleep(20000);
  scaledRunning = runningCount(NS, SEL);
  // The newest refusal since the scale (a node clock a little behind the laptop falls back to the newest one).
  const all = events(NS, "reason=FailedCreate,involvedObject.kind=ReplicaSet");
  const recent = all.filter((e) => eventTime(e) >= scaledAt - 2000);
  scaledRefusal = refusalPart((recent[0] ?? all[0])?.message);
} finally {
  scaleWorker(2);
}
await waitFor(() => livePods(NS, SEL).length === 2 && runningCount(NS, SEL) === 2, 120000).catch(() => null);
out(`scaled to 6: ${scaledRunning} Pods running, refusal: ${scaledRefusal ?? "none"}`);
writeFacts({
  "c15.p3.yours_pods_running": yoursRunning,
  "c15.p3.yours_quota_used_cpu_m": usedCpuM,
  "c15.p3.scaled_pods_running": scaledRunning,
  "c15.p3.scaled_refusal": scaledRefusal,
});

// ---------------------------------------------------------------------------
// 3. A kapra-critical Pod in team-reports, as a server-side dry run.

const probe = {
  apiVersion: "v1",
  spec: {
    priorityClassName: "kapra-critical",
    containers: [{ name: "critical-probe", image: "daftar-api:1.0.0", resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "50m", memory: "32Mi" } } }],
  },
};
const dry = kubectlRun(["run", "critical-probe", "-n", NS, "--image=daftar-api:1.0.0", "--restart=Never", `--overrides=${JSON.stringify(probe)}`, "--dry-run=server"]);
const refused = dry.code !== 0;
const byNoCritical = refused && /no-critical/.test(dry.stderr);
if (byNoCritical) out(`kapra-critical in ${NS}: refused by quota no-critical`);
else if (refused) out(`kapra-critical in ${NS}: refused, but not by no-critical: ${dry.stderr.trim().split("\n")[0]}`);
else out(`kapra-critical in ${NS}: allowed (server dry run), no quota stops it`);
writeFacts({ "c15.p3.critical_in_reports_refused": byNoCritical });

// ---------------------------------------------------------------------------
// 4. Preemption.

const checkoutFile = path.join(here, "checkout.yaml");
const yoursCheckout = readYaml(checkoutFile);
const control = structuredClone(yoursCheckout);
control.metadata.name = "checkout-control";
control.spec.selector = { matchLabels: { app: "checkout-control" } };
control.spec.template.metadata = { ...(control.spec.template.metadata ?? {}), labels: { app: "checkout-control" } };
delete control.spec.template.spec.priorityClassName;

const cleanupCheckout = () => {
  kubectlRun(["delete", "deployment", "checkout", "checkout-control", "-n", "default", "--ignore-not-found", "--wait=true", "--timeout=60s"]);
};
cleanupCheckout();
kubectlRun(["delete", "namespace", FILLER_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);

try {
  scaleWorker(0);
  await waitFor(() => kubectlJson(["get", "pods", "-n", NS, "-l", SEL]).items.length === 0, 90000, { message: "report-worker Pods still there after 90 s" });

  const workers = nodes.filter((n) => !("node-role.kubernetes.io/control-plane" in (n.metadata.labels ?? {}))).map((n) => n.metadata.name).sort();
  const sizing = workers.map((name) => {
    const node = nodes.find((n) => n.metadata.name === name);
    const allocatable = parseCpuMillis(node.status.allocatable.cpu);
    const requested = requestedCpuMillis(name);
    const filler = Math.max(10, allocatable - requested - 100);
    return { name, allocatable, requested, filler };
  });
  const fillerPod = (s) => ({
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name: `filler-${s.name}`, namespace: FILLER_NS, labels: { app: "c15-filler" } },
    spec: {
      nodeSelector: { "kubernetes.io/hostname": s.name },
      terminationGracePeriodSeconds: 30,
      containers: [{
        name: "filler",
        image: "daftar-api:1.0.0",
        imagePullPolicy: "IfNotPresent",
        // sh as PID 1 ignores SIGTERM, so a preempted filler uses its whole grace period.
        command: ["sh", "-c", "sleep 3600"],
        resources: { requests: { cpu: `${s.filler}m`, memory: "32Mi" }, limits: { cpu: `${s.filler}m`, memory: "32Mi" } },
      }],
    },
  });
  applyObjects([{ apiVersion: "v1", kind: "Namespace", metadata: { name: FILLER_NS } }, ...sizing.map(fillerPod)]);
  await waitFor(() => runningCount(FILLER_NS, "app=c15-filler") === sizing.length, 120000, { message: "the filler Pods are not Running after 120 s" });
  for (const s of sizing) s.free = s.allocatable - requestedCpuMillis(s.name);
  const tight = sizing.every((s) => s.free < 300);
  out(`fillers on ${workers.join(" and ")}, ${tight ? "less than 300m free on each" : "but a worker still has 300m free, so checkout fits without preemption"}`);
  for (const s of sizing) out(`  ${s.name}: allocatable ${s.allocatable}m, requested before ${s.requested}m, filler ${s.filler}m, free now ${s.free}m`);

  // The control: your checkout with no class, for 30 s.
  applyObjects([control]);
  await sleep(30000);
  const cPod = livePods("default", "app=checkout-control")[0];
  const controlStatus = cPod?.status?.phase ?? "no Pod";
  const sched = cPod ? events("default", `involvedObject.name=${cPod.metadata.name},reason=FailedScheduling`) : [];
  const noVictims = sched.some((e) => (e.message ?? "").includes("No preemption victims found"));
  kubectlRun(["delete", "deployment", "checkout-control", "-n", "default", "--ignore-not-found", "--wait=true", "--timeout=60s"]);
  await waitFor(() => kubectlJson(["get", "pods", "-n", "default", "-l", "app=checkout-control"]).items.length === 0, 60000).catch(() => null);
  out(`control checkout (no class): ${controlStatus}${noVictims ? ", no preemption victims" : sched[0] ? `, scheduler: ${sched[0].message}` : ""}`);
  writeFacts({ "c15.p3.control_checkout_status": controlStatus });

  // Yours: from apply until Running and Ready.
  const started = Date.now();
  kubectl(["apply", "-f", checkoutFile]);
  const pod = await waitFor(() => livePods("default", "app=checkout").find((p) => p.status?.phase === "Running" && isReady(p)), 180000, { intervalMs: 500 }).catch(() => null);
  const seconds = pod ? Math.round((Date.now() - started) / 100) / 10 : null;
  const last = pod ?? livePods("default", "app=checkout")[0];
  const status = last?.status?.phase ?? "no Pod";
  const priority = last?.spec?.priority ?? null;
  const className = last?.spec?.priorityClassName ?? "no class";
  const victimNames = [...new Set(events(FILLER_NS, "reason=Preempted").map((e) => e.involvedObject?.name).filter((n) => n?.startsWith("filler-")))].sort();
  out(`your checkout (${className}, ${priority}): ${status}${seconds !== null ? ` after ${seconds} s` : " after 180 s"}, victims ${victimNames.length}`);
  for (const v of victimNames) out(`  victim: ${v}, grace period 30 s (terminationGracePeriodSeconds)`);
  writeFacts({
    "c15.p3.yours_checkout_status": status,
    "c15.p3.yours_checkout_priority": priority,
    "c15.p3.victims": victimNames.length,
    "c15.p3.preempt_to_running_s": seconds,
  });
} finally {
  kubectlRun(["delete", "namespace", FILLER_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
  cleanupCheckout();
  kubectlRun(["scale", "deployment", "report-worker", "-n", NS, "--replicas=2"]);
  console.log(`cleaned up: namespace ${FILLER_NS} and the checkout Deployment deleted, report-worker back to 2`);
}
console.log("facts written: node toolkit/facts.js c15.p3");

if (record) {
  const text = [
    "# Challenge 15 part 3: results",
    "",
    `Recorded ${new Date().toISOString()} with \`node ${rel}/run.mjs --record\` against kind-kc-c15.`,
    "",
    "```text",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log("results.md written");
}
