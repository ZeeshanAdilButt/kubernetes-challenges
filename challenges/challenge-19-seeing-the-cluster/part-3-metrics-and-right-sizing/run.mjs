// run.mjs: challenge 19 part 3, a metrics stack, and requests from your numbers.
//
//   node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure
//   node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs verify
//
// measure: reads c19.p3.path (install-stack.mjs writes it); creates the ConfigMap c19-load from
//   toolkit/load.js and the load Pod c19-load, which runs
//   node /load/load.js http://daftar-api.kapra.svc:8080/burn?ms=20 --rate 20 --seconds 180;
//   samples `kubectl top pod -n kapra -l app=daftar-api --containers` every 15 s during the load;
//   on the full path asks Prometheus for max_over_time of the working set over 4 minutes; reads the
//   load Pod's counts; deletes the load Pod and the ConfigMap. Then the rule of chapter 19.5:
//   memory = ceil(peak x 1.25) Mi, cpu = p95 rounded up to the next 10m, cpu limit twice that.
// verify: reads the live Deployment's requests and limits, runs the same load once, counts failed
//   requests and OOMKilled containers, and works out the share of the node's allocatable CPU and
//   memory the api's requests reserve, for the starter (2 x 500m, 2 x 512Mi) and for the live values.
// Each mode writes its c19.p3 facts and its section of results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, sleep, waitFor, parseCpuMillis, parseMemBytes } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { promQuery } from "../tools/promql.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..", "..");
const Mi = 1024 ** 2;

export const STARTER = { replicas: 2, cpuReqM: 500, cpuLimM: 1000, memReqMi: 512, memLimMi: 512 };
export const LOAD = { url: "http://daftar-api.kapra.svc:8080/burn?ms=20", rate: 20, seconds: 180 };
export const LOAD_IMAGE = "node:24.11.1-alpine3.22";
export const PROM_PEAK_QUERY = 'max_over_time(container_memory_working_set_bytes{namespace="kapra",container="daftar-api"}[4m])';
export const SIZING_HEADINGS = ["What I measured", "The rule", "New values", "Grafana (full path)"];

// ---------------------------------------------------------------------------
// Pure helpers (test.mjs and install-stack.mjs use them too)

/** Rows of `kubectl top pod --containers` (with or without the header): [{ pod, container, cpuM, memMi }]. */
export function parseTop(text) {
  const rows = [];
  for (const line of String(text ?? "").split("\n")) {
    const f = line.trim().split(/\s+/);
    if (f.length < 4 || f[0] === "POD" || f[0] === "NAME") continue;
    try {
      rows.push({ pod: f[0], container: f[1], cpuM: parseCpuMillis(f[2]), memMi: Math.ceil(parseMemBytes(f[3]) / Mi) });
    } catch {
      // not a data row
    }
  }
  return rows;
}

/** The nearest-rank percentile: the smallest value with at least p percent of the values at or below it. */
export function percentileNearestRank(values, p) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const rank = Math.max(1, Math.ceil((p / 100) * v.length));
  return v[rank - 1];
}

/** Chapter 19.5's rule. */
export function sizingRule(peakMi, p95M) {
  const memMi = Math.ceil(peakMi * 1.25);
  const cpuM = Math.ceil(p95M / 10) * 10;
  return { memMi, cpuM, cpuLimitM: cpuM * 2 };
}

/** replicas x request as a percent of allocatable, one decimal. */
export function sharePct(replicas, perPod, allocatable) {
  if (!(allocatable > 0)) return null;
  return Math.round(((replicas * perPod) / allocatable) * 1000) / 10;
}

/** The `result {...}` line load.js prints last, parsed, or null. */
export function parseLoadResult(log) {
  const line = String(log ?? "").split("\n").reverse().find((l) => l.startsWith("result "));
  if (!line) return null;
  try { return JSON.parse(line.slice(7)); } catch { return null; }
}

/** The highest value in a Prometheus vector reply, in Mi rounded up, or null. */
export function promPeakMi(reply) {
  const result = reply?.data?.result ?? [];
  const values = result.map((r) => Number(r.value?.[1])).filter((n) => Number.isFinite(n));
  return values.length ? Math.ceil(Math.max(...values) / Mi) : null;
}

/** A Prometheus duration ("6h", "1d12h", "90m") in hours, or null. */
export function retentionHours(s) {
  const text = String(s ?? "").trim();
  if (!/^(\d+(ms|y|w|d|h|m|s))+$/.test(text)) return null;
  const unit = { y: 365 * 24, w: 7 * 24, d: 24, h: 1, m: 1 / 60, s: 1 / 3600, ms: 1 / 3.6e6 };
  let h = 0;
  for (const [, n, u] of text.matchAll(/(\d+)(ms|y|w|d|h|m|s)/g)) h += Number(n) * unit[u];
  return h;
}

