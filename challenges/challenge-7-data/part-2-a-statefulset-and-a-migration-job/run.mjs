// Challenge 7 part 2: a StatefulSet and a migration Job.
//
//   node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs [--record]
//
// Runs a control copy of the starter SQL twice (on its own table products_control), then your
// migration-sql twice, deletes postgres-0 and scales the StatefulSet to zero and back, counting
// the products after each step, and reads where the volume lives. Writes the c7.p2 facts; with
// --record it also writes results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, waitFor, docker, dockerExec } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import { readyPod, psql, countIn, countLine, NoReadyPod } from "./rows.mjs";

guard(7, { quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const record = process.argv.includes("--record");
const lines = [];
const say = (s) => {
  console.log(s);
  lines.push(s);
};
function stop(message) {
  say(message);
  process.exit(1);
}
const file = (name) => path.join(here, name);
const getJson = (args) => {
  const r = kubectlRun([...args, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
};

say("context kind-kc-c7: ok");

// 1. The StatefulSet and its claim.
const sts = getJson(["get", "statefulset", "postgres"]);
const claim0 = getJson(["get", "pvc", "data-postgres-0"]);
if (!sts || (sts.status?.readyReplicas ?? 0) < 1 || claim0?.status?.phase !== "Bound") {
  stop("apply your fixed statefulset.yaml first; claim templates cannot be added to an existing StatefulSet, so delete it and apply again");
}

// 2. Names.
async function ready(exclude) {
  try {
    return await readyPod("postgres", { exclude });
  } catch (err) {
    if (err instanceof NoReadyPod) stop(`${err.message}: check kubectl get pods -l app=postgres`);
    throw err;
  }
}
let pod = await ready();
const podName = pod.name;
const claimName = claim0.metadata.name;
say(`statefulset postgres: pod ${podName}, claim ${claimName} Bound`);

// A Job like migrate-job.yaml, with another name and ConfigMap.
const jobTemplate = readYaml(file("migrate-job.yaml"));
function jobFrom(name, configMap) {
  const job = structuredClone(jobTemplate);
  job.metadata.name = name;
  job.metadata.labels = { ...(job.metadata.labels ?? {}), "kc.c7.check": "true" };
  for (const v of job.spec.template.spec.volumes ?? []) if (v.configMap) v.configMap.name = configMap;
  return job;
}

async function runJob(name, configMap) {
  kubectl(["delete", "job", name, "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(jobFrom(name, configMap)) });
  const started = Date.now();
  const result = await waitFor(() => {
    const j = kubectlJson(["get", "job", name]);
    const cond = (j.status?.conditions ?? []).find((c) => ["Complete", "Failed"].includes(c.type) && c.status === "True");
    return cond ? { status: cond.type, reason: cond.reason ?? "", failed: j.status?.failed ?? 0 } : null;
  }, 180000, { intervalMs: 2000, showError: false }).catch(() => ({ status: "Timeout", reason: "no Complete or Failed condition after 180 s", failed: null }));
  const s = Math.round((Date.now() - started) / 1000);
  say(`job ${name} (${configMap}): ${result.status}${result.reason && result.status !== "Complete" ? ` (${result.reason})` : ""}, failed Pods ${result.failed}, ${s} s`);
  return result;
}

// 3. The control: the starter SQL twice, on products_control.
psql(podName, "DROP TABLE IF EXISTS products_control");
kubectl(["apply", "-f", file(path.join("control", "migration-sql-control.yaml"))]);
const control1 = await runJob("migrate-control-1", "migration-sql-control");
kubectl(["delete", "job", "migrate-control-1", "--ignore-not-found"]);
const control2 = await runJob("migrate-control-2", "migration-sql-control");
kubectl(["delete", "job", "migrate-control-2", "--ignore-not-found"]);
kubectl(["delete", "configmap", "migration-sql-control", "--ignore-not-found"]);
psql(podName, "DROP TABLE IF EXISTS products_control");

// 4. Yours: your migration-sql twice.
if (!getJson(["get", "configmap", "migration-sql"])) stop("no ConfigMap migration-sql in the cluster: apply your migration-sql.yaml first");
const yours1 = await runJob("migrate-check-1", "migration-sql");
pod = await ready();
const rows1 = countIn(pod.name, "products");
say(`after migrate-check-1: ${countLine("products", rows1)}`);
kubectl(["delete", "job", "migrate-check-1", "--ignore-not-found"]);
const yours2 = await runJob("migrate-check-2", "migration-sql");
pod = await ready();
const rows2 = countIn(pod.name, "products");
say(`after migrate-check-2: ${countLine("products", rows2)}`);
kubectl(["delete", "job", "migrate-check-2", "--ignore-not-found"]);

// 5. Delete postgres-0: the same name comes back, with a new UID.
const oldUid = pod.uid;
kubectl(["delete", "pod", pod.name]);
pod = await ready([oldUid]);
const sameName = pod.name === podName && pod.uid !== oldUid;
const rowsAfterDelete = countIn(pod.name, "products");
say(`after delete pod ${podName}: new Pod ${pod.name} (uid changed: ${pod.uid !== oldUid}), ${countLine("products", rowsAfterDelete)}`);

// 6. Scale to zero and back.
kubectl(["scale", "statefulset", "postgres", "--replicas=0"]);
await waitFor(() => kubectlJson(["get", "pods", "-l", "app=postgres"]).items.length === 0, 120000, { intervalMs: 2000, showError: false })
  .catch(() => stop("Pods with app=postgres are still there 120 s after scaling to 0: check kubectl get pods -l app=postgres"));
const claimAtZero = getJson(["get", "pvc", claimName]);
const claimKept = claimAtZero?.status?.phase === "Bound";
say(`at 0 replicas: no Pod, claim ${claimName} ${claimAtZero ? claimAtZero.status.phase : "gone"}`);
kubectl(["scale", "statefulset", "postgres", "--replicas=1"]);
pod = await ready();
const rowsBack = countIn(pod.name, "products");
say(`back at 1 replica: ${pod.name}, ${countLine("products", rowsBack)}`);

// 7. Where the volume lives.
const claim = kubectlJson(["get", "pvc", claimName]);
const pv = kubectlJson(["get", "pv", claim.spec.volumeName]);
const node = pv.spec?.nodeAffinity?.required?.nodeSelectorTerms?.[0]?.matchExpressions?.[0]?.values?.[0] ?? null;
const volumePath = pv.spec?.hostPath?.path ?? pv.spec?.local?.path ?? null;
const reclaim = pv.spec?.persistentVolumeReclaimPolicy ?? null;
let dirMb = null;
if (node && volumePath) {
  const du = dockerExec(node, ["du", "-sm", volumePath], { allowFail: true });
  const m = du.stdout.match(/^(\d+)/);
  dirMb = m ? Number(m[1]) : null;
}
let varType = null;
if (node) {
  const inspect = JSON.parse(docker(["inspect", node]));
  varType = (inspect[0]?.Mounts ?? []).find((m) => m.Destination === "/var")?.Type ?? null;
}
say(`volume ${pv.metadata.name}: node ${node}, path ${volumePath}, ${dirMb} MB, reclaim ${reclaim}`);
say(`node ${node}: /var is a ${varType} mount`);

writeFacts({
  "c7.p2.pod_name": podName,
  "c7.p2.claim_name": claimName,
  "c7.p2.control_run1_status": control1.status,
  "c7.p2.control_run2_status": control2.status,
  "c7.p2.control_run2_reason": control2.reason,
  "c7.p2.control_run2_failed_pods": control2.failed,
  "c7.p2.yours_run1_status": yours1.status,
  "c7.p2.yours_run2_status": yours2.status,
  "c7.p2.yours_rows_after_run1": rows1 ?? 0,
  "c7.p2.yours_rows_after_run2": rows2 ?? 0,
  "c7.p2.rows_after_pod_delete": rowsAfterDelete ?? 0,
  "c7.p2.same_name_after_delete": sameName,
  "c7.p2.claim_kept_at_zero": claimKept,
  "c7.p2.rows_after_scale_back": rowsBack ?? 0,
  "c7.p2.volume_node": node,
  "c7.p2.volume_path": volumePath,
  "c7.p2.volume_dir_mb": dirMb,
  "c7.p2.node_var_mount_type": varType,
  "c7.p2.reclaim_policy": reclaim,
});
say("facts written: c7.p2");

if (record) {
  const text = [
    "# Results: challenge 7 part 2",
    "",
    `Recorded by run.mjs on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "```",
    "$ node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(file("results.md"), text);
  console.log("results.md written");
}
