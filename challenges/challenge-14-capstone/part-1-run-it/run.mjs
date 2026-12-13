// Capstone part 1: the measurement of a running Kapra (about 5 minutes).
//
//   node challenges/challenge-14-capstone/part-1-run-it/run.mjs
//
// It reads what a file cannot prove: nodes, the namespace's refusal of a root Pod, readiness,
// where the copies run, requests and limits, the network policies (with two throwaway probe
// Pods), the Gateway, a second migration, a deleted postgres-0, and the HPA. The only things it
// creates are the probe Pods and the Job kapra-migrate-rerun, and it deletes them; the only
// thing of yours it deletes is the Pod postgres-0, which its StatefulSet brings back.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectl, kubectlJson, kubectlRun, serviceAddress, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { podMemoryLimit } from "../tools/checks.mjs";

guard(14);

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "kapra";
const facts = {};
const lines = ["context guard: ok (kind-kc-c14)"];
const say = (l) => { console.log(l); lines.push(l); };
const yes = (b) => (b ? "yes" : "no");
const j = (args) => kubectlJson([...args, "-n", NS]);

// 1. Nodes.
const nodes = kubectlJson(["get", "nodes"]).items;
const readyNodes = nodes.filter((n) => (n.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"));
facts["c14.p1.nodes_ready_count"] = readyNodes.length;
say(`nodes ready: ${readyNodes.length}`);

// 2. The namespace refuses a root Pod (a server dry run stores nothing).
const ns = kubectlJson(["get", "namespace", NS]);
const level = ns.metadata?.labels?.["pod-security.kubernetes.io/enforce"] ?? "";
const psa = kubectlRun(["run", "psa-check", "-n", NS, "--image=busybox:1.37.0", "--restart=Never", "--dry-run=server", "--", "true"]);
const refused = psa.code !== 0 && /forbidden|violates PodSecurity/i.test(psa.stderr);
facts["c14.p1.psa_enforce_level"] = level;
facts["c14.p1.psa_root_pod_rejected"] = refused;
say(`namespace kapra: enforce ${level || "none"}, root Pod refused ${yes(refused)}`);

// 3. Everything ready.
const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const pods = (app) => j(["get", "pods", "-l", `app=${app}`]).items;
const missing = () => {
  const out = [];
  for (const [kind, name] of [["deployment", "daftar-web"], ["deployment", "daftar-api"], ["statefulset", "postgres"]]) {
    const r = kubectlRun(["get", kind, name, "-n", NS, "-o", "json"]);
    if (r.code !== 0) { out.push(`${kind} ${name} does not exist`); continue; }
    const o = JSON.parse(r.stdout);
    const want = o.spec?.replicas ?? 1;
    if ((o.status?.readyReplicas ?? 0) < want) out.push(`${kind} ${name} has ${o.status?.readyReplicas ?? 0} of ${want} ready`);
  }
  const jr = kubectlRun(["get", "job", "kapra-migrate", "-n", NS, "-o", "json"]);
  if (jr.code !== 0) out.push("job kapra-migrate does not exist");
  else if (!(JSON.parse(jr.stdout).status?.conditions ?? []).some((c) => c.type === "Complete" && c.status === "True")) out.push("job kapra-migrate is not Complete");
  return out;
};
let left = [];
const allReady = await waitFor(() => { left = missing(); return left.length === 0; }, 300000, { intervalMs: 5000, showError: false }).catch(() => false);
facts["c14.p1.workloads_ready"] = Boolean(allReady);
facts["c14.p1.migrate_complete"] = !left.some((l) => l.startsWith("job"));
if (!allReady) say(`not ready after 300 s: ${left.join("; ")}`);

// 4. Where the copies run, and where Postgres keeps its data.
const nodesOf = (app) => new Set(pods(app).filter(isReady).map((p) => p.spec.nodeName)).size;
facts["c14.p1.web_nodes_count"] = nodesOf("daftar-web");
facts["c14.p1.api_nodes_count"] = nodesOf("daftar-api");
const pgNode = () => kubectlRun(["get", "pod", "postgres-0", "-n", NS, "-o", "jsonpath={.spec.nodeName}"]).stdout.trim();
facts["c14.p1.postgres_node"] = pgNode();
let pvNode = "";
const pvc = kubectlRun(["get", "pvc", "data-postgres-0", "-n", NS, "-o", "jsonpath={.spec.volumeName}"]).stdout.trim();
if (pvc) {
  const pv = kubectlJson(["get", "pv", pvc]);
  pvNode = pv.spec?.nodeAffinity?.required?.nodeSelectorTerms?.[0]?.matchExpressions?.find((e) => e.key === "kubernetes.io/hostname")?.values?.[0] ?? "";
}
facts["c14.p1.pv_node"] = pvNode;
say(`web ready on ${facts["c14.p1.web_nodes_count"]} nodes, api ready on ${facts["c14.p1.api_nodes_count"]} nodes, postgres-0 on ${facts["c14.p1.postgres_node"] || "no node"}, its volume on ${pvNode || "no node"}`);

// 5. Requests and limits, and the memory sum with the api at the HPA's maximum.
let without = 0;
for (const p of j(["get", "pods"]).items) {
  for (const c of [...(p.spec.initContainers ?? []), ...(p.spec.containers ?? [])]) {
    const r = c.resources ?? {};
    if (!(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory)) without += 1;
  }
}
const hpa = kubectlRun(["get", "hpa", "daftar-api", "-n", NS, "-o", "json"]);
const hpaObj = hpa.code === 0 ? JSON.parse(hpa.stdout) : null;
const max = hpaObj?.spec?.maxReplicas ?? 1;
let sum = 0;
for (const d of j(["get", "deployments"]).items) sum += (d.metadata.name === "daftar-api" ? max : d.spec.replicas ?? 1) * podMemoryLimit(d.spec.template.spec);
for (const s of j(["get", "statefulsets"]).items) sum += (s.spec.replicas ?? 1) * podMemoryLimit(s.spec.template.spec);
const job = kubectlRun(["get", "job", "kapra-migrate", "-n", NS, "-o", "json"]);
if (job.code === 0) sum += podMemoryLimit(JSON.parse(job.stdout).spec.template.spec);
facts["c14.p1.containers_without_limits_count"] = without;
facts["c14.p1.memory_limits_at_max_mb"] = Math.round(sum / (1024 * 1024));
say(`containers without requests or limits: ${without}   memory limits at HPA max: ${facts["c14.p1.memory_limits_at_max_mb"]} MiB`);

// 6. A default deny exists.
const pols = j(["get", "networkpolicies"]).items;
facts["c14.p1.default_deny_present"] = pols.some((p) => {
  const sel = p.spec?.podSelector ?? {};
  const types = p.spec?.policyTypes ?? [];
  return !sel.matchLabels && !sel.matchExpressions && types.includes("Ingress") && types.includes("Egress") && !(p.spec.ingress ?? []).length && !(p.spec.egress ?? []).length;
});

// 7. Probe Pods: restricted-compliant busybox, deleted at the end.
async function probe(name, app, script) {
  const pod = {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name, namespace: NS, labels: { app, "kc.challenge": "14", "kc.probe": "true" } },
    spec: {
      restartPolicy: "Never",
      securityContext: { runAsNonRoot: true, runAsUser: 65534, seccompProfile: { type: "RuntimeDefault" } },
      containers: [{
        name: "probe",
        image: "busybox:1.37.0",
        imagePullPolicy: "IfNotPresent",
        command: ["sh", "-c", script],
        securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] } },
        resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "100m", memory: "32Mi" } },
      }],
    },
  };
  kubectlRun(["delete", "pod", name, "-n", NS, "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(pod) });
  try {
    await waitFor(() => ["Succeeded", "Failed"].includes(kubectlRun(["get", "pod", name, "-n", NS, "-o", "jsonpath={.status.phase}"]).stdout.trim()), 90000, { intervalMs: 2000, showError: false });
    return kubectlRun(["logs", name, "-n", NS]).stdout;
  } finally {
    kubectlRun(["delete", "pod", name, "-n", NS, "--ignore-not-found", "--wait=false"]);
  }
}
const blocked = await probe("kc-probe", "kc-probe", "nc -z -w 3 postgres 5432; echo pg=$?; wget -q -T 3 -O /dev/null http://daftar-api/items; echo api=$?").catch((e) => `error ${e.message}`);
facts["c14.p1.probe_to_postgres_blocked"] = /pg=[1-9]/.test(blocked);
facts["c14.p1.probe_to_api_blocked"] = /api=[1-9]/.test(blocked);
say(`probe kc-probe: postgres blocked ${yes(facts["c14.p1.probe_to_postgres_blocked"])}, api blocked ${yes(facts["c14.p1.probe_to_api_blocked"])}`);

async function countItems(tag) {
  const out = await probe(`kc-probe-web-${tag}`, "daftar-web", "wget -q -T 5 -O - http://daftar-api/items").catch(() => "");
  try { const a = JSON.parse(out.trim()); return Array.isArray(a) ? a.length : -1; } catch { return -1; }
}
facts["c14.p1.items_count"] = await countItems("1");

// 8. Through the Gateway.
let code = 0;
try {
  const addr = await serviceAddress("kapra-gateway", { namespace: NS, kind: "gateway" });
  code = (await httpGet(`${addr.url}/`, { timeoutMs: 5000 })).status;
} catch (err) {
  say(`gateway: ${err.message}`);
}
facts["c14.p1.gateway_status_code"] = code;
say(`GET / through kapra-gateway: ${code}`);

// 9. A second migration, as a copy of the live Job.
const live = JSON.parse(job.stdout || "{}");
let rerun = -1;
if (live.spec) {
  const strip = (labels = {}) => Object.fromEntries(Object.entries(labels).filter(([k]) => !["controller-uid", "job-name", "batch.kubernetes.io/controller-uid", "batch.kubernetes.io/job-name"].includes(k)));
  const copy = {
    apiVersion: "batch/v1",
    kind: "Job",
    metadata: { name: "kapra-migrate-rerun", namespace: NS, labels: strip(live.metadata.labels) },
    spec: {
      backoffLimit: live.spec.backoffLimit,
      activeDeadlineSeconds: live.spec.activeDeadlineSeconds,
      template: { metadata: { labels: strip(live.spec.template.metadata?.labels) }, spec: live.spec.template.spec },
    },
  };
  kubectlRun(["delete", "job", "kapra-migrate-rerun", "-n", NS, "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(copy) });
  const done = await waitFor(() => {
    const st = kubectlJson(["get", "job", "kapra-migrate-rerun", "-n", NS]).status ?? {};
    return (st.conditions ?? []).some((c) => ["Complete", "Failed"].includes(c.type) && c.status === "True");
  }, 300000, { intervalMs: 3000, showError: false }).catch(() => false);
  if (done) rerun = await countItems("2");
  kubectlRun(["delete", "job", "kapra-migrate-rerun", "-n", NS, "--ignore-not-found", "--cascade=foreground", "--wait=false"]);
}
facts["c14.p1.migrate_rerun_items_count"] = rerun;

// 10. postgres-0 deleted: the StatefulSet brings it back on its claim.
kubectlRun(["delete", "pod", "postgres-0", "-n", NS, "--wait=true"]);
await sleep(2000);
await waitFor(() => { const p = kubectlRun(["get", "pod", "postgres-0", "-n", NS, "-o", "json"]); return p.code === 0 && isReady(JSON.parse(p.stdout)); }, 300000, { intervalMs: 3000, showError: false }).catch(() => false);
await sleep(3000);
facts["c14.p1.items_after_db_restart_count"] = await countItems("3");
say(`items: ${facts["c14.p1.items_count"]}, after a second migration: ${rerun}, after postgres-0 was deleted: ${facts["c14.p1.items_after_db_restart_count"]}`);
if (pgNode() && pgNode() !== facts["c14.p1.postgres_node"]) say(`postgres-0 came back on ${pgNode()}, not ${facts["c14.p1.postgres_node"]}`);

// 11. The HPA sees CPU.
const h2 = kubectlRun(["get", "hpa", "daftar-api", "-n", NS, "-o", "json"]);
const metrics = h2.code === 0 ? JSON.parse(h2.stdout).status?.currentMetrics ?? [] : [];
facts["c14.p1.hpa_cpu_reported"] = metrics.some((m) => m.resource?.name === "cpu" && (m.resource.current?.averageUtilization !== undefined || m.resource.current?.averageValue !== undefined));
say(`hpa daftar-api reports cpu: ${yes(facts["c14.p1.hpa_cpu_reported"])}`);

writeFacts(facts);
say(`wrote ${Object.keys(facts).length} facts to facts.json`);
const { writeFileSync } = await import("node:fs");
writeFileSync(path.join(here, "results.md"), [
  "# Results: challenge 14 part 1",
  "",
  `Recorded on ${new Date().toISOString()}, context kind-kc-c14.`,
  "",
  "command: node challenges/challenge-14-capstone/part-1-run-it/run.mjs",
  "output: |",
  ...lines.map((l) => `  ${l}`),
  `note: "Items ${facts["c14.p1.items_count"]}, ${rerun} and ${facts["c14.p1.items_after_db_restart_count"]}; postgres-0 on ${facts["c14.p1.postgres_node"]}."`,
  "",
].join("\n"));
