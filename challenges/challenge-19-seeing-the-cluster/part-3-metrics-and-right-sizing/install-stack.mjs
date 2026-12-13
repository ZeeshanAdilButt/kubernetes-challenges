// install-stack.mjs: challenge 19 part 3, choose a path and measure what the stack costs.
//
//   node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs           (full path)
//   node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs --light   (light path)
//
// --light: records c19.p3.path = "light" and the node container's memory once
//   (docker stats --no-stream --format "{{.MemUsage}}" kc-c19-control-plane, in MB). Installs nothing.
// full: checks values-light.yaml gives Prometheus requests and limits; records the node memory;
//   runs helm install kps oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack --version 93.3.0
//   -n monitoring --create-namespace -f values-light.yaml --wait --timeout 10m (helm upgrade with the
//   same flags when the release is already there); waits for the Prometheus Pod to be ready; waits 60 s;
//   records the node memory again and prints both.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, helmRun, docker, waitFor, sleep, memUsageMiB } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import { prometheusProblems } from "./run.mjs";

guard(19, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const NODE = "kc-c19-control-plane";
const CHART = "oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack";
const VERSION = "93.3.0";
const light = process.argv.includes("--light");
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};

/** The node container's memory in MB (10^6 bytes), from docker stats. */
function nodeMemMb() {
  const usage = docker(["stats", "--no-stream", "--format", "{{.MemUsage}}", NODE]);
  return { mb: Math.round(memUsageMiB(usage) * 1.048576), raw: usage.trim() };
}

console.log("context guard: ok (kind-kc-c19)");

if (light) {
  const before = nodeMemMb();
  writeFacts({
    "c19.p3.path": "light",
    "c19.p3.node_mem_before_mb": before.mb,
    "c19.p3.node_mem_after_mb": undefined,
    "c19.p3.prometheus_ready": undefined,
    "c19.p3.prom_peak_working_set_mi": undefined,
  });
  console.log("path: light (nothing installed; run.mjs measure samples kubectl top only)");
  console.log(`node container memory: ${before.mb} MB (docker stats: ${before.raw})`);
  console.log("facts written: c19.p3");
  process.exit(0);
}

const valuesFile = path.join(here, "values-light.yaml");
const problems = prometheusProblems(readYaml(valuesFile) ?? {});
if (problems.length) stop(`add requests and limits for Prometheus first (values-light.yaml):\n  ${problems.join("\n  ")}`);

const before = nodeMemMb();
console.log(`node container memory before: ${before.mb} MB (docker stats: ${before.raw})`);

const exists = helmRun(["status", "kps", "-n", "monitoring"]).code === 0;
const verb = exists ? "upgrade" : "install";
if (exists) console.log("release kps is already installed: running helm upgrade with the same values (the before figure includes the stack)");
console.log(`helm ${verb} kps ${CHART} --version ${VERSION} -n monitoring ... (up to 10 minutes)`);
const started = Date.now();
const r = helmRun([verb, "kps", CHART, "--version", VERSION, "-n", "monitoring", ...(exists ? [] : ["--create-namespace"]), "-f", valuesFile, "--wait", "--timeout", "10m"]);
if (r.code !== 0) stop(`helm ${verb} failed after ${Math.round((Date.now() - started) / 1000)} s: ${(r.stderr || r.stdout).trim()}\n  look with: kubectl -n monitoring get pods (Pending: take the light path; OOMKilled Prometheus: raise its limit and write that down)`);
console.log(`helm ${verb}: done in ${Math.round((Date.now() - started) / 1000)} s`);

let ready = false;
try {
  ready = await waitFor(() => {
    const pods = kubectlJson(["get", "pods", "-n", "monitoring", "-l", "app.kubernetes.io/name=prometheus"]).items;
    return pods.some((p) => (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"));
  }, 300000, { intervalMs: 5000, showError: false });
} catch {
  ready = false;
}
console.log(`prometheus pod ready: ${ready ? "yes" : "no, after 300 s"}`);
console.log("waiting 60 s for the stack to settle");
await sleep(60000);
const after = nodeMemMb();
console.log(`node container memory after: ${after.mb} MB (docker stats: ${after.raw})`);
console.log(`the stack added about ${after.mb - before.mb} MB to the node`);

writeFacts({
  "c19.p3.path": "full",
  "c19.p3.node_mem_before_mb": before.mb,
  "c19.p3.node_mem_after_mb": after.mb,
  "c19.p3.prometheus_ready": ready,
});
console.log("facts written: c19.p3");
if (!ready) process.exit(1);