/** What is missing from Prometheus's block of values-light.yaml: a list of messages. */
export function prometheusProblems(values) {
  const spec = values?.prometheus?.prometheusSpec ?? {};
  const r = spec.resources ?? {};
  const problems = [];
  for (const side of ["requests", "limits"]) {
    for (const k of ["cpu", "memory"]) {
      if (!r[side]?.[k]) problems.push(`prometheus.prometheusSpec.resources.${side}.${k} is missing`);
    }
  }
  const h = retentionHours(spec.retention);
  if (h === null) problems.push(`prometheus.prometheusSpec.retention ${JSON.stringify(spec.retention ?? null)} is not a duration such as 6h (the chart's default is 10d)`);
  else if (h > 12) problems.push(`prometheus.prometheusSpec.retention is ${spec.retention}: keep 12h or less on a laptop`);
  return problems;
}

/** The daftar-api container's sizes from a Deployment object: { replicas, cpuReqM, cpuLimM, memReqMi, memLimMi }. */
export function deploymentSizes(d) {
  const c = (d?.spec?.template?.spec?.containers ?? []).find((x) => x.name === "daftar-api");
  if (!c) return null;
  const r = c.resources ?? {};
  const mem = (q) => (q ? Math.round((parseMemBytes(q) / Mi) * 100) / 100 : null);
  const cpu = (q) => (q ? parseCpuMillis(q) : null);
  return { replicas: d.spec?.replicas ?? 1, cpuReqM: cpu(r.requests?.cpu), cpuLimM: cpu(r.limits?.cpu), memReqMi: mem(r.requests?.memory), memLimMi: mem(r.limits?.memory) };
}

/** The shape every sized file must have: memory request = limit, cpu limit = twice the request. */
export function shapeProblems(s) {
  if (!s) return ["deployment.yaml has no Deployment daftar-api with a container daftar-api"];
  const p = [];
  for (const [k, label] of [["cpuReqM", "requests.cpu"], ["cpuLimM", "limits.cpu"], ["memReqMi", "requests.memory"], ["memLimMi", "limits.memory"]]) {
    if (s[k] === null) p.push(`resources.${label} is missing`);
  }
  if (p.length) return p;
  if (s.memReqMi !== s.memLimMi) p.push(`the memory request (${s.memReqMi}Mi) must equal the memory limit (${s.memLimMi}Mi): memory cannot be throttled, only killed`);
  if (s.cpuLimM !== 2 * s.cpuReqM) p.push(`the CPU limit (${s.cpuLimM}m) must be twice the CPU request (${s.cpuReqM}m)`);
  return p;
}

/** The sizes checked against the measured numbers: a list of messages. */
export function sizingProblems(s, facts) {
  const p = shapeProblems(s);
  if (p.length) return p;
  const peak = facts["c19.p3.peak_working_set_mi"];
  const recMem = facts["c19.p3.recommended_mem_mi"];
  const recCpu = facts["c19.p3.recommended_cpu_m"];
  const maxMem = Math.ceil(peak * 1.5);
  if (s.memReqMi < recMem || s.memReqMi > maxMem) p.push(`memory request ${s.memReqMi}Mi: your numbers give ${recMem}Mi (peak ${peak}Mi x 1.25, rounded up); stay between ${recMem}Mi and ${maxMem}Mi`);
  if (s.cpuReqM < recCpu || s.cpuReqM > recCpu + 50) p.push(`CPU request ${s.cpuReqM}m: your numbers give ${recCpu}m (the 95th percentile rounded up to 10m); stay between ${recCpu}m and ${recCpu + 50}m`);
  if (p.length === 0 && s.cpuReqM === STARTER.cpuReqM && s.memReqMi === STARTER.memReqMi) p.push("your measured numbers give the starter's sizes: measure again");
  return p;
}

/** The text under each ## heading of sizing.md. */
export function sizingSections(md) {
  const out = {};
  let cur = null;
  for (const line of String(md ?? "").split("\n")) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) {
      cur = m[1];
      out[cur] = "";
      continue;
    }
    if (cur !== null) out[cur] += `${line}\n`;
  }
  for (const k of Object.keys(out)) out[k] = out[k].trim();
  return out;
}

