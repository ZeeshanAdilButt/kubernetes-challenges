// Lab 22.3: measure one copy of daftar-api under steady load, so you size it from numbers.
//
//   node challenges/lab-22-3-right-size-and-autoscale/measure.mjs
//
// 1. The context guard (kind-kc-c22 only); kubectl top nodes must answer.
// 2. A fixed Deployment daftar-api-measure (1 replica, roomy limits) and its Service.
// 3. A Pod load-measure sends GET /burn?ms=20 at 10 a second for 180 s.
// 4. Every 15 s (metrics-server's resolution) reads kubectl top pod.
// 5. Prints the highest working set and the 95th percentile of CPU (nearest rank), deletes what
//    it made and writes l22.3.measured_peak_mem_mi, l22.3.measured_p95_cpu_m,
//    l22.3.measure_samples and l22.3.measure_rate_per_s.

import { guard, kubectl, sleep } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { LAB, MODULE, applyObject, ensureLoadScript, loadPod, metricsReady, p95, podPhase, topPods } from "./run.mjs";

guard(MODULE, { quiet: true });
console.log("context kind-kc-c22: ok");
if (!metricsReady()) {
  console.log("metrics-server is not ready: run install-metrics-server.mjs and wait a minute");
  process.exit(1);
}

const RATE = 10;
const SECONDS = 180;
const labels = { app: "daftar-api-measure", "kc.lab": LAB };

applyObject({
  apiVersion: "apps/v1",
  kind: "Deployment",
  metadata: { name: "daftar-api-measure", labels },
  spec: {
    replicas: 1,
    selector: { matchLabels: { app: "daftar-api-measure" } },
    template: {
      metadata: { labels },
      spec: {
        containers: [{
          name: "daftar-api",
          image: "daftar-api:1.0.0",
          imagePullPolicy: "IfNotPresent",
          ports: [{ containerPort: 8080 }],
          readinessProbe: { httpGet: { path: "/ready", port: 8080 }, periodSeconds: 2 },
          resources: { requests: { cpu: "100m", memory: "128Mi" }, limits: { cpu: "1", memory: "512Mi" } },
        }],
      },
    },
  },
});
applyObject({
  apiVersion: "v1",
  kind: "Service",
  metadata: { name: "daftar-api-measure", labels },
  spec: { selector: { app: "daftar-api-measure" }, ports: [{ port: 8080, targetPort: 8080 }] },
});
kubectl(["rollout", "status", "deployment/daftar-api-measure", "--timeout=120s"]);

ensureLoadScript();
kubectl(["delete", "pod", "load-measure", "--ignore-not-found", "--wait=true"]);
applyObject(loadPod("load-measure", "http://daftar-api-measure:8080/burn?ms=20", RATE, SECONDS));
console.log(`measuring one copy under steady load for ${SECONDS} s, a sample every 15 s`);

const started = Date.now();
const samples = [];
try {
  for (;;) {
    await sleep(15000);
    const t = Math.round((Date.now() - started) / 1000);
    const top = topPods("app=daftar-api-measure")[0];
    if (top) {
      samples.push({ t_s: t, cpu_m: top.cpuM, mem_mi: top.memMi });
      console.log(`t ${String(t).padStart(3)} s   cpu ${top.cpuM}m   memory ${top.memMi}Mi`);
    }
    const phase = podPhase("load-measure");
    if (phase === "Succeeded" || phase === "Failed" || t > SECONDS + 120) break;
  }
} finally {
  kubectl(["delete", "pod", "load-measure", "--ignore-not-found", "--wait=false"]);
  kubectl(["delete", "deployment,service", "daftar-api-measure", "--ignore-not-found", "--wait=false"]);
}

if (samples.length === 0) {
  console.log("no sample from kubectl top: is metrics-server ready? Run this script again");
  process.exit(1);
}
const peak = Math.max(...samples.map((s) => s.mem_mi));
const cpu95 = p95(samples.map((s) => s.cpu_m));
console.log(`highest working set: ${peak} Mi`);
console.log(`CPU 95th percentile: ${cpu95} m`);
writeFacts({
  [`l${LAB}.measured_peak_mem_mi`]: peak,
  [`l${LAB}.measured_p95_cpu_m`]: cpu95,
  [`l${LAB}.measure_samples`]: samples,
  [`l${LAB}.measure_rate_per_s`]: RATE,
});
console.log("facts written: node toolkit/facts.js l22.3.measured");
