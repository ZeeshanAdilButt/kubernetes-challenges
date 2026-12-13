// Lab 22.3: right-size and autoscale. The rush, and the helpers measure.mjs and test.mjs share.
//
//   node challenges/lab-22-3-right-size-and-autoscale/run.mjs
//
// 1. The context guard (kind-kc-c22 only); metrics-server answers; the HPA daftar-api reports a CPU value.
// 2. Reads the container's requests and limits and the HPA's floor, ceiling, target and window.
// 3. A Pod load-rush sends GET /burn?ms=20 to the Service at 25 a second for 240 s (two and a half
//    times the measuring load), while the script samples the HPA and the Pods every 5 s.
// 4. Reads the load's summary from its log, deletes it, waits 60 s and reads the replicas again.
// 5. Writes the l22.3 facts and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, parseCpuMillis, parseMemBytes, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";

export const LAB = "22.3";
export const MODULE = 22;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;
const LABEL = `kc.lab=${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

// ---------------------------------------------------------------------------
// The sizing rule (a course rule, the same as chapter 19.5's)

export const MIN_CPU_M = 50;
export const MIN_MEM_MI = 128;

/** Rounds up to the next 10. */
export const ceil10 = (x) => Math.ceil(x / 10) * 10;

/** The 95th percentile by the nearest-rank method: sort ascending, the value at rank ceil(0.95 n). */
export function p95(values) {
  const v = values.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  return v[Math.ceil(0.95 * v.length) - 1];
}

/** What the rule gives for a measured peak (Mi) and 95th percentile (m). */
export function ruleFor(peakMi, p95m) {
  const mem = Math.max(MIN_MEM_MI, Math.ceil(peakMi * 1.25));
  const cpu = Math.max(MIN_CPU_M, ceil10(p95m));
  return { memMi: mem, cpuRequestM: cpu, cpuLimitM: cpu * 2 };
}

/** A memory quantity in Mi (may be a fraction). */
export const memMi = (q) => parseMemBytes(q) / 1024 ** 2;

// ---------------------------------------------------------------------------
// Cluster helpers

export function metricsReady() {
  return kubectlRun(["top", "nodes"]).code === 0;
}

/** kubectl top pod -l <selector>: [{ name, cpuM, memMi }]. */
export function topPods(selector) {
  const r = kubectlRun(["top", "pod", "-l", selector, "--no-headers"]);
  if (r.code !== 0) return [];
  return r.stdout.trim().split("\n").filter(Boolean).map((l) => {
    const [name, cpu, mem] = l.trim().split(/\s+/);
    return { name, cpuM: parseCpuMillis(cpu), memMi: Math.round(memMi(mem)) };
  });
}

/** Creates the ConfigMap load-script from toolkit/load.js unless it exists. */
export function ensureLoadScript() {
  if (kubectlRun(["get", "configmap", "load-script"]).code === 0) return;
  const loadJs = path.resolve(here, "..", "..", "toolkit", "load.js");
  kubectl(["create", "configmap", "load-script", `--from-file=load.js=${loadJs}`]);
  kubectl(["label", "configmap", "load-script", LABEL]);
}

/** A Pod that runs the toolkit's load tool once, inside the cluster. */
export function loadPod(name, url, rate, seconds) {
  return {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name, labels: { "kc.lab": LAB, app: name } },
    spec: {
      restartPolicy: "Never",
      containers: [{
        name: "load",
        image: "daftar-api:1.0.0",
        imagePullPolicy: "IfNotPresent",
        command: ["node", "/load/load.js", url, "--rate", String(rate), "--seconds", String(seconds)],
        resources: { requests: { cpu: "100m", memory: "64Mi" }, limits: { cpu: "500m", memory: "128Mi" } },
        volumeMounts: [{ name: "load", mountPath: "/load" }],
      }],
      volumes: [{ name: "load", configMap: { name: "load-script" } }],
    },
  };
}

export function applyObject(obj) {
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(obj) });
}

/** The phase of a Pod, or null when it does not exist. */
export function podPhase(name) {
  const r = kubectlRun(["get", "pod", name, "-o", "jsonpath={.status.phase}"]);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** The JSON on the load tool's last line `result {...}` in a Pod's log. */
export function loadResult(name) {
  const log = kubectl(["logs", name]);
  const line = log.split("\n").reverse().find((l) => l.startsWith("result "));
  if (!line) throw new Error(`no result line in the log of ${name}`);
  return { result: JSON.parse(line.slice(7)), summary: log.split("\n").filter((l) => !l.startsWith("result ")).slice(-4) };
}

function containerStats(pods) {
  let restarts = 0;
  let oom = 0;
  for (const p of pods) for (const c of p.status?.containerStatuses ?? []) {
    restarts += c.restartCount ?? 0;
    if (c.lastState?.terminated?.reason === "OOMKilled" || c.state?.terminated?.reason === "OOMKilled") oom += 1;
  }
  return { restarts, oom };
}

function writeResults(lines) {
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 22.3 results", "", `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

