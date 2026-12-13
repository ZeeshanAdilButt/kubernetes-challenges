// tools/registry.mjs: the local registry kc-registry on 127.0.0.1:5001, wired into kc-c13.
//
//   node challenges/challenge-13-helm-in-depth/tools/registry.mjs
//
// Follows the kind local registry guide: it starts the container kc-registry from
// registry:3.1.2 (unless it runs), connects it to the kind network (unless connected), and
// writes /etc/containerd/certs.d/localhost:5001/hosts.toml into every node of kc-c13 so the
// nodes pull localhost:5001/... from http://kc-registry:5000. kind v0.27.0 and later need no
// containerd config patch for this. Idempotent: run it as often as you like. The capstone's
// tools/registry.mjs uses the same container name and port, so it reuses a running registry.
// Remove it at the end with: docker rm -f kc-registry

import { docker, dockerExec, dockerRun, guard, httpGet, waitFor } from "../../../toolkit/kube.js";

guard(13);

const CLUSTER = "kc-c13";
const NAME = "kc-registry";
const IMAGE = "registry:3.1.2";
const HOSTS_DIR = "/etc/containerd/certs.d/localhost:5001";
const HOSTS_TOML = '[host."http://kc-registry:5000"]\n';

const state = dockerRun(["inspect", "-f", "{{.State.Running}}", NAME]);
if (state.code !== 0) {
  docker(["run", "-d", "--restart=always", "-p", "127.0.0.1:5001:5000", "--network", "bridge", "--name", NAME, IMAGE]);
  console.log(`registry: started ${NAME} from ${IMAGE}`);
} else if (state.stdout.trim() !== "true") {
  docker(["start", NAME]);
  console.log(`registry: started the existing ${NAME}`);
} else {
  console.log(`registry: ${NAME} is already running`);
}

const networks = JSON.parse(docker(["inspect", "-f", "{{json .NetworkSettings.Networks}}", NAME]) || "{}");
if (!networks || !networks.kind) {
  docker(["network", "connect", "kind", NAME]);
  console.log(`registry: connected ${NAME} to the kind network`);
}

const nodes = docker(["ps", "--filter", `label=io.x-k8s.kind.cluster=${CLUSTER}`, "--format", "{{.Names}}"]).split("\n").map((s) => s.trim()).filter(Boolean).sort();
if (nodes.length === 0) {
  console.error(`registry: no running node of ${CLUSTER}: create it first with node toolkit/cluster.mjs create ${CLUSTER}`);
  process.exit(1);
}
for (const node of nodes) {
  dockerExec(node, ["mkdir", "-p", HOSTS_DIR]);
  dockerExec(node, ["sh", "-c", `cat > ${HOSTS_DIR}/hosts.toml`], { input: HOSTS_TOML });
}

await waitFor(async () => (await httpGet("http://127.0.0.1:5001/v2/", { timeoutMs: 2000 })).status === 200, 30000, {
  message: "registry: http://127.0.0.1:5001/v2/ did not answer 200 within 30 s; is port 5001 taken by something else?",
});
console.log(`registry: localhost:5001 ready for ${CLUSTER} (${nodes.length} node${nodes.length === 1 ? "" : "s"})`);
