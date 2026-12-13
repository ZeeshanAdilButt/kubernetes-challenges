// run.mjs: challenge 6 part 1, the export against the starter settings (the control) and against yours.
//
//   node challenges/challenge-6-resources/part-1-oomkilled/run.mjs [--record]
//
// 1. Applies control.yaml (Deployment daftar-api-control, the starter settings), sends
//    GET /alloc?mb=160 to it and waits up to 60 s for its restart count to rise; reads the reason,
//    the exit code, the restart count and the QoS class.
// 2. Reads the memory limit and request of your live Deployment daftar-api and its Pod, sends the same
//    request, waits 30 s and reads how often your container restarted and its QoS class.
// 3. Deletes daftar-api-control and writes the c6.p1 facts. With --record, writes results.md.
// Memory facts named _mb are in MiB, the Mi of the manifests.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, waitFor, sleep, parseMemBytes } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readyPod, sendAlloc } from "./alloc.mjs";

guard(6, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes("--record");
const ALLOC_MB = 160;
const lines = [];
const say = (s = "") => {
  console.log(s);
  lines.push(s);
};
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};
const mib = (q) => (q ? Math.round(parseMemBytes(q) / 1024 ** 2) : null);

function containerStatus(podName) {
  const pod = kubectlJson(["get", "pod", podName]);
  const cs = (pod.status?.containerStatuses ?? []).find((c) => c.name === "daftar-api") ?? {};
  return { pod, restarts: cs.restartCount ?? 0, last: cs.lastState?.terminated ?? null, qos: pod.status?.qosClass ?? null };
}

say("context kind-kc-c6: ok");

// 1. The control.
say("");
say("control: daftar-api-control (memory limit 128Mi, no memory request)");
kubectl(["apply", "-f", path.join(here, "control.yaml")]);
kubectl(["rollout", "status", "deployment/daftar-api-control", "--timeout=120s"]);
const controlPod = await readyPod("daftar-api-control");
const controlBefore = containerStatus(controlPod).restarts;
say(`GET /alloc?mb=${ALLOC_MB} on ${controlPod}`);
const controlAnswer = await sendAlloc(controlPod, ALLOC_MB);
say(controlAnswer.cut ? "connection cut before an answer" : `answer ${controlAnswer.status}`);
let control;
try {
  control = await waitFor(() => {
    const s = containerStatus(controlPod);
    return s.restarts > controlBefore && s.last ? s : null;
  }, 60000, { intervalMs: 2000, message: "the control's restart count did not rise within 60 s" });
} catch (err) {
  control = containerStatus(controlPod);
  say(`control: ${err.message}`);
}
say(`control: reason ${control.last?.reason ?? "none"}   exit code ${control.last?.exitCode ?? "none"}   restarts ${control.restarts}   QoS ${control.qos}`);

// 2. Yours.
say("");
const live = kubectlRun(["get", "deployment", "daftar-api", "-o", "json"]);
if (live.code !== 0) stop("Deployment daftar-api not found: apply your fixed file first: kubectl apply -f challenges/challenge-6-resources/part-1-oomkilled/deployment.yaml");
const deploy = JSON.parse(live.stdout);
const res = (deploy.spec.template.spec.containers.find((c) => c.name === "daftar-api") ?? {}).resources ?? {};
say(`yours: daftar-api (Deployment: memory limit ${res.limits?.memory ?? "none"}, memory request ${res.requests?.memory ?? "none"})`);
kubectl(["rollout", "status", "deployment/daftar-api", "--timeout=120s"]);
const yoursPod = await readyPod("daftar-api");
const yoursStart = containerStatus(yoursPod);
// The Pod holds the values the kubelet enforces: with no memory request written, the
// API server copied the limit into the request when it created the Pod.
const podRes = (yoursStart.pod.spec.containers.find((c) => c.name === "daftar-api") ?? {}).resources ?? {};
const yoursLimit = mib(podRes.limits?.memory);
const yoursRequest = mib(podRes.requests?.memory);
say(`yours: Pod ${yoursPod}: memory limit ${podRes.limits?.memory ?? "none"}, memory request ${podRes.requests?.memory ?? "none"}`);
const yoursBefore = yoursStart.restarts;
say(`GET /alloc?mb=${ALLOC_MB} on ${yoursPod}`);
const yoursAnswer = await sendAlloc(yoursPod, ALLOC_MB);
say(yoursAnswer.cut ? "connection cut before an answer" : `answer ${yoursAnswer.status}`);
await sleep(30000);
const yours = containerStatus(yoursPod);
const yoursRestarts = yours.restarts - yoursBefore;
say(`yours: restarts in 30 s ${yoursRestarts}${yours.last ? `   last reason ${yours.last.reason}` : ""}   QoS ${yours.qos}`);

// 3. Clean up and write.
kubectl(["delete", "deployment", "daftar-api-control", "--ignore-not-found", "--wait=false"]);
writeFacts({
  "c6.p1.alloc_mb": ALLOC_MB,
  "c6.p1.control_reason": control.last?.reason ?? null,
  "c6.p1.control_exit_code": control.last?.exitCode ?? null,
  "c6.p1.control_restart_count": control.restarts,
  "c6.p1.control_qos_class": control.qos,
  "c6.p1.yours_mem_limit_mb": yoursLimit,
  "c6.p1.yours_mem_request_mb": yoursRequest,
  "c6.p1.yours_restart_count": yoursRestarts,
  "c6.p1.yours_qos_class": yours.qos,
});
say("");
say("facts written: c6.p1 (node toolkit/facts.js c6.p1)");

if (record) {
  const body = [
    "# Results: challenge 6 part 1",
    "",
    `Recorded by run.mjs on ${new Date().toISOString()}.`,
    "",
    "```",
    "$ node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), body);
  console.log("results.md written");
}