export async function main() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c22: ok");
  if (!metricsReady()) {
    say("metrics-server is not ready: run install-metrics-server.mjs and wait a minute");
    process.exitCode = 1;
    return;
  }
  if (kubectlRun(["get", "hpa", "daftar-api"]).code !== 0) {
    say("no HPA daftar-api: write hpa.yaml and apply it");
    process.exitCode = 1;
    return;
  }
  try {
    await waitFor(() => kubectlJson(["get", "hpa", "daftar-api"]).status?.currentMetrics?.[0]?.resource?.current?.averageUtilization !== undefined, 120000, { intervalMs: 5000, showError: false });
  } catch {
    say("the HPA reports no CPU value after 120 s (cpu: <unknown>): either there is no metrics source, or the container has no CPU request. Read kubectl describe hpa daftar-api");
    process.exitCode = 1;
    return;
  }

  const d = kubectlJson(["get", "deployment", "daftar-api"]);
  const res = d.spec.template.spec.containers[0].resources ?? {};
  const hpa = kubectlJson(["get", "hpa", "daftar-api"]);
  const facts = {
    [`${P}.cpu_request_m`]: parseCpuMillis(res.requests?.cpu),
    [`${P}.cpu_limit_m`]: parseCpuMillis(res.limits?.cpu),
    [`${P}.mem_request_mi`]: Math.round(memMi(res.requests?.memory)),
    [`${P}.mem_limit_mi`]: Math.round(memMi(res.limits?.memory)),
    [`${P}.min_replicas`]: hpa.spec.minReplicas ?? 1,
    [`${P}.max_replicas_spec`]: hpa.spec.maxReplicas,
    [`${P}.target_percent`]: hpa.spec.metrics?.[0]?.resource?.target?.averageUtilization ?? null,
    [`${P}.scale_down_window_s`]: hpa.spec.behavior?.scaleDown?.stabilizationWindowSeconds ?? 300,
  };
  say(`requests cpu ${facts[`${P}.cpu_request_m`]}m memory ${facts[`${P}.mem_request_mi`]}Mi, limits cpu ${facts[`${P}.cpu_limit_m`]}m memory ${facts[`${P}.mem_limit_mi`]}Mi`);
  say(`HPA: ${facts[`${P}.min_replicas`]} to ${facts[`${P}.max_replicas_spec`]}, target ${facts[`${P}.target_percent`]}%, scale-down window ${facts[`${P}.scale_down_window_s`]} s`);

  ensureLoadScript();
  kubectl(["delete", "pod", "load-rush", "--ignore-not-found", "--wait=true"]);
  applyObject(loadPod("load-rush", "http://daftar-api:8080/burn?ms=20", 25, 240));
  const startedAt = Date.now();
  say("rush: GET /burn?ms=20 at 25 a second for 240 s, a sample every 5 s");
  const samples = [];
  let firstUp = null;
  let maxReplicas = 0;
  let peakCpu = null;
  for (;;) {
    const t = Math.round((Date.now() - startedAt) / 1000);
    const h = kubectlJson(["get", "hpa", "daftar-api"]);
    const replicas = h.status?.currentReplicas ?? 0;
    const cpu = h.status?.currentMetrics?.[0]?.resource?.current?.averageUtilization ?? null;
    const pods = kubectlJson(["get", "pods", "-l", "app=daftar-api"]).items;
    const { restarts, oom } = containerStats(pods);
    samples.push({ t_s: t, replicas, cpu_percent: cpu, restarts, oomkilled: oom });
    maxReplicas = Math.max(maxReplicas, replicas);
    if (cpu !== null) peakCpu = Math.max(peakCpu ?? 0, cpu);
    if (firstUp === null && replicas > facts[`${P}.min_replicas`]) firstUp = t;
    say(`t ${String(t).padStart(3)} s   replicas ${replicas}   cpu ${cpu ?? "?"}%   restarts ${restarts}`);
    const phase = podPhase("load-rush");
    if (phase === "Succeeded" || phase === "Failed" || t > 400) break;
    await sleep(5000);
  }
  const { result, summary } = loadResult("load-rush");
  for (const l of summary) say(l);
  kubectl(["delete", "pod", "load-rush", "--ignore-not-found", "--wait=false"]);
  say("load ended; reading the replicas again in 60 s");
  await sleep(60000);
  const after = kubectlJson(["get", "hpa", "daftar-api"]).status?.currentReplicas ?? null;
  const last = containerStats(kubectlJson(["get", "pods", "-l", "app=daftar-api"]).items);
  say(`replicas 60 s after the load: ${after}`);
  Object.assign(facts, {
    [`${P}.first_scale_up_s`]: firstUp,
    [`${P}.max_replicas`]: maxReplicas,
    [`${P}.peak_cpu_percent`]: peakCpu,
    [`${P}.total_requests`]: result.sent,
    [`${P}.failed_requests`]: result.failed,
    [`${P}.restarts_count`]: Math.max(last.restarts, ...samples.map((s) => s.restarts)),
    [`${P}.oomkilled_count`]: Math.max(last.oom, ...samples.map((s) => s.oomkilled)),
    [`${P}.replicas_after_load_60s`]: after,
    [`${P}.samples`]: samples,
  });
  writeFacts(facts);
  say("facts written: node toolkit/facts.js l22.3");
  writeResults(lines);
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
