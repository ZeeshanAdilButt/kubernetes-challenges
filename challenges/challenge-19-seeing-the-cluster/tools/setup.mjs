// tools/setup.mjs: challenge 19, the shared start for all three parts.
//
//   node challenges/challenge-19-seeing-the-cluster/tools/setup.mjs
//
// 1. The context guard (kind-kc-c19 only).
// 2. metrics-server v0.9.1: applies the release manifest (tools/metrics-server-v0.9.1.yaml when it
//    is in this folder, else the pinned release URL below), adds --kubelet-insecure-tls to the
//    container args once (kind's kubelet serves a self-signed certificate: for testing only),
//    and waits for the rollout.
// 3. Applies apps.yaml (Namespace kapra, daftar-api, daftar-report, daftar-batch) and waits until daftar-api is Available (one ready copy).
// 4. Polls `kubectl top nodes` every 5 s for up to 120 s and prints when it first answers.
// Run it again at any time: every step is safe to repeat.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, dockerExec, waitFor } from "../../../toolkit/kube.js";

guard(19, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const NODE = "kc-c19-control-plane";
const METRICS_SERVER_URL = "https://github.com/kubernetes-sigs/metrics-server/releases/download/v0.9.1/components.yaml";
const METRICS_SERVER_FILE = path.join(here, "metrics-server-v0.9.1.yaml");
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};

console.log("context guard: ok (kind-kc-c19)");

// The image must be in the node before apps.yaml can start (imagePullPolicy: IfNotPresent, no registry).
const images = dockerExec(NODE, ["crictl", "images", "-o", "json"], { allowFail: true });
if (images.code === 0) {
  let tags = [];
  try { tags = JSON.parse(images.stdout).images.flatMap((i) => i.repoTags ?? []); } catch { tags = []; }
  if (!tags.some((t) => /(^|\/)daftar-api:1\.0\.0$/.test(t))) {
    stop("daftar-api:1.0.0 is not in the node yet. Run:\n  docker build -t daftar-api:1.0.0 apps/daftar-api\n  kind load docker-image daftar-api:1.0.0 --name kc-c19");
  }
}

// metrics-server
const source = fs.existsSync(METRICS_SERVER_FILE) ? METRICS_SERVER_FILE : METRICS_SERVER_URL;
console.log(`metrics-server v0.9.1: applying ${source === METRICS_SERVER_FILE ? "tools/metrics-server-v0.9.1.yaml" : source}`);
kubectl(["apply", "-f", source]);
const ms = kubectlJson(["get", "deployment", "metrics-server", "-n", "kube-system"]);
const args = ms.spec.template.spec.containers[0].args ?? [];
if (!args.includes("--kubelet-insecure-tls")) {
  const patch = [{ op: "add", path: "/spec/template/spec/containers/0/args/-", value: "--kubelet-insecure-tls" }];
  kubectl(["-n", "kube-system", "patch", "deployment", "metrics-server", "--type=json", "-p", JSON.stringify(patch)]);
  console.log("metrics-server: added --kubelet-insecure-tls (kind only, for testing)");
} else {
  console.log("metrics-server: --kubelet-insecure-tls already set");
}
kubectl(["-n", "kube-system", "rollout", "status", "deployment/metrics-server", "--timeout=180s"]);
console.log("metrics-server: rolled out");

// The apps
kubectl(["apply", "-f", path.join(here, "..", "apps.yaml")]);
console.log("apps.yaml applied: Namespace kapra, Deployments daftar-api, daftar-report, daftar-batch");
// One ready copy is enough (the Deployment is Available). On a node with 2 CPUs the second copy can stay Pending.
const rollout = kubectlRun(["-n", "kapra", "wait", "--for=condition=Available", "deployment/daftar-api", "--timeout=180s"]);
if (rollout.code !== 0) stop(`daftar-api did not become available within 180 s: ${(rollout.stderr || rollout.stdout).trim()}\n  look with: kubectl get pods -n kapra and kubectl describe pod -n kapra -l app=daftar-api`);
const api = kubectlJson(["-n", "kapra", "get", "deployment", "daftar-api"]);
const apiReady = api.status?.readyReplicas ?? 0;
const apiWanted = api.spec?.replicas ?? 0;
console.log(`daftar-api: ${apiReady} of ${apiWanted} ready`);
if (apiReady < apiWanted) console.log("  note: a copy of daftar-api is Pending, most likely because the node has too few CPUs (the lab needs 3 or more). Part 1 still works. Take the light path of part 3.");

// kubectl top nodes
const started = Date.now();
try {
  await waitFor(() => kubectlRun(["top", "nodes"]).code === 0, 120000, { intervalMs: 5000, showError: false, message: "kubectl top nodes gave no answer within 120 s" });
  console.log(`kubectl top nodes: answers after ${Math.round((Date.now() - started) / 1000)} s`);
} catch (err) {
  stop(`${err.message}: wait a minute and run kubectl top nodes, or kubectl -n kube-system logs deployment/metrics-server`);
}
console.log("daftar-report (restarting) and daftar-batch (Pending) are broken on purpose: part 1 finds out why");
