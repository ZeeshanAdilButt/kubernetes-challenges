// Challenge 7 part 1: a claim that outlives a Pod.
//
//   node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs [--record]
//
// Reads the StorageClass standard, loses the rows of the control postgres-no-claim by deleting
// its Pod, then deletes the Pod of your postgres and counts its rows again. Writes the c7.p1
// facts; with --record it also writes results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readyPod, psql, countIn, addIn, countLine, NoReadyPod } from "./rows.mjs";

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

say("context kind-kc-c7: ok");

// 1. The StorageClass standard.
const scRun = kubectlRun(["get", "storageclass", "standard", "-o", "json"]);
if (scRun.code !== 0) stop("no StorageClass standard in kc-c7: was the cluster made with node toolkit/cluster.mjs create kc-c7?");
const sc = JSON.parse(scRun.stdout);
const isDefault = sc.metadata?.annotations?.["storageclass.kubernetes.io/is-default-class"] === "true";
say(`storageclass standard: provisioner ${sc.provisioner}, binding ${sc.volumeBindingMode}, reclaim ${sc.reclaimPolicy}, default ${isDefault ? "yes" : "no"}`);

// 2. The control: Postgres with no claim.
kubectl(["apply", "-f", file("secret.yaml"), "-f", file("no-claim.yaml")]);
async function pod(label, exclude) {
  try {
    return await readyPod(label, { exclude });
  } catch (err) {
    if (err instanceof NoReadyPod) stop(`${err.message}: check kubectl get pods -l app=${label}`);
    throw err;
  }
}
let control = await pod("postgres-no-claim");
psql(control.name, "DROP TABLE IF EXISTS orders");
addIn(control.name, 3, "orders");
const controlBefore = countIn(control.name, "orders");
say(`control ${control.name}: added 3 rows, ${countLine("orders", controlBefore)}`);
kubectl(["delete", "pod", control.name]);
control = await pod("postgres-no-claim", [control.name, control.uid]);
const controlAfterRaw = countIn(control.name, "orders");
const controlAfter = controlAfterRaw ?? 0;
say(`control after delete, new Pod ${control.name}: ${countLine("orders", controlAfterRaw)}`);

// 3. Yours: Deployment postgres with the claim postgres-data.
const deploy = kubectlRun(["get", "deployment", "postgres", "-o", "json"]);
const pvcRun = kubectlRun(["get", "pvc", "postgres-data", "-o", "json"]);
const pvc = pvcRun.code === 0 ? JSON.parse(pvcRun.stdout) : null;
if (deploy.code !== 0 || pvc?.status?.phase !== "Bound") stop("apply your fixed pvc.yaml and postgres.yaml first");
let yours = await pod("postgres");
let yoursBefore = countIn(yours.name, "orders");
if (!yoursBefore) {
  addIn(yours.name, 3, "orders");
  yoursBefore = countIn(yours.name, "orders");
  say(`yours ${yours.name}: no rows yet, added 3`);
}
say(`yours ${yours.name}: ${countLine("orders", yoursBefore)}`);
const firstPod = yours.name;
kubectl(["delete", "pod", yours.name]);
yours = await pod("postgres", [yours.name, yours.uid]);
const yoursAfterRaw = countIn(yours.name, "orders");
say(`yours after delete, new Pod ${yours.name}: ${countLine("orders", yoursAfterRaw)}`);

// 4. Your claim and its volume.
const claim = kubectlJson(["get", "pvc", "postgres-data"]);
const pv = claim.spec.volumeName ? kubectlJson(["get", "pv", claim.spec.volumeName]) : null;
const reclaim = pv?.spec?.persistentVolumeReclaimPolicy ?? null;
say(`claim postgres-data: ${claim.status.phase}, class ${claim.spec.storageClassName}, volume ${claim.spec.volumeName}, reclaim ${reclaim}`);

// 5. Remove the control (the Secret stays for your postgres).
kubectl(["delete", "deployment", "postgres-no-claim", "--ignore-not-found"]);
say("deleted deployment postgres-no-claim");

writeFacts({
  "c7.p1.storage_class": claim.spec.storageClassName ?? null,
  "c7.p1.provisioner": sc.provisioner,
  "c7.p1.binding_mode": sc.volumeBindingMode,
  "c7.p1.control_rows_before": controlBefore ?? 0,
  "c7.p1.control_rows_after": controlAfter,
  "c7.p1.yours_claim_phase": claim.status.phase,
  "c7.p1.yours_rows_before": yoursBefore ?? 0,
  "c7.p1.yours_rows_after": yoursAfterRaw ?? 0,
  "c7.p1.yours_pod_replaced": yours.name !== firstPod,
  "c7.p1.yours_reclaim_policy": reclaim,
});
say("facts written: c7.p1");

if (record) {
  const text = [
    "# Results: challenge 7 part 1",
    "",
    `Recorded by run.mjs on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "```",
    "$ node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(file("results.md"), text);
  console.log("results.md written");
}
