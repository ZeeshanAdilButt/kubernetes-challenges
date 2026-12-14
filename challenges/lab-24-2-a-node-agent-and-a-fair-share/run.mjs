// Lab 24.2: a node agent and a fair share. Checks your work and runs two experiments.
//
//   node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs
//
// The context guard first (kind-kc-c24 only). Then: the nodes and taints; the agent's desired,
// ready, nodes and priority; the reports' Pods, priority and quota use; a scale to 6 and the
// refusal; the priority fence (server dry runs); a preemption experiment on kc-c24-worker
// (a filler Pod in l24-filler, then a bigger agent request); kubectl top of the agents; your
// minutes since setup.mjs. Writes the l24.2 facts and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, parseCpuMillis, requestedCpuMillis, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";

export const LAB = "24.2";
export const MODULE = 24;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;
const WORKER = "kc-c24-worker";

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");

/** Minutes, one decimal, since the time in .lab-start.json; null without it. */
export function minutesSinceStart(dir = here, now = Date.now()) {
  try {
    const t = Date.parse(JSON.parse(fs.readFileSync(path.join(dir, ".lab-start.json"), "utf8")).started_at);
    return Number.isNaN(t) ? null : Math.round(((now - t) / 60000) * 10) / 10;
  } catch {
    return null;
  }
}

/** The largest CPU value (m) in `kubectl top pods --no-headers` output. */
export function maxTopCpu(text) {
  const vals = text.trim().split("\n").filter(Boolean).map((l) => parseCpuMillis(l.trim().split(/\s+/)[1]));
  return vals.length ? Math.max(...vals) : null;
}

const runningReports = () => kubectlJson(["get", "pods", "-n", "team-reports", "-l", "app=report-worker"]).items.filter((p) => p.status?.phase === "Running" && !p.metadata.deletionTimestamp);

function scaleReports(n) {
  kubectl(["scale", "deployment/report-worker", "-n", "team-reports", `--replicas=${n}`]);
}

