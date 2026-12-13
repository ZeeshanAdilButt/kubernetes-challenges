// tools/registry.mjs: the local OCI registry kc-registry on 127.0.0.1:5001, for kc-c20.
// A copy of challenge 13's script; only the guard number differs. Run from the repository root:
//
//   node challenges/challenge-20-platform-patterns/tools/registry.mjs
//
// It runs the context guard first (kind-kc-c20 only), then, each step only when needed:
//   1. starts the container kc-registry from registry:3.1.2 (-d --restart=always -p 127.0.0.1:5001:5000)
//   2. connects it to the kind Docker network
//   3. writes /etc/containerd/certs.d/localhost:5001/hosts.toml into each node of kc-c20 (docker exec),
//      so containerd in a node pulls localhost:5001/... from kc-registry:5000 (kind v0.27.0 and later
//      read this folder; no containerd config patch is needed)
//   4. checks that http://127.0.0.1:5001/v2/ answers 200
// It is idempotent, and every challenge uses the same name and port, so a running registry is reused.
// Remove it at the end with: docker rm -f kc-registry

import { guard, docker, dockerRun, dockerExec, httpGet, kind, waitFor } from "../../../toolkit/kube.js";

guard(20);

const CLUSTER = "kc-c20";
const NAME = "kc-registry";
const IMAGE = "registry:3.1.2";
const HOSTS_DIR = "/etc/containerd/certs.d/localhost:5001";
const HOSTS_TOML = '[host."http://kc-registry:5000"]\n';

// 1. The container.
const state = dockerRun(["inspect", "-f", "{{.State.Running}} {{.Config.Image}}", NAME]);
if (state.code !== 0) {
  docker(["run", "-d", "--restart=always", "-p", "127.0.0.1:5001:5000", "--name", NAME, IMAGE]);
  console.log(`registry: started ${NAME} from ${IMAGE}`);
} else {
  const [running, image] = state.stdout.trim().split(" ");
  if (image !== IMAGE) console.log(`registry: note: ${NAME} runs ${image}, not ${IMAGE}; it is reused as it is`);
  if (running !== "true") {
    docker(["start", NAME]);
    console.log(`registry: started the stopped ${NAME}`);
  } else {
    console.log(`registry: ${NAME} already runs`);
  }
}

// 2. The kind network.
const nets = JSON.parse(docker(["inspect", "-f", "{{json .NetworkSettings.Networks}}", NAME]) || "{}");
if (!Object.hasOwn(nets ?? {}, "kind")) {
  docker(["network", "connect", "kind", NAME]);
  console.log(`registry: connected ${NAME} to the kind network`);
}

// 3. hosts.toml in every node of kc-c20.
const nodes = kind(["get", "nodes", "--name", CLUSTER]).split("\n").map((s) => s.trim()).filter(Boolean);
if (nodes.length === 0) throw new Error(`no nodes found for ${CLUSTER}: node toolkit/cluster.mjs create ${CLUSTER}`);
for (const node of nodes) {
  dockerExec(node, ["mkdir", "-p", HOSTS_DIR]);
  dockerExec(node, ["sh", "-c", `cat > ${HOSTS_DIR}/hosts.toml`], { input: HOSTS_TOML });
}

// 4. The registry answers.
await waitFor(async () => {
  const res = await httpGet("http://127.0.0.1:5001/v2/", { timeoutMs: 2000 });
  return res.status === 200;
}, 20000, { message: "registry: http://127.0.0.1:5001/v2/ did not answer 200 within 20 s (is port 5001 taken by something else?)" });

console.log(`registry: localhost:5001 ready for ${CLUSTER} (${nodes.length} ${nodes.length === 1 ? "node" : "nodes"})`);