/** The ConfigMap and the load Pod, as one List for kubectl apply -f -. */
export function loadObjects(loadJs) {
  const labels = { app: "c19-load", "kc.challenge": "19" };
  return {
    apiVersion: "v1",
    kind: "List",
    items: [
      { apiVersion: "v1", kind: "ConfigMap", metadata: { name: "c19-load", namespace: "kapra", labels }, data: { "load.js": loadJs } },
      {
        apiVersion: "v1",
        kind: "Pod",
        metadata: { name: "c19-load", namespace: "kapra", labels },
        spec: {
          restartPolicy: "Never",
          containers: [{
            name: "load",
            image: LOAD_IMAGE,
            imagePullPolicy: "IfNotPresent",
            command: ["node", "/load/load.js", LOAD.url, "--rate", String(LOAD.rate), "--seconds", String(LOAD.seconds), "--quiet"],
            resources: { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "128Mi" } },
            volumeMounts: [{ name: "load", mountPath: "/load", readOnly: true }],
          }],
          volumes: [{ name: "load", configMap: { name: "c19-load" } }],
        },
      },
    ],
  };
}

/** results.md with this mode's section replaced and the other mode's kept. */
export function resultsText(previous, mode, lines, when = new Date().toISOString()) {
  const sections = {};
  const re = /^## run\.mjs (measure|verify)\n([\s\S]*?)(?=^## run\.mjs |(?![\s\S]))/gm;
  for (const m of String(previous ?? "").matchAll(re)) sections[m[1]] = m[2].trimEnd();
  sections[mode] = [`Written by run.mjs ${mode} on ${when} against kind-kc-c19.`, "", "```text", `$ node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs ${mode}`, ...lines, "```"].join("\n");
  const out = ["# Challenge 19 part 3: results", ""];
  for (const k of ["measure", "verify"]) if (sections[k]) out.push(`## run.mjs ${k}`, "", sections[k].trim(), "");
  return out.join("\n");
}

// ---------------------------------------------------------------------------
// The experiment

function podPhase() {
  const r = kubectlRun(["get", "pod", "c19-load", "-n", "kapra", "-o", "jsonpath={.status.phase}"]);
  return r.code === 0 ? r.stdout.trim() : "";
}

function cleanupLoad() {
  kubectlRun(["delete", "pod", "c19-load", "-n", "kapra", "--ignore-not-found", "--wait=false"]);
  kubectlRun(["delete", "configmap", "c19-load", "-n", "kapra", "--ignore-not-found"]);
}

/** Starts the load Pod and resolves once it runs. */
async function startLoadPod() {
  kubectl(["delete", "pod", "c19-load", "-n", "kapra", "--ignore-not-found", "--wait=true", "--timeout=60s"]);
  const loadJs = fs.readFileSync(path.join(root, "toolkit", "load.js"), "utf8");
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(loadObjects(loadJs)) });
  await waitFor(() => ["Running", "Succeeded", "Failed"].includes(podPhase()), 180000, { intervalMs: 2000, showError: false, message: `the load Pod did not start within 180 s (image ${LOAD_IMAGE}): kubectl describe pod c19-load -n kapra` });
}

/** Waits for the load Pod to end and returns load.js's counts. */
async function loadResult() {
  await waitFor(() => ["Succeeded", "Failed"].includes(podPhase()), (LOAD.seconds + 120) * 1000, { intervalMs: 3000, showError: false, message: "the load Pod did not finish in time" });
  const counts = parseLoadResult(kubectlRun(["logs", "c19-load", "-n", "kapra"]).stdout);
  if (!counts) throw new Error("the load Pod printed no result line: kubectl logs c19-load -n kapra");
  return counts;
}

async function measure(say, stop) {
  const facts = readFacts();
  const p = facts["c19.p3.path"];
  if (p !== "full" && p !== "light") stop("c19.p3.path is missing: run install-stack.mjs first (with --light for the light path)");
  say(`path: ${p}`);

  const samples = [];
  let counts;
  let promPeak = null;
  try {
    await startLoadPod();
    const until = Date.now() + (LOAD.seconds + 60) * 1000;
    while (Date.now() < until) {
      await sleep(15000);
      const top = kubectlRun(["top", "pod", "-n", "kapra", "-l", "app=daftar-api", "--containers", "--no-headers"]);
      const rows = top.code === 0 ? parseTop(top.stdout).filter((r) => r.container === "daftar-api") : [];
      if (rows.length) samples.push(rows);
      if (["Succeeded", "Failed"].includes(podPhase())) break;
    }
    counts = await loadResult();
    if (p === "full") {
      try {
        const reply = await promQuery(PROM_PEAK_QUERY);
        promPeak = reply.status === 200 ? promPeakMi(reply.json) : null;
      } catch (err) {
        say(`prometheus: no answer (${err.message})`);
      }
    }
  } finally {
    cleanupLoad();
  }
  say(`load: ${LOAD.seconds} s against daftar-api, failed requests ${counts.failed}`);
  say(`samples from kubectl top: ${samples.length}`);
  if (samples.length === 0) stop("no samples: metrics-server is not reporting daftar-api yet. Wait a minute after the rollout and run it again");

  const rows = samples.flat();
  const peak = Math.max(...rows.map((r) => r.memMi));
  const p95 = percentileNearestRank(rows.map((r) => r.cpuM), 95);
  const rule = sizingRule(peak, p95);
  say(`highest working set: ${peak} Mi${p === "full" ? `; Prometheus max_over_time: ${promPeak ?? "no answer"} Mi` : ""}`);
  say(`cpu 95th percentile: ${p95} m`);
  say(`rule: memory ${rule.memMi} Mi, cpu ${rule.cpuM} m, cpu limit ${rule.cpuLimitM} m (twice that)`);

  writeFacts({
    "c19.p3.samples": samples.length,
    "c19.p3.peak_working_set_mi": peak,
    "c19.p3.cpu_p95_m": p95,
    "c19.p3.prom_peak_working_set_mi": p === "full" ? promPeak : undefined,
    "c19.p3.failed_requests_before": counts.failed,
    "c19.p3.recommended_mem_mi": rule.memMi,
    "c19.p3.recommended_cpu_m": rule.cpuM,
  });
}

