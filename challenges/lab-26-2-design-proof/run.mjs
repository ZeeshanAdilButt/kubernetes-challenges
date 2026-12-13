// Lab 26.2: design a platform and prove two claims on kc-c26.
//
//   node challenges/lab-26-2-design-proof/run.mjs setup   the namespaces, random tenant passwords, the manifests
//   node challenges/lab-26-2-design-proof/run.mjs drain   load on the storefront while YOU drain kc-c26-worker2
//   node challenges/lab-26-2-design-proof/run.mjs fence   three probes and three can-i questions
//
// Every mode runs the context guard first (kind-kc-c26 only). drain drains nothing itself: it
// names the node and you run kubectl drain in a second terminal. The tenant passwords are made
// from random bytes and never written to a file or printed. Facts: l26.2.drain.* and l26.2.fence.*.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlAsync, kubectlJson, kubectlRun, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";

export const LAB = "26.2";
export const MODULE = 26;
export const here = path.dirname(fileURLToPath(import.meta.url));
export const DRAIN_NODE = "kc-c26-worker2";
const P = `l${LAB}`;
const MANIFESTS = path.join(here, "manifests");

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** The `result {...}` JSON line the load tool prints last, from a Pod's log; null when missing. */
export function loadResult(log) {
  const line = String(log).split("\n").reverse().find((l) => l.startsWith("result "));
  return line ? JSON.parse(line.slice(7)) : null;
}

/** The failures of a load result by kind, only the kinds that are not 0. */
export function failuresByKind(r) {
  return Object.fromEntries(["refused", "reset", "timeout", "http5xx", "other"].filter((k) => r[k]).map((k) => [k, r[k]]));
}

/** The summary line of run.mjs drain, in the chapter's format. */
export function drainSummary(total, failed, minReady, pendingSeen) {
  return `drain: requests ${total}   failed ${failed}   fewest ready ${minReady}   Pending seen ${pendingSeen ? "yes" : "no"}`;
}

function prediction() {
  try {
    return JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
  } catch {
    return {};
  }
}

const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");

function ensureLoadScript() {
  if (kubectlRun(["get", "configmap", "lab-load-script", "-n", "stallbook"]).code === 0) return;
  kubectl(["create", "configmap", "lab-load-script", "-n", "stallbook", `--from-file=load.js=${path.resolve(here, "..", "..", "toolkit", "load.js")}`]);
  kubectl(["label", "configmap", "lab-load-script", "-n", "stallbook", "kc.lab=26-2"]);
}

async function setup() {
  kubectl(["apply", "-f", path.join(MANIFESTS, "namespaces.yaml")]);
  for (const ns of ["shop-a", "shop-b"]) {
    if (kubectlRun(["get", "secret", "db-password", "-n", ns]).code === 0) {
      console.log(`secret db-password in ${ns}: exists (value not shown)`);
      continue;
    }
    const value = crypto.randomBytes(18).toString("base64url").slice(0, 24);
    const secret = { apiVersion: "v1", kind: "Secret", metadata: { name: "db-password", namespace: ns, labels: { "kc.lab": "26-2" } }, type: "Opaque", data: { password: Buffer.from(value).toString("base64") } };
    kubectl(["apply", "-f", "-"], { input: JSON.stringify(secret) });
    console.log(`secret db-password in ${ns}: created (value not shown)`);
  }
  kubectl(["apply", "-f", MANIFESTS]);
  ensureLoadScript();
  for (const ns of ["shop-a", "shop-b"]) {
    await waitFor(() => isReady(kubectlJson(["get", "pod", "db-0", "-n", ns])), 300000, { intervalMs: 3000, message: `db-0 in ${ns} was not Ready within 300 s` });
    kubectl(["rollout", "status", "deployment/api", "-n", ns, "--timeout=180s"]);
  }
  kubectlRun(["rollout", "status", "deployment/storefront", "-n", "stallbook", "--timeout=180s"]);
  const d = kubectlJson(["get", "deployment", "storefront", "-n", "stallbook"]);
  console.log(`setup done: storefront ${d.status?.readyReplicas ?? 0}/${d.spec.replicas} ready, shop-a db ready, shop-b db ready`);
}

