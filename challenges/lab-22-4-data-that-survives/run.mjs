// Lab 22.4: data that survives. The experiment.
//
//   node challenges/lab-22-4-data-that-survives/run.mjs
//
// 1. The context guard (kind-kc-c22 only). Checks: StatefulSet postgres ready, claim
//    data-postgres-0 Bound, Service postgres headless.
// 2. Records the claim, the Pod's UID, the volume and the node in the volume's node affinity.
// 3. Runs the migration twice from your migrate-job.yaml (as migrate-check-1 and -2).
// 4. Counts orders (adds 5 if there are none), deletes postgres-0 and counts again.
// 5. Cordons the node of the volume, deletes postgres-0, records why the new Pod waits, and
//    uncordons the node in a finally block (also on Ctrl+C). Counts again.
// 6. Writes the l22.4 facts and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { addRows, countRows, readyPod } from "./rows.mjs";

export const LAB = "22.4";
export const MODULE = 22;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** The node named in a PersistentVolume's required node affinity, or null. */
export function volumeNode(pv) {
  for (const term of pv?.spec?.nodeAffinity?.required?.nodeSelectorTerms ?? []) {
    for (const e of term.matchExpressions ?? []) {
      if (e.key === "kubernetes.io/hostname" && e.values?.length) return e.values[0];
    }
  }
  return null;
}

/** The Job of migrate-job.yaml with another name, for the two check runs. */
export function migrationJob(dir, name) {
  const job = parseAll(fs.readFileSync(path.join(dir, "migrate-job.yaml"), "utf8")).find((d) => d?.kind === "Job");
  if (!job) throw new Error("migrate-job.yaml holds no Job");
  const copy = JSON.parse(JSON.stringify(job));
  copy.metadata = { ...copy.metadata, name };
  delete copy.metadata.resourceVersion;
  return copy;
}

/** Waits for a Job to be Complete or Failed. Returns "Complete", "Failed" or "Timeout". */
export async function jobResult(name, timeoutMs = 180000) {
  try {
    return await waitFor(() => {
      const j = kubectlJson(["get", "job", name]);
      const c = (j.status?.conditions ?? []).find((x) => (x.type === "Complete" || x.type === "Failed") && x.status === "True");
      return c ? c.type : null;
    }, timeoutMs, { intervalMs: 2000, showError: false });
  } catch {
    return "Timeout";
  }
}

function stop(say, message) {
  say(message);
  process.exitCode = 1;
}

export async function main() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c22: ok");

  const sts = kubectlRun(["get", "statefulset", "postgres", "-o", "json"]);
  if (sts.code !== 0) return stop(say, "no StatefulSet postgres: apply statefulset.yaml");
  if ((JSON.parse(sts.stdout).status?.readyReplicas ?? 0) < 1) return stop(say, "StatefulSet postgres has no ready replica: kubectl logs postgres-0");
  const pvc = kubectlRun(["get", "pvc", "data-postgres-0", "-o", "json"]);
  if (pvc.code !== 0) return stop(say, "no claim data-postgres-0: claim templates cannot be added to an existing StatefulSet, so delete it and apply again");
  const claim = JSON.parse(pvc.stdout);
  if (claim.status?.phase !== "Bound") return stop(say, `claim data-postgres-0 is ${claim.status?.phase}: kubectl describe pvc data-postgres-0`);
  const svc = kubectlJson(["get", "service", "postgres"]);
  if (svc.spec?.clusterIP !== "None") return stop(say, "Service postgres is not headless: set clusterIP: None, delete the Service and apply it again");

  const facts = { [`${P}.claim_name`]: claim.metadata.name, [`${P}.claim_phase`]: claim.status.phase };
  const pv = kubectlJson(["get", "pv", claim.spec.volumeName]);
  const node = volumeNode(pv);
  facts[`${P}.volume_node`] = node;
  const first = await readyPod("postgres");
  say(`claim ${claim.metadata.name} Bound to ${pv.metadata.name} on ${node ?? "an unknown node"}; postgres-0 uid ${first.uid}`);

  // The migration, twice.
  for (const n of [1, 2]) {
    const name = `migrate-check-${n}`;
    kubectl(["delete", "job", name, "--ignore-not-found", "--wait=true"]);
    kubectl(["apply", "-f", "-"], { input: JSON.stringify(migrationJob(here, name)) });
    const status = await jobResult(name);
    const products = await countRows("postgres", "products");
    facts[`${P}.migrate_run${n}_status`] = status;
    facts[`${P}.products_count`] = products;
    say(`migration run ${n}: ${status}   products: ${products ?? "no such table"}`);
    kubectl(["delete", "job", name, "--ignore-not-found", "--wait=false"]);
  }

  // Rows survive a Pod delete.
  let before = await countRows("postgres", "orders");
  if (!before) {
    await addRows("postgres", 5);
    before = await countRows("postgres", "orders");
  }
  facts[`${P}.rows_before`] = before;
  say(`orders before the delete: ${before}`);
  kubectl(["delete", "pod", "postgres-0", "--wait=true"]);
  const second = await readyPod("postgres", { exclude: [first.uid] });
  facts[`${P}.pod_replaced`] = second.uid !== first.uid;
  facts[`${P}.rows_after_delete`] = await countRows("postgres", "orders");
  say(`postgres-0 replaced (uid ${second.uid}); orders: ${facts[`${P}.rows_after_delete`]}`);

  // The node of the volume cannot take the Pod.
  if (!node) {
    writeFacts(facts);
    return stop(say, "the volume has no node affinity, so the node change cannot be shown");
  }
  let cordoned = false;
  const uncordon = () => {
    if (!cordoned) return;
    const r = kubectlRun(["uncordon", node]);
    cordoned = false;
    say(r.code === 0 ? `uncordoned ${node}` : `uncordon failed: run kubectl uncordon ${node}`);
  };
  const onSigint = () => { uncordon(); process.exit(130); };
  process.once("SIGINT", onSigint);
  try {
    say(`volume of data-postgres-0 is on ${node}`);
    kubectl(["cordon", node]);
    cordoned = true;
    kubectl(["delete", "pod", "postgres-0", "--wait=true"]);
    say(`cordoned ${node}, deleted postgres-0`);
    await sleep(30000);
    const pod = kubectlRun(["get", "pod", "postgres-0", "-o", "json"]);
    const phase = pod.code === 0 ? JSON.parse(pod.stdout).status?.phase : "missing";
    facts[`${P}.pending_on_cordon`] = phase === "Pending";
    const ev = kubectlJson(["get", "events", "--field-selector", "involvedObject.name=postgres-0,reason=FailedScheduling", "--sort-by=.lastTimestamp"]);
    const message = ev.items.at(-1)?.message ?? "";
    facts[`${P}.pending_reason`] = message;
    if (/node affinity/i.test(message)) say(`postgres-0 ${phase} after 30 s: didn't match PersistentVolume's node affinity`);
    else say(`postgres-0 ${phase} after 30 s: ${message || "no FailedScheduling event"}`);
  } finally {
    uncordon();
    process.removeListener("SIGINT", onSigint);
  }
  await readyPod("postgres", { exclude: [second.uid] });
  facts[`${P}.rows_after_node`] = await countRows("postgres", "orders");
  say(`orders after the node change: ${facts[`${P}.rows_after_node`]}`);

  writeFacts(facts);
  say("facts written: node toolkit/facts.js l22.4");
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 22.4 results", "", `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
