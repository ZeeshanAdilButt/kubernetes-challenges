// run.mjs: challenge 6 part 3, load the api inside the cluster and record what the HPA does.
//
//   node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs [--record]
//
// 1. Checks metrics-server is ready and the HPA daftar-api reports a current CPU value
//    (else stops with the failure chapter 7.4 shows); records the live CPU request.
// 2. Makes the ConfigMap load-script from toolkit/load.js and a Pod load that runs
//    node /load/load.js http://daftar-api:8080/burn?ms=50 --rate 10 --seconds 180.
// 3. Every 5 s reads the HPA's current replicas and CPU percent. When the load Pod ends, deletes it
//    and keeps reading until the replicas are back at 1 or 420 s have passed.
// 4. Writes the c6.p3 facts. With --record, writes results.md and chart.svg.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, waitFor, sleep, parseCpuMillis } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

guard(6, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const loadJs = path.resolve(here, "..", "..", "..", "toolkit", "load.js");
const record = process.argv.includes("--record");
const LOAD_SECONDS = 180;
const SAMPLE_MS = 5000;
const SCALE_DOWN_WAIT_S = 420;
const INSTALL = "node challenges/challenge-6-resources/part-3-autoscaler-under-load/install-metrics-server.mjs";
const lines = [];
const say = (s = "") => {
  console.log(s);
  lines.push(s);
};
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};

say("context kind-kc-c6: ok");

// 1. Can the HPA see?
const ms = kubectlRun(["get", "deployment", "metrics-server", "-n", "kube-system", "-o", "json"]);
const msReady = ms.code === 0 && (JSON.parse(ms.stdout).status?.availableReplicas ?? 0) >= 1;
const top = kubectlRun(["top", "pods"]);
if (!msReady || top.code !== 0) {
  stop(`metrics-server is not ready, so kubectl top says ${JSON.stringify((top.stderr || top.stdout).trim().split("\n")[0] || "error: Metrics API not available")} and the HPA target stays <unknown>: run ${INSTALL} first`);
}
const live = kubectlRun(["get", "deployment", "daftar-api", "-o", "json"]);
if (live.code !== 0) stop("Deployment daftar-api not found: kubectl apply -f challenges/challenge-6-resources/part-3-autoscaler-under-load/");
const res = (JSON.parse(live.stdout).spec.template.spec.containers.find((c) => c.name === "daftar-api") ?? {}).resources ?? {};
if (!res.requests?.cpu) {
  stop("no CPU request on the daftar-api container, so the HPA says: failed to get cpu utilization: missing request for cpu. Add cpu: 100m under requests and cpu: 500m under limits in deployment.yaml, apply it, then run again");
}
const cpuRequestM = parseCpuMillis(res.requests.cpu);
say(`daftar-api: CPU request ${cpuRequestM}m, CPU limit ${res.limits?.cpu ?? "none"}`);
kubectl(["rollout", "status", "deployment/daftar-api", "--timeout=120s"]);

function readHpa() {
  const h = kubectlJson(["get", "hpa", "daftar-api"]);
  const cur = (h.status?.currentMetrics ?? []).find((m) => m.type === "Resource" && m.resource?.name === "cpu");
  return {
    hpa: h,
    replicas: h.status?.currentReplicas ?? null,
    cpu: typeof cur?.resource?.current?.averageUtilization === "number" ? cur.resource.current.averageUtilization : null,
  };
}

let first;
try {
  first = await waitFor(() => {
    const r = readHpa();
    return r.cpu !== null ? r : null;
  }, 90000, { intervalMs: 5000, message: "the HPA reported no current CPU value within 90 s" });
} catch (err) {
  stop(`${err.message}: read kubectl describe hpa daftar-api. If it says the Metrics API is not available, run ${INSTALL}; if it says missing request for cpu, fix deployment.yaml and apply it`);
}
const targetPercent = first.hpa.spec?.metrics?.[0]?.resource?.target?.averageUtilization ?? null;
say(`hpa daftar-api: ${first.replicas} replica(s), cpu ${first.cpu}% of request, target ${targetPercent}%, min ${first.hpa.spec.minReplicas}, max ${first.hpa.spec.maxReplicas}`);