async function verify(say, stop) {
  const live = kubectlRun(["get", "deployment", "daftar-api", "-n", "kapra", "-o", "json"]);
  if (live.code !== 0) stop("no Deployment daftar-api in kapra: run tools/setup.mjs, then kubectl apply -f .../deployment.yaml");
  const rollout = kubectlRun(["rollout", "status", "deployment/daftar-api", "-n", "kapra", "--timeout=180s"]);
  if (rollout.code !== 0) stop(`the rollout of daftar-api is not done: ${(rollout.stderr || rollout.stdout).trim()}`);
  const s = deploymentSizes(JSON.parse(live.stdout));
  if (!s) stop("the live Deployment daftar-api has no container daftar-api");
  say(`live sizes: cpu ${s.cpuReqM}m request, ${s.cpuLimM}m limit; memory ${s.memReqMi}Mi request, ${s.memLimMi}Mi limit; ${s.replicas} replicas`);

  let counts;
  try {
    await startLoadPod();
    counts = await loadResult();
  } finally {
    cleanupLoad();
  }
  say(`load: ${LOAD.seconds} s against the new sizes, failed requests ${counts.failed}`);

  const pods = kubectlJson(["get", "pods", "-n", "kapra", "-l", "app=daftar-api"]).items.filter((p) => !p.metadata.deletionTimestamp);
  const oom = pods.flatMap((p) => p.status?.containerStatuses ?? []).filter((c) => c.lastState?.terminated?.reason === "OOMKilled" || c.state?.terminated?.reason === "OOMKilled").length;
  say(`oomkilled containers: ${oom}`);

  const nodes = kubectlJson(["get", "nodes"]).items;
  const cpuAlloc = nodes.reduce((t, n) => t + parseCpuMillis(n.status?.allocatable?.cpu), 0);
  const memAllocMi = nodes.reduce((t, n) => t + parseMemBytes(n.status?.allocatable?.memory) / Mi, 0);
  const share = {
    cpuBefore: sharePct(STARTER.replicas, STARTER.cpuReqM, cpuAlloc),
    cpuAfter: sharePct(s.replicas, s.cpuReqM ?? 0, cpuAlloc),
    memBefore: sharePct(STARTER.replicas, STARTER.memReqMi, memAllocMi),
    memAfter: sharePct(s.replicas, s.memReqMi ?? 0, memAllocMi),
  };
  say(`cpu requested of the node: before ${share.cpuBefore} %, after ${share.cpuAfter} %`);
  say(`memory requested of the node: before ${share.memBefore} %, after ${share.memAfter} %`);

  writeFacts({
    "c19.p3.failed_requests_after": counts.failed,
    "c19.p3.oomkilled_after": oom,
    "c19.p3.cpu_request_share_before_pct": share.cpuBefore,
    "c19.p3.cpu_request_share_after_pct": share.cpuAfter,
    "c19.p3.mem_request_share_before_pct": share.memBefore,
    "c19.p3.mem_request_share_after_pct": share.memAfter,
  });
}

async function main() {
  guard(19, { quiet: true });
  const mode = process.argv[2];
  if (mode !== "measure" && mode !== "verify") {
    console.error("usage: node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/run.mjs measure|verify");
    process.exit(2);
  }
  const lines = [];
  const say = (s = "") => {
    console.log(s);
    lines.push(s);
  };
  const stop = (msg) => {
    console.error(msg);
    process.exit(1);
  };
  say("context guard: ok (kind-kc-c19)");
  if (mode === "measure") await measure(say, stop);
  else await verify(say, stop);
  say("facts written: c19.p3");
  const file = path.join(here, "results.md");
  const previous = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  fs.writeFileSync(file, resultsText(previous, mode, lines));
  console.log("results.md written");
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
