// run.mjs: challenge 20 part 3, a policy for requests and limits.
//   node challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/run.mjs
//
// Context guard first (kind-kc-c20 only). Then: the Kyverno version and the live policy's actions;
// an Audit copy of the policy in kc-c20-audit (the Pod is admitted); Deny in daftar-dev (refused, with
// Kyverno's message) and a Pod with limits (admitted); the scope (a Pod in kc-c20-outside is admitted,
// Argo CD's repo server restarts); dev Synced and Healthy with daftar-debug; the node's memory.
// It deletes only what it made: the policy copy, two test Pods, kc-c20-audit and kc-c20-outside.
// Writes c20.p3.* and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, docker, kubectl, kubectlJson, kubectlRun, memUsageMiB, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import * as lib from "../lib.mjs"; // pure helpers, no side effects on import

guard(20);

const here = path.dirname(fileURLToPath(import.meta.url));
const { say, lines } = lib.recorder();
const fail = (msg) => {
  console.error(`run.mjs: ${msg}`);
  process.exit(1);
};
const POLICY = "require-requests-limits";
const VPOL = "validatingpolicies.policies.kyverno.io";
const AUDIT_NS = "kc-c20-audit";
const OUTSIDE_NS = "kc-c20-outside";
const NOLIMITS = path.join(here, "nolimits-pod.yaml");
const REFUSAL = `Policy ${POLICY} failed`;