// 2. The load Pod.
const configMap = kubectl(["create", "configmap", "load-script", `--from-file=load.js=${loadJs}`, "--dry-run=client", "-o", "json"]);
kubectl(["apply", "-f", "-"], { input: configMap });
kubectl(["delete", "pod", "load", "--ignore-not-found", "--wait=true"]);
const LOAD_POD = {
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "load", labels: { app: "load", "kc.challenge": "6" } },
  spec: {
    restartPolicy: "Never",
    containers: [
      {
        name: "load",
        image: "daftar-api:1.0.0",
        imagePullPolicy: "IfNotPresent",
        command: ["node", "/load/load.js", "http://daftar-api:8080/burn?ms=50", "--rate", "10", "--seconds", String(LOAD_SECONDS)],
        resources: { requests: { cpu: "100m", memory: "64Mi" }, limits: { cpu: "500m", memory: "128Mi" } },
        volumeMounts: [{ name: "load", mountPath: "/load", readOnly: true }],
      },
    ],
    volumes: [{ name: "load", configMap: { name: "load-script" } }],
  },
};
kubectl(["apply", "-f", "-"], { input: JSON.stringify(LOAD_POD) });
await waitFor(() => {
  const p = kubectlJson(["get", "pod", "load"]);
  return ["Running", "Succeeded", "Failed"].includes(p.status?.phase);
}, 60000, { intervalMs: 1000, message: "the load Pod did not start within 60 s: read kubectl describe pod load" });
const t0 = Date.now();
say(`load: GET http://daftar-api:8080/burn?ms=50 at 10 a second for ${LOAD_SECONDS} s, from the Pod load`);
say("");
say("   t_s  replicas  cpu_percent");

// 3. Sample.
const samples = [];
const sample = (phase) => {
  const r = readHpa();
  const s = { t_s: Math.round((Date.now() - t0) / 1000), replicas: r.replicas, cpu_percent: r.cpu };
  samples.push(s);
  say(`${String(s.t_s).padStart(6)}  ${String(s.replicas).padStart(8)}  ${String(s.cpu_percent ?? "unknown").padStart(11)}   ${phase}`);
  return s;
};

let loadEndS = null;
for (;;) {
  sample("load");
  const p = kubectlJson(["get", "pod", "load"]);
  if (["Succeeded", "Failed"].includes(p.status?.phase)) {
    loadEndS = Math.round((Date.now() - t0) / 1000);
    break;
  }
  if (Date.now() - t0 > (LOAD_SECONDS + 120) * 1000) {
    loadEndS = Math.round((Date.now() - t0) / 1000);
    say("the load Pod is still running 120 s after its end: stopping it");
    break;
  }
  await sleep(SAMPLE_MS);
}
const loadLog = kubectlRun(["logs", "load"]).stdout.trim().split("\n");
const resultLine = loadLog.find((l) => l.startsWith("result ")) ?? "";
const sentLine = loadLog.find((l) => l.startsWith("sent ")) ?? "";
kubectl(["delete", "pod", "load", "--ignore-not-found", "--wait=false"]);
say(`load ended at ${loadEndS} s${sentLine ? `: ${sentLine}` : ""}`);

let scaleDownS = null;
const downDeadline = Date.now() + SCALE_DOWN_WAIT_S * 1000;
while (Date.now() < downDeadline) {
  await sleep(SAMPLE_MS);
  const s = sample("after");
  if (s.replicas === 1) {
    scaleDownS = s.t_s - loadEndS;
    break;
  }
}
if (scaleDownS === null) say(`still above 1 replica ${SCALE_DOWN_WAIT_S} s after the load: the documented scale-down window is 300 s, so the facts keep scale_down_s as null`);

const up = samples.find((s) => (s.replicas ?? 0) > 1);
const firstScaleUpS = up ? up.t_s : null;
const maxReplicas = Math.max(...samples.map((s) => s.replicas ?? 0));
const peakCpu = Math.max(...samples.map((s) => s.cpu_percent ?? 0));
say("");
say(`first scale-up at ${firstScaleUpS ?? "none"} s, most replicas ${maxReplicas}, peak cpu ${peakCpu}%, back to 1 replica ${scaleDownS === null ? "not within the wait" : `${scaleDownS} s after the load`}`);

