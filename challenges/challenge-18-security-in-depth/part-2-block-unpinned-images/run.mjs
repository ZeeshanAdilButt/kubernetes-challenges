// run.mjs: challenge 18 part 2. Dry-runs the five Pods against your policy in c18-shop, the
// tagged Pod in c18, and applies the course Deployment into c18-shop to catch the refusal.
//
//   node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs
//
// The Pods are only dry-run (--dry-run=server), so their made-up digests are never pulled.
// The Deployment it applies is deleted in a finally block. Writes the c18.p2 facts.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

guard(18);

const here = path.dirname(fileURLToPath(import.meta.url));
const POLICY = "c18-trusted-images";
const NS = "c18-shop";
const PODS = ["pinned", "tagged", "lookalike", "other-registry", "init-unpinned"];

function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}

/** One server-side dry run: { outcome: "allowed" | "denied", message }. */
function dryRunOutcome(r) {
  if (r.code === 0) return { outcome: "allowed", message: "" };
  const text = `${r.stderr}\n${r.stdout}`;
  const m = text.match(/denied request: ([^\n]*)/);
  if (m) return { outcome: "denied", message: m[1].trim() };
  return { outcome: "error", message: text.trim().split("\n")[0] };
}

function dryRun(name, ns) {
  const r = kubectlRun(["apply", "--dry-run=server", "-f", path.join(here, "pods", `${name}.yaml`), "-n", ns]);
  const o = dryRunOutcome(r);
  if (o.outcome === "error") stop(`the dry run of ${name} in ${ns} failed without a policy decision: ${o.message}`);
  return o;
}

// 1. The binding's actions.
const binding = kubectlRun(["get", "validatingadmissionpolicybinding", POLICY, "-o", "json"]);
if (binding.code !== 0) stop("apply policy.yaml first");
const actions = (JSON.parse(binding.stdout).spec?.validationActions ?? []).join(",");
console.log(`binding: ${actions}`);

// 2. Dry runs.
const denied = [];
const allowed = [];
const messages = {};
for (const name of [...PODS].sort()) {
  const o = dryRun(name, NS);
  (o.outcome === "denied" ? denied : allowed).push(name);
  if (o.message) messages[name] = o.message;
}
for (const name of allowed) console.log(`allowed  ${name}`);
for (const name of denied) console.log(`denied   ${name.padEnd(17)} ${messages[name]}`);
const other = dryRun("tagged", "c18");
console.log(`tagged in c18: ${other.outcome}`);

// 3. The real Deployment in the protected namespace.
let ready = 0;
let namesPolicy = false;
try {
  kubectl(["delete", "deployment", "daftar-api", "-n", NS, "--ignore-not-found", "--wait=true"]);
  const appliedAt = Date.now() - 10000; // 10 s of slack for the node clock
  kubectl(["apply", "-f", path.join(here, "deployment.yaml"), "-n", NS]);
  console.log("deployment applied in c18-shop, waiting 20 s");
  await sleep(20000);
  const dep = kubectlJson(["get", "deployment", "daftar-api", "-n", NS]);
  ready = dep.status?.readyReplicas ?? 0;
  const events = kubectlJson(["get", "events", "-n", NS, "--field-selector", "reason=FailedCreate"]).items;
  // Only events of this apply count: an earlier run may have left older ones.
  const when = (e) => Date.parse(e.lastTimestamp ?? e.eventTime ?? e.metadata?.creationTimestamp ?? 0);
  namesPolicy = events.some((e) => when(e) >= appliedAt && String(e.message ?? "").includes(POLICY));
  console.log(`deployment in c18-shop: ${ready}/1 ready, ${namesPolicy ? `FailedCreate names ${POLICY}` : `no FailedCreate event names ${POLICY}`}`);
} finally {
  const del = kubectlRun(["delete", "deployment", "daftar-api", "-n", NS, "--ignore-not-found", "--wait=false"]);
  console.log(del.code === 0 ? "deployment daftar-api deleted from c18-shop" : `could not delete the Deployment: run kubectl delete deployment daftar-api -n ${NS}`);
}

// 4. Facts.
writeFacts({
  "c18.p2.binding_actions": actions,
  "c18.p2.denied": denied.sort(),
  "c18.p2.allowed": allowed.sort(),
  "c18.p2.messages": messages,
  "c18.p2.other_namespace_allowed": other.outcome === "allowed",
  "c18.p2.deployment_ready": ready,
  "c18.p2.failed_create_names_policy": namesPolicy,
});
console.log("facts: c18.p2 written (node toolkit/facts.js c18.p2)");