async function drain() {
  const cordoned = kubectlJson(["get", "nodes"]).items.find((n) => n.spec?.unschedulable);
  if (cordoned) {
    console.log(`a node is still cordoned: run kubectl uncordon ${cordoned.metadata.name} first`);
    process.exitCode = 1;
    return;
  }
  const sf = kubectlJson(["get", "deployment", "storefront", "-n", "stallbook"]);
  const readyNow = sf.status?.readyReplicas ?? 0;
  if (readyNow < 2) {
    console.log(`storefront has ${readyNow} ready copies: the claim needs at least two`);
    process.exitCode = 1;
    return;
  }
  ensureLoadScript();
  kubectlRun(["delete", "pod", "lab-load", "-n", "stallbook", "--ignore-not-found", "--wait=true"]);
  kubectl(["apply", "-f", path.join(here, "load-pod.yaml")]);
  await waitFor(() => ["Running", "Succeeded"].includes(kubectlJson(["get", "pod", "lab-load", "-n", "stallbook"]).status?.phase), 120000, { intervalMs: 1000, message: "the load Pod lab-load did not start within 120 s" });
  console.log("load: 20 requests a second to storefront.stallbook.svc for 150 s");
  console.log(`drain this node now, in terminal B: kubectl drain ${DRAIN_NODE} --ignore-daemonsets`);

  let cordonAt = null;
  let goneAt = null;
  let minReady = null;
  let pendingSeen = false;
  let uncordoned = false;
  const started = Date.now();
  for (;;) {
    const [nodeT, podsT] = await Promise.all([
      kubectlAsync(["get", "node", DRAIN_NODE, "-o", "json"]),
      kubectlAsync(["get", "pods", "-n", "stallbook", "-l", "app=storefront", "-o", "json"]),
    ]);
    const node = JSON.parse(nodeT);
    const pods = JSON.parse(podsT).items.filter((p) => !p.metadata.deletionTimestamp || p.spec.nodeName === DRAIN_NODE);
    if (cordonAt === null && node.spec?.unschedulable) cordonAt = Date.now();
    if (cordonAt !== null) {
      const ready = pods.filter(isReady).length;
      minReady = minReady === null ? ready : Math.min(minReady, ready);
      if (pods.some((p) => p.status?.phase === "Pending")) pendingSeen = true;
      const onNode = pods.some((p) => p.spec.nodeName === DRAIN_NODE);
      if (goneAt === null && !onNode && ready >= sf.spec.replicas) {
        goneAt = Date.now();
        console.log(`drain finished: uncordon it now: kubectl uncordon ${DRAIN_NODE}`);
      }
      if (goneAt !== null && !node.spec?.unschedulable) {
        uncordoned = true;
        break;
      }
      if (goneAt !== null && Date.now() - goneAt > 120000) break;
      if (goneAt === null && Date.now() - cordonAt > 8 * 60000) {
        console.log("the drain has not finished: read kubectl get pdb -n stallbook and the drain's output");
        process.exitCode = 1;
        break;
      }
    } else if (Date.now() - started > 5 * 60000) {
      console.log(`no drain seen in 5 minutes: kubectl drain ${DRAIN_NODE} --ignore-daemonsets`);
      process.exitCode = 1;
      return;
    }
    await sleep(1000);
  }

  await waitFor(() => ["Succeeded", "Failed"].includes(kubectlJson(["get", "pod", "lab-load", "-n", "stallbook"]).status?.phase), 300000, { intervalMs: 2000, message: "the load Pod did not finish" });
  const r = loadResult(kubectl(["logs", "lab-load", "-n", "stallbook"]));
  if (!r) throw new Error("the load Pod's log has no result line");
  const guess = prediction().drain_failed_requests_guess;
  const facts = {
    [`${P}.drain.drained_node`]: DRAIN_NODE,
    [`${P}.drain.total_requests`]: r.sent,
    [`${P}.drain.failed_requests`]: r.failed,
    [`${P}.drain.failures_by_kind`]: failuresByKind(r),
    [`${P}.drain.min_ready`]: minReady,
    [`${P}.drain.pending_seen`]: pendingSeen,
    [`${P}.drain.drain_s`]: goneAt && cordonAt ? Math.round((goneAt - cordonAt) / 100) / 10 : null,
    [`${P}.drain.uncordoned`]: uncordoned,
  };
  if (Number.isInteger(guess)) facts[`${P}.drain.prediction_failed_requests`] = guess;
  writeFacts(facts);
  console.log(drainSummary(r.sent, r.failed, minReady, pendingSeen));
  console.log(`facts written: node toolkit/facts.js ${P}.drain`);
}

async function fence() {
  const { probe } = await import("./probe.mjs");
  const target = { to: "db.shop-b.svc.cluster.local:5432", quiet: true };
  const facts = {};
  for (const [key, from] of [["cross_tenant", "shop-a/api"], ["same_tenant", "shop-b/api"], ["intruder", "shop-b/intruder"]]) {
    const r = await probe({ from, ...target });
    facts[`${P}.fence.${key}`] = r.result;
    console.log(`probe ${from} -> db.shop-b:5432: ${r.result}`);
  }
  const can = (args, sa) => kubectlRun(["auth", "can-i", ...args, `--as=system:serviceaccount:${sa}`]).stdout.trim();
  facts[`${P}.fence.cross_tenant_secret`] = can(["get", "secrets", "-n", "shop-b"], "shop-a:api");
  facts[`${P}.fence.own_secret`] = can(["get", "secret/db-password", "-n", "shop-b"], "shop-b:api");
  facts[`${P}.fence.own_list`] = can(["list", "secrets", "-n", "shop-b"], "shop-b:api");
  console.log(`can-i get secrets -n shop-b as shop-a:api: ${facts[`${P}.fence.cross_tenant_secret`]}`);
  console.log(`can-i get secret/db-password -n shop-b as shop-b:api: ${facts[`${P}.fence.own_secret`]}`);
  console.log(`can-i list secrets -n shop-b as shop-b:api: ${facts[`${P}.fence.own_list`]}`);
  const guess = prediction().cross_tenant_connect_guess;
  if (guess === "blocked" || guess === "allowed") facts[`${P}.fence.prediction_cross_tenant`] = guess;
  writeFacts(facts);
  console.log(`facts written: node toolkit/facts.js ${P}.fence`);
}

export async function main(argv) {
  guard(MODULE);
  const mode = argv[0];
  if (mode === "setup") return setup();
  if (mode === "drain") return drain();
  if (mode === "fence") return fence();
  console.log("usage: node challenges/lab-26-2-design-proof/run.mjs setup|drain|fence");
  process.exitCode = 1;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main(process.argv.slice(2));
