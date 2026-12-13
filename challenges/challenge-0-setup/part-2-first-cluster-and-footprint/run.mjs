// Challenge 0, part 2: measure the memory of one idle kind node.
//
//   node challenges/challenge-0-setup/part-2-first-cluster-and-footprint/run.mjs
//
// 1. The context guard. On a refusal it records c0.p2.guard_refused and exits 1; writing
//    facts.json is the only thing it does then.
// 2. Checks that your guess in prediction.json is a number and is committed.
// 3. Waits for the node and the kube-system Pods, settles 30 s, then samples
//    docker stats three times, 10 s apart, and writes the median.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard, GuardError, kubectl, kubectlJson, docker, memUsageMiB, median, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const NODE = "kc-c0-control-plane";

function stop(message) {
  console.error(message);
  process.exit(1);
}

// 1. The guard comes first: nothing below runs on the wrong context.
try {
  guard(0);
} catch (err) {
  if (!(err instanceof GuardError)) throw err;
  console.error(err.message);
  if (err.expected) {
    writeFacts({ "c0.p2.guard_refused": true, "c0.p2.guard_refused_context": err.current || "none" });
    console.log("recorded c0.p2.guard_refused = true");
  }
  process.exit(1);
}

// 2. The guess must be a number, and committed before the measurement.
let guess;
try {
  guess = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8")).node_mem_mb_guess;
} catch (err) {
  stop(`prediction.json cannot be read (${err.message}); it holds { "node_mem_mb_guess": <your guess in MB> }`);
}
if (typeof guess !== "number" || !(guess > 0)) stop("write your guess in MB in prediction.json (node_mem_mb_guess), commit it, then run this again");
const git = (args) => spawnSync("git", args, { cwd: here, encoding: "utf8" });
const log = git(["log", "-1", "--format=%h", "--", "prediction.json"]);
if (log.status !== 0 || !log.stdout.trim()) stop("commit prediction.json before you measure:\n  git add challenges/challenge-0-setup/part-2-first-cluster-and-footprint/prediction.json\n  git commit -m \"Challenge 0: my memory guess\"");
if (git(["diff", "--quiet", "HEAD", "--", "prediction.json"]).status !== 0) stop("prediction.json has a change that is not committed: commit your guess first, then measure");

// 3. Wait for the cluster to be up.
process.stdout.write("waiting for the node and the kube-system Pods to be Ready ... ");
kubectl(["wait", "--for=condition=Ready", "nodes", "--all", "--timeout=180s"]);
kubectl(["wait", "--for=condition=Ready", "pods", "--all", "-n", "kube-system", "--timeout=180s"]);
console.log("ok");

console.log("settling for 30 s");
await sleep(30000);

// 4. Three samples, 10 s apart.
const samples = [];
for (let i = 1; i <= 3; i += 1) {
  const usage = docker(["stats", "--no-stream", "--format", "{{.MemUsage}}", NODE]);
  const mib = memUsageMiB(usage);
  samples.push(mib);
  console.log(`sample ${i} of 3: ${NODE} ${mib} MiB`);
  if (i < 3) await sleep(10000);
}

// 5. What the cluster says about itself.
const nodeCount = kubectlJson(["get", "nodes"]).items.length;
const serverVersion = kubectlJson(["version"]).serverVersion?.gitVersion ?? null;

// 6. The facts.
const nodeMem = median(samples);
writeFacts({
  "c0.p2.node_mem_mb": nodeMem,
  "c0.p2.node_mem_samples_mb": samples,
  "c0.p2.node_count": nodeCount,
  "c0.p2.k8s_server_version": serverVersion,
});
console.log(`c0.p2.node_mem_mb = ${nodeMem}   your guess: ${guess}`);
console.log("wrote 4 facts to facts.json");
