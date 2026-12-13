// Challenge 12 part 3: an admission policy, and a webhook that cannot answer.
//
//   node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs           dry-runs the five Pods against your policy
//   node challenges/challenge-12-internals/part-3-an-admission-policy/run.mjs webhook   the broken webhook drill
//
// The policy's binding and the webhook select only the namespace c12. A server dry run runs
// every admission step and stores nothing. The webhook drill removes the webhook configuration
// and its Service in a finally block, even when a step fails.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { printer, writeResultsSection } from "../common.mjs";

guard(12);

const here = path.dirname(fileURLToPath(import.meta.url));
const P3 = "challenges/challenge-12-internals/part-3-an-admission-policy";
const mode = process.argv[2] ?? "policy";
if (!["policy", "webhook"].includes(mode) || process.argv.length > 3) {
  console.error(`usage: node ${P3}/run.mjs [webhook]`);
  process.exit(1);
}
const facts = {};
const { lines, say } = printer();

function save(note) {
  writeFacts(facts);
  writeResultsSection(path.join(here, "results.md"), {
    title: "Results: challenge 12 part 3",
    heading: mode === "webhook" ? "run.mjs webhook" : "run.mjs",
    command: `node ${P3}/run.mjs${mode === "webhook" ? " webhook" : ""}`,
    lines,
    note,
  });
  console.log("facts written: c12.p3 (node toolkit/facts.js c12.p3)");
}

const firstLine = (s) => String(s).trim().split("\n").find((l) => l.trim()) ?? "";

if (mode === "policy") {
  const pol = kubectlRun(["get", "validatingadmissionpolicy", "c12-pinned-images", "-o", "json"]);
  const bind = kubectlRun(["get", "validatingadmissionpolicybinding", "c12-pinned-images", "-o", "json"]);
  if (pol.code !== 0 || bind.code !== 0) {
    console.error(`apply policy.yaml first: kubectl apply -f ${P3}/policy.yaml`);
    process.exit(1);
  }
  const policy = JSON.parse(pol.stdout);
  const binding = JSON.parse(bind.stdout);
  facts["c12.p3.binding_actions"] = (binding.spec?.validationActions ?? []).join(",");
  facts["c12.p3.policy_failure_policy"] = policy.spec?.failurePolicy ?? "";
  say(`binding: ${facts["c12.p3.binding_actions"]}   policy failurePolicy: ${facts["c12.p3.policy_failure_policy"]}`);

  const dryRun = (file, ns) => {
    const r = kubectlRun(["apply", "--dry-run=server", "-f", file, "-n", ns]);
    const allowed = r.code === 0 && !/denied request/.test(r.stderr);
    let message = allowed ? "" : firstLine(r.stderr || r.stdout);
    const at = message.search(/pods ["']/); // drop kubectl's "error when creating <path>:" prefix
    if (at > 0) message = message.slice(at);
    return { allowed, message };
  };
  const files = fs.readdirSync(path.join(here, "pods")).filter((f) => f.endsWith(".yaml")).sort();
  const allowed = [];
  const denied = [];
  let message = "";
  for (const f of files) {
    const r = dryRun(path.join(here, "pods", f), "c12");
    const base = f.replace(/\.yaml$/, "");
    (r.allowed ? allowed : denied).push(base);
    if (!r.allowed && !message) message = r.message;
    say(`${r.allowed ? "allowed" : "denied "}  ${f}`);
  }
  const other = dryRun(path.join(here, "pods", "latest.yaml"), "default");
  say(`latest.yaml in default: ${other.allowed ? "allowed" : "denied"}`);
  if (message) say(`message: ${message}`);
  Object.assign(facts, {
    "c12.p3.allowed": allowed.join(","),
    "c12.p3.denied": denied.join(","),
    "c12.p3.default_ns_latest_allowed": other.allowed,
    "c12.p3.denial_names_policy": message.includes("ValidatingAdmissionPolicy 'c12-pinned-images'"),
  });
  save(`${denied.length} refused, ${allowed.length} allowed, and the namespace default ${other.allowed ? "not affected" : "affected"}.`);
  process.exit(0);
}

// The webhook drill.
const WEBHOOK = path.join(here, "webhook.yaml");
const IGNORE = path.join(here, "webhook-ignore.yaml");
const create = (ns) => kubectlRun(["create", "configmap", "probe-run", "-n", ns, "--from-literal=a=1"]);
const del = (ns) => kubectlRun(["delete", "configmap", "probe-run", "-n", ns, "--ignore-not-found"]);
let code = 0;
try {
  del("c12");
  del("default");
  const ap = kubectlRun(["apply", "-f", WEBHOOK]);
  if (ap.code !== 0) throw new Error(`kubectl apply -f ${P3}/webhook.yaml failed: ${firstLine(ap.stderr)}`);

  // The API server picks up a new webhook configuration within a moment: try for up to 15 s.
  let refused = null;
  for (let i = 0; i < 15; i += 1) {
    const r = create("c12");
    if (r.code !== 0) { refused = r; break; }
    del("c12");
    await sleep(1000);
  }
  const failClosed = Boolean(refused && /failed calling webhook/.test(refused.stderr));
  facts["c12.p3.webhook_fail_closed"] = failClosed;
  facts["c12.p3.webhook_fail_ms"] = refused ? refused.ms : null;
  say(`Fail:    create in c12 ${failClosed ? `refused after ${refused.ms} ms: ${firstLine(refused.stderr)}` : "was not refused by the webhook"}`);

  const read = kubectlRun(["get", "configmaps", "-n", "c12"]);
  facts["c12.p3.reads_still_work"] = read.code === 0;
  say(`read:    get configmaps in c12 ${read.code === 0 ? "works" : `fails: ${firstLine(read.stderr)}`}`);

  const other = create("default");
  facts["c12.p3.other_namespace_unaffected"] = other.code === 0;
  say(`other:   create in default ${other.code === 0 ? "works" : `fails: ${firstLine(other.stderr)}`}`);

  const ig = kubectlRun(["apply", "-f", IGNORE]);
  if (ig.code !== 0) throw new Error(`kubectl apply -f ${P3}/webhook-ignore.yaml failed: ${firstLine(ig.stderr)}`);
  let open = null;
  for (let i = 0; i < 15; i += 1) {
    const r = create("c12");
    if (r.code === 0) { open = r; break; }
    await sleep(1000);
  }
  facts["c12.p3.webhook_fail_open"] = Boolean(open);
  facts["c12.p3.webhook_ignore_ms"] = open ? open.ms : null;
  say(`Ignore:  create in c12 ${open ? `works after ${open.ms} ms` : "is still refused"}`);
} catch (err) {
  code = 1;
  say(`stopped: ${err.message}`);
} finally {
  kubectlRun(["delete", "-f", WEBHOOK, "--ignore-not-found"]);
  del("c12");
  del("default");
  const left = kubectlRun(["get", "validatingwebhookconfiguration", "c12-broken-checker"]);
  const removed = left.code !== 0 && /NotFound|not found/.test(left.stderr);
  facts["c12.p3.webhook_removed"] = removed;
  say(`removed: webhook configuration c12-broken-checker ${removed ? "is gone" : `is still there: kubectl delete -f ${P3}/webhook.yaml`}`);
  save("Writes refused, reads and other namespaces untouched, then fail open; the webhook removed at the end.");
}
process.exit(code);