export async function main() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE);
  const facts = {};

  const nodes = kubectlJson(["get", "nodes"]).items;
  facts[`${P}.node_count`] = nodes.length;
  facts[`${P}.tainted_nodes`] = nodes.filter((n) => (n.spec?.taints ?? []).some((t) => t.effect === "NoSchedule" || t.effect === "NoExecute")).length;
  const w2 = nodes.find((n) => n.metadata.name === "kc-c24-worker2");
  if (!(w2?.spec?.taints ?? []).some((t) => t.key === "dedicated")) {
    say("kc-c24-worker2 has no dedicated taint: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/setup.mjs");
    process.exitCode = 1;
    return;
  }

  // The agent.
  const ds = kubectlJson(["get", "daemonset", "kapra-agent", "-n", "kapra-system"]);
  const agents = kubectlJson(["get", "pods", "-n", "kapra-system", "-l", "app=kapra-agent"]).items.filter((p) => !p.metadata.deletionTimestamp);
  facts[`${P}.agent_desired`] = ds.status?.desiredNumberScheduled ?? 0;
  facts[`${P}.agent_ready`] = ds.status?.numberReady ?? 0;
  facts[`${P}.agent_nodes`] = agents.map((p) => p.spec.nodeName).filter(Boolean).sort();
  facts[`${P}.agent_priority`] = agents.length ? Math.min(...agents.map((p) => p.spec.priority ?? 0)) : null;
  say(`agent:       desired ${facts[`${P}.agent_desired`]}, ready ${facts[`${P}.agent_ready`]}, priority ${facts[`${P}.agent_priority`]}`);

  // The reports.
  const reports = runningReports();
  facts[`${P}.reports_running`] = reports.length;
  facts[`${P}.reports_priority`] = reports.length ? Math.min(...reports.map((p) => p.spec.priority ?? 0)) : null;
  facts[`${P}.quota_used_cpu_m`] = parseCpuMillis(kubectlJson(["get", "resourcequota", "reports-quota", "-n", "team-reports"]).status?.used?.["requests.cpu"]);
  say(`reports:     ${reports.length} running at priority ${facts[`${P}.reports_priority`]}, quota requests.cpu used ${facts[`${P}.quota_used_cpu_m`]}m`);

  // Scale to 6 and read the refusal.
  scaleReports(6);
  await sleep(20000);
  facts[`${P}.scaled_running`] = runningReports().length;
  const rs = kubectlJson(["get", "replicasets", "-n", "team-reports", "-l", "app=report-worker"]).items.sort((a, b) => String(b.metadata.creationTimestamp).localeCompare(String(a.metadata.creationTimestamp)))[0];
  const events = kubectlJson(["get", "events", "-n", "team-reports", "--field-selector", `involvedObject.name=${rs?.metadata?.name},reason=FailedCreate`]).items.sort((a, b) => String(b.lastTimestamp ?? b.eventTime).localeCompare(String(a.lastTimestamp ?? a.eventTime)));
  facts[`${P}.scaled_refusal`] = events[0]?.message ?? "";
  say(`scale to 6:  ${facts[`${P}.scaled_running`]} running, refusal: ${(facts[`${P}.scaled_refusal`].match(/exceeded quota: [\w-]+/) ?? [facts[`${P}.scaled_refusal`] || "none"])[0]}`);
  scaleReports(2);
  await waitFor(() => runningReports().filter(isReady).length === 2 && runningReports().length === 2, 120000, { intervalMs: 2000 }).catch(() => say("note: report-worker did not settle at 2 within 120 s"));

  // The priority fence.
  const overrides = JSON.stringify({ spec: { priorityClassName: "kapra-critical" } });
  const fence = (ns) => kubectlRun(["run", "fence-probe", "-n", ns, "--image=daftar-api:1.0.0", "--restart=Never", "--dry-run=server", `--overrides=${overrides}`]);
  const inReports = fence("team-reports");
  const inDefault = fence("default");
  facts[`${P}.critical_refused_in_reports`] = inReports.code !== 0 && /no-critical/.test(inReports.stderr + inReports.stdout);
  facts[`${P}.critical_admitted_in_default`] = inDefault.code === 0;
  say(`fence:       kapra-critical ${inReports.code !== 0 ? "refused" : "admitted"} in team-reports${/no-critical/.test(inReports.stderr) ? " (no-critical)" : ""}, ${inDefault.code === 0 ? "admitted" : "refused"} in default`);

  // Preemption on kc-c24-worker.
  scaleReports(0);
  await waitFor(() => runningReports().length === 0, 120000, { intervalMs: 2000 }).catch(() => {});
  const node = kubectlJson(["get", "node", WORKER]);
  const free = parseCpuMillis(node.status.allocatable.cpu) - requestedCpuMillis(WORKER);
  const fillerCpu = `${Math.max(10, free - 5)}m`;
  let preempted = false;
  let toReady = null;
  try {
    kubectl(["create", "namespace", "l24-filler"]);
    kubectl(["label", "namespace", "l24-filler", "kc.challenge=24"]);
    const filler = {
      apiVersion: "v1",
      kind: "Pod",
      metadata: { name: "filler", namespace: "l24-filler", labels: { "kc.challenge": "24" } },
      spec: {
        nodeSelector: { "kubernetes.io/hostname": WORKER },
        terminationGracePeriodSeconds: 30,
        containers: [{ name: "filler", image: "daftar-api:1.0.0", imagePullPolicy: "IfNotPresent", resources: { requests: { cpu: fillerCpu, memory: "32Mi" }, limits: { cpu: fillerCpu, memory: "32Mi" } } }],
      },
    };
    kubectl(["apply", "-f", "-"], { input: JSON.stringify(filler) });
    await waitFor(() => kubectlJson(["get", "pod", "filler", "-n", "l24-filler"]).status?.phase === "Running", 120000, { intervalMs: 2000, message: "the filler Pod did not run within 120 s" });
    say(`filler:      ${fillerCpu} CPU on ${WORKER} (free before it: ${free}m)`);
    const oldAgent = kubectlJson(["get", "pods", "-n", "kapra-system", "-l", "app=kapra-agent", "--field-selector", `spec.nodeName=${WORKER}`]).items.map((p) => p.metadata.uid);
    const patchedAt = Date.now();
    kubectl(["set", "resources", "daemonset/kapra-agent", "-n", "kapra-system", "--requests=cpu=50m"]);
    try {
      await waitFor(() => kubectlJson(["get", "pods", "-n", "kapra-system", "-l", "app=kapra-agent", "--field-selector", `spec.nodeName=${WORKER}`]).items.some((p) => !oldAgent.includes(p.metadata.uid) && isReady(p)), 180000, { intervalMs: 1000 });
      toReady = Math.round((Date.now() - patchedAt) / 100) / 10;
    } catch {
      say("the new agent Pod on kc-c24-worker was not Ready within 180 s");
    }
    // The scheduler writes the Preempted event when it preempts, but the event can reach the API a little after the new agent Pod is Ready. Poll for it for 15 s instead of reading once.
    preempted = await waitFor(() => kubectlJson(["get", "events", "-n", "l24-filler", "--field-selector", "involvedObject.name=filler,reason=Preempted"]).items.length > 0, 15000, { intervalMs: 1000 }).then(() => true, () => false);
  } finally {
    kubectlRun(["apply", "-f", path.join(here, "node-agent.yaml")]);
    kubectlRun(["rollout", "status", "daemonset/kapra-agent", "-n", "kapra-system", "--timeout=180s"]);
    kubectlRun(["delete", "namespace", "l24-filler", "--ignore-not-found", "--wait=false"]);
    scaleReports(2);
  }
  facts[`${P}.preempted_filler`] = preempted;
  facts[`${P}.preempt_to_ready_s`] = toReady;
  say(`preemption:  filler preempted: ${preempted ? "yes" : "no"}, agent ready after ${toReady ?? "?"} s`);

  // Metrics.
  let cpuMax = null;
  try {
    cpuMax = await waitFor(() => {
      const r = kubectlRun(["top", "pods", "-n", "kapra-system", "--no-headers"]);
      return r.code === 0 && r.stdout.trim() ? maxTopCpu(r.stdout) : null;
    }, 120000, { intervalMs: 5000, showError: false });
  } catch {
    say("kubectl top gave no answer within 120 s: check kubectl get deployment metrics-server -n kube-system");
  }
  facts[`${P}.agent_cpu_m_max`] = cpuMax;
  say(`agent CPU:   ${cpuMax ?? "?"}m at most, from kubectl top`);

  facts[`${P}.minutes`] = minutesSinceStart(here);
  say(`minutes:     ${facts[`${P}.minutes`] ?? "unknown (run setup.mjs first)"}`);
  writeFacts(facts);
  say("facts written: node toolkit/facts.js l24.2");
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 24.2 results", "", `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