const nsJson = (name) => JSON.stringify({ apiVersion: "v1", kind: "Namespace", metadata: { name, labels: { "kc.challenge": "20" } } });
const freshNamespace = (name) => {
  kubectlRun(["delete", "namespace", name, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
  kubectl(["apply", "-f", "-"], { input: nsJson(name) });
};
const dropNamespace = (name) => kubectlRun(["delete", "namespace", name, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
const policyReady = (name) => waitFor(() => {
  const r = kubectlRun(["get", VPOL, name, "-o", "jsonpath={.status.conditionStatus.ready}"]);
  return r.code === 0 && r.stdout.trim() === "true";
}, 60000, { intervalMs: 2000, message: `policy ${name} not ready within 60 s` });

// 1. Kyverno and the policy.
const ky = kubectlRun(["get", "deployment", "kyverno-admission-controller", "-n", "kyverno", "-o", "jsonpath={.spec.template.spec.containers[0].image}"]);
if (ky.code !== 0 || !ky.stdout.trim()) fail("install Kyverno v1.20.0 first (the Part 3 steps in the README)");
const kyvernoVersion = lib.imageTag(ky.stdout.trim());
say(`kyverno: ${ky.stdout.trim()}`);
const live = kubectlRun(["get", VPOL, POLICY, "-o", "json"]);
if (live.code !== 0) fail(`the policy ${POLICY} is not in the cluster: kubectl apply -f challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/require-requests-limits.yaml`);
const livePolicy = JSON.parse(live.stdout);
const policyActions = (livePolicy.spec?.validationActions ?? []).join(",");
say(`policy ${POLICY}: validationActions ${policyActions}`);
if (policyActions !== "Deny") fail(`the policy in the cluster has validationActions ${policyActions}: set Deny in require-requests-limits.yaml and kubectl apply it`);
await policyReady(POLICY).catch(() => say(`policy ${POLICY}: status not ready yet, going on`));

// 2. The prediction, committed before the policy was applied.
const predFile = path.join(here, "prediction.json");
const pred = lib.readPrediction(predFile, "audit_refuses_nolimits_pod");
if (typeof pred.value !== "boolean") fail("prediction.json: write true or false for audit_refuses_nolimits_pod and commit it");
const committed = lib.lastCommitOf(predFile);
if (committed === "") fail("prediction.json is not committed: git add it and commit it, as the README says");
say(`prediction: audit_refuses_nolimits_pod ${pred.value}${committed ? ` (committed ${committed})` : " (git not available, not checked)"}`);

// 3. Audit: a copy of your policy, Audit only, scoped to kc-c20-audit.
const auditCopy = structuredClone(readYaml(path.join(here, "require-requests-limits.yaml")));
auditCopy.metadata = { name: `${POLICY}-audit`, labels: { "kc.challenge": "20" } };
auditCopy.spec.validationActions = ["Audit"];
auditCopy.spec.matchConstraints = {
  ...auditCopy.spec.matchConstraints,
  namespaceSelector: { matchExpressions: [{ key: "kubernetes.io/metadata.name", operator: "In", values: [AUDIT_NS] }] },
};
let auditAdmitted = null;
try {
  freshNamespace(AUDIT_NS);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(auditCopy) });
  await policyReady(`${POLICY}-audit`).catch(() => {});
  await sleep(3000);
  const r = kubectlRun(["apply", "-n", AUDIT_NS, "-f", NOLIMITS]);
  auditAdmitted = r.code === 0;
  say(`audit: nolimits-pod.yaml in ${AUDIT_NS} with an Audit copy of the policy: ${auditAdmitted ? "admitted (Audit only reports)" : `refused: ${r.stderr.trim()}`}`);
} finally {
  kubectlRun(["delete", VPOL, `${POLICY}-audit`, "--ignore-not-found"]);
  dropNamespace(AUDIT_NS);
  say(`audit: deleted the copy and ${AUDIT_NS}`);
}

// 4. Deny in daftar-dev.
const deny = kubectlRun(["apply", "-n", "daftar-dev", "-f", NOLIMITS]);
const denyRefused = deny.code !== 0;
const refusalSeen = denyRefused && deny.stderr.includes(REFUSAL);
say(`deny: nolimits-pod.yaml in daftar-dev: ${denyRefused ? "refused" : "ADMITTED"}${refusalSeen ? `, with "${REFUSAL}"` : ""}`);
if (!denyRefused) kubectlRun(["delete", "pod", "nolimits", "-n", "daftar-dev", "--ignore-not-found", "--wait=false"]);

const withLimits = {
  apiVersion: "v1",
  kind: "Pod",
  metadata: { name: "withlimits", labels: { "kc.challenge": "20" } },
  spec: {
    restartPolicy: "Never",
    containers: [{
      name: "daftar-api",
      image: "daftar-api:1.0.0",
      imagePullPolicy: "IfNotPresent",
      resources: { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "128Mi" } },
    }],
  },
};
const ok = kubectlRun(["apply", "-n", "daftar-dev", "-f", "-"], { input: JSON.stringify(withLimits) });
const withLimitsAdmitted = ok.code === 0;
say(`deny: a Pod with requests and limits in daftar-dev: ${withLimitsAdmitted ? "admitted" : `refused: ${ok.stderr.trim()}`}`);
kubectlRun(["delete", "pod", "withlimits", "-n", "daftar-dev", "--ignore-not-found", "--wait=false"]);

// 5. Scope: a Namespace outside the list, and Argo CD's own Pods.
let outsideAdmitted = null;
try {
  freshNamespace(OUTSIDE_NS);
  const r = kubectlRun(["apply", "-n", OUTSIDE_NS, "-f", NOLIMITS]);
  outsideAdmitted = r.code === 0;
  say(`scope: nolimits-pod.yaml in ${OUTSIDE_NS}: ${outsideAdmitted ? "admitted (outside the policy)" : `refused: ${r.stderr.trim()}`}`);
} finally {
  dropNamespace(OUTSIDE_NS);
  say(`scope: deleted ${OUTSIDE_NS}`);
}
const restart = kubectlRun(["rollout", "restart", "deployment/argocd-repo-server", "-n", "argocd"]);
const status = restart.code === 0 ? kubectlRun(["rollout", "status", "deployment/argocd-repo-server", "-n", "argocd", "--timeout=180s"]) : restart;
const argocdRestartOk = restart.code === 0 && status.code === 0;
say(`scope: argocd-repo-server restart ${argocdRestartOk ? "rolled out" : `failed: ${(status.stderr || status.stdout).trim()}`}`);

// 6. GitOps: dev Synced and Healthy, with daftar-debug ready.
kubectlRun(["annotate", "application", "daftar-dev", "-n", "argocd", "argocd.argoproj.io/refresh=normal", "--overwrite"]);
let seen = {};
let devSynced = false;
try {
  await waitFor(() => {
    const a = kubectlJson(["get", "application", "daftar-dev", "-n", "argocd"]);
    const d = kubectlRun(["get", "deployment", "daftar-debug", "-n", "daftar-dev", "-o", "jsonpath={.status.readyReplicas}"]);
    seen = { sync: a.status?.sync?.status, health: a.status?.health?.status, phase: a.status?.operationState?.phase, ready: Number(d.stdout.trim() || 0) };
    return seen.sync === "Synced" && seen.health === "Healthy" && seen.ready === 1;
  }, 240000, { intervalMs: 3000 });
  devSynced = true;
} catch {
  devSynced = false;
}
say(`gitops: daftar-dev ${seen.sync}/${seen.health}, last sync ${seen.phase}, daftar-debug ready ${seen.ready}${devSynced ? "" : " (push the fixed debug.yaml and refresh)"}`);

// 7. Memory of the node.
const memLine = docker(["stats", "--no-stream", "--format", "{{.MemUsage}}", "kc-c20-control-plane"]).trim();
const nodeMem = Math.round(memUsageMiB(memLine));
say(`memory: kc-c20-control-plane uses ${memLine} (${nodeMem} MiB)`);

const facts = {
  "c20.p3.kyverno_version": kyvernoVersion,
  "c20.p3.policy_actions": policyActions,
  "c20.p3.audit_admitted": auditAdmitted,
  "c20.p3.deny_refused": denyRefused,
  "c20.p3.refusal_message_seen": refusalSeen,
  "c20.p3.with_limits_admitted": withLimitsAdmitted,
  "c20.p3.outside_scope_admitted": outsideAdmitted,
  "c20.p3.argocd_restart_ok": argocdRestartOk,
  "c20.p3.dev_synced_with_debug": devSynced,
  "c20.p3.node_mem_mb": nodeMem,
  "c20.p3.prediction_audit_refuses": pred.value,
};
writeFacts(facts);
say("facts written: c20.p3");
fs.writeFileSync(path.join(here, "results.md"), lib.resultsMarkdown("Challenge 20 part 3: a policy for requests and limits", lines, facts));
