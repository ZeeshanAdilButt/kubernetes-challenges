// tools/install-metrics-server.mjs: install metrics-server v0.9.1 into kc-c14 and wait until kubectl top answers.
// Challenge 6 part 3's script, with this challenge's guard.
//
//   node challenges/challenge-14-capstone/tools/install-metrics-server.mjs
//
// 1. Applies metrics-server/components-v0.9.1.yaml, the release manifest kept in this folder.
// 2. Adds --kubelet-insecure-tls to the container's arguments with a JSON patch, unless it is
//    there already. kind's kubelets have no certificate signed by the cluster, so metrics-server
//    needs it on kind. Never copy that flag to a real cluster.
// 3. Waits for the rollout, then polls kubectl top nodes every 5 s for up to 120 s.
// Safe to run again: the patch is skipped when the flag is present.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, waitFor } from "../../../toolkit/kube.js";

guard(14, { quiet: true });
console.log("context kind-kc-c14: ok");

const here = path.dirname(fileURLToPath(import.meta.url));
const FLAG = "--kubelet-insecure-tls";

const MANIFEST = path.join(here, "metrics-server", "components-v0.9.1.yaml");
if (!fs.existsSync(MANIFEST)) {
  console.error("tools/metrics-server/components-v0.9.1.yaml is missing: it is the unchanged release file of metrics-server v0.9.1 (https://github.com/kubernetes-sigs/metrics-server/releases/tag/v0.9.1, components.yaml)");
  process.exit(1);
}
console.log("applying metrics-server/components-v0.9.1.yaml");
kubectl(["apply", "-f", MANIFEST]);

const deploy = kubectlJson(["get", "deployment", "metrics-server", "-n", "kube-system"]);
const args = deploy.spec.template.spec.containers[0].args ?? [];
if (args.includes(FLAG)) {
  console.log(`${FLAG} is already in the arguments`);
} else {
  kubectl(["patch", "deployment", "metrics-server", "-n", "kube-system", "--type=json", "-p", JSON.stringify([{ op: "add", path: "/spec/template/spec/containers/0/args/-", value: FLAG }])]);
  console.log(`added ${FLAG} to the arguments (kind only)`);
}

kubectl(["-n", "kube-system", "rollout", "status", "deployment/metrics-server", "--timeout=180s"]);
console.log("metrics-server is rolled out; waiting for kubectl top nodes");

const started = Date.now();
let last = "";
try {
  const out = await waitFor(() => {
    const r = kubectlRun(["top", "nodes"]);
    last = (r.stderr || r.stdout).trim().split("\n")[0] ?? "";
    return r.code === 0 ? r.stdout.trim() : null;
  }, 120000, { intervalMs: 5000, showError: false });
  console.log(`kubectl top nodes answered after ${Math.round((Date.now() - started) / 1000)} s`);
  console.log(out);
} catch {
  console.error(`kubectl top nodes gave no answer within 120 s (last: ${last}). Check kubectl -n kube-system get pods and the metrics-server logs, then run this script again.`);
  process.exit(1);
}