// 4. Facts.
writeFacts({
  "c6.p3.cpu_request_m": cpuRequestM,
  "c6.p3.target_percent": targetPercent,
  "c6.p3.first_scale_up_s": firstScaleUpS,
  "c6.p3.max_replicas": maxReplicas,
  "c6.p3.peak_cpu_percent": peakCpu,
  "c6.p3.scale_down_s": scaleDownS,
  "c6.p3.samples": samples,
});
say("facts written: c6.p3 (node toolkit/facts.js c6.p3)");

function chart(points, endS) {
  const W = 720;
  const H = 320;
  const L = 56;
  const R = 56;
  const T = 30;
  const B = 44;
  const tMax = Math.max(60, ...points.map((p) => p.t_s));
  const cpuMax = Math.max(100, ...points.map((p) => p.cpu_percent ?? 0));
  const x = (t) => (L + (t / tMax) * (W - L - R)).toFixed(1);
  const yR = (r) => (H - B - (r / 5) * (H - T - B)).toFixed(1);
  const yC = (c) => (H - B - (c / cpuMax) * (H - T - B)).toFixed(1);
  const rep = points.map((p) => `${x(p.t_s)},${yR(p.replicas ?? 0)}`).join(" ");
  const cpu = points.filter((p) => p.cpu_percent !== null).map((p) => `${x(p.t_s)},${yC(p.cpu_percent)}`).join(" ");
  const ticks = [0, 1, 2, 3, 4, 5].map((r) => `<text x="${L - 8}" y="${yR(r)}" text-anchor="end" dominant-baseline="middle">${r}</text>`).join("");
  const cpuTicks = [0, 0.5, 1].map((f) => `<text x="${W - R + 8}" y="${yC(cpuMax * f)}" dominant-baseline="middle">${Math.round(cpuMax * f)}%</text>`).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="sans-serif" font-size="12">`,
    `<rect width="${W}" height="${H}" fill="#ffffff"/>`,
    `<text x="${L}" y="18" font-size="14">Challenge 6 part 3: HPA replicas and CPU percent of request over time</text>`,
    `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#888"/>`,
    `<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#888"/>`,
    `<line x1="${x(endS)}" y1="${T}" x2="${x(endS)}" y2="${H - B}" stroke="#999" stroke-dasharray="4 4"/>`,
    `<text x="${x(endS)}" y="${T - 4}" text-anchor="middle" fill="#555">load ends</text>`,
    `<line x1="${L}" y1="${yC(50)}" x2="${W - R}" y2="${yC(50)}" stroke="#d08c2c" stroke-opacity="0.4"/>`,
    ticks,
    cpuTicks,
    `<polyline points="${cpu}" fill="none" stroke="#d08c2c" stroke-width="2"/>`,
    `<polyline points="${rep}" fill="none" stroke="#2c6fd0" stroke-width="2.5"/>`,
    `<text x="${(W / 2).toFixed(0)}" y="${H - 10}" text-anchor="middle">seconds since the load started</text>`,
    `<text x="${L}" y="${H - B + 16}" fill="#2c6fd0">replicas (left)</text>`,
    `<text x="${W - R}" y="${H - B + 16}" text-anchor="end" fill="#d08c2c">CPU percent, target 50% (right)</text>`,
    "</svg>",
    "",
  ].join("\n");
}

if (record) {
  fs.writeFileSync(path.join(here, "chart.svg"), chart(samples, loadEndS));
  const body = [
    "# Results: challenge 6 part 3",
    "",
    `Recorded by run.mjs on ${new Date().toISOString()}. The chart is in chart.svg.`,
    "",
    "```",
    "$ node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record",
    ...lines,
    "```",
    "",
    ...(resultLine ? ["The load Pod's last line:", "", "```", resultLine, "```", ""] : []),
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), body);
  console.log("results.md and chart.svg written");
}
