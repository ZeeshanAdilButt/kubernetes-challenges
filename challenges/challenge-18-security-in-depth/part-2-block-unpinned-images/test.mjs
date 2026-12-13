// test.mjs: challenge 18 part 2. Run: node --test challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, kubectlRun } from "../../../toolkit/kube.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c18" : false;

const RUN = "node challenges/challenge-18-security-in-depth/part-2-block-unpinned-images/run.mjs";
const POLICY = "c18-trusted-images";
const REGISTRY_MSG = "images must come from registry.kapra.example";
const DIGEST_MSG = "images must be pinned by digest (@sha256:...)";

/** Skips a live check when the cluster is not there (files-only mode, other context, cluster deleted). */
function noCluster(t) {
  if (filesOnly) { t.skip("KC_FILES_ONLY=1: needs the live cluster kind-kc-c18"); return true; }
  try { guard(18, { quiet: true }); } catch { t.skip("the context is not kind-kc-c18 (cluster deleted?): live check skipped"); return true; }
  if (kubectlRun(["get", "--raw", "/readyz", "--request-timeout=3s"]).code !== 0) { t.skip("kind-kc-c18 does not answer: live check skipped"); return true; }
  return false;
}

function fact(facts, name) {
  assert.ok(name in facts, `${name} is missing: run ${RUN}`);
  return facts[name];
}

function policyDocs() {
  const docs = readYamlAll(file("policy.yaml"));
  const policy = docs.find((d) => d?.kind === "ValidatingAdmissionPolicy");
  const binding = docs.find((d) => d?.kind === "ValidatingAdmissionPolicyBinding");
  assert.ok(policy && binding, "policy.yaml must hold the ValidatingAdmissionPolicy and its ValidatingAdmissionPolicyBinding");
  return { policy, binding };
}

// ---------------------------------------------------------------------------
// Files

test("files: policy.yaml checks the registry with startsWith, and init containers too", () => {
  const text = fs.readFileSync(file("policy.yaml"), "utf8");
  assert.ok(!text.includes("contains('registry.kapra.example"), "policy.yaml still checks the registry with contains: evil.example/registry.kapra.example/... passes; use startsWith('registry.kapra.example/')");
  assert.ok(text.includes("startsWith("), "policy.yaml must check the registry with startsWith('registry.kapra.example/')");
  assert.ok(text.includes("initContainers"), "policy.yaml checks containers only: add a variables entry that joins object.spec.initContainers (guarded with has())");
});

test("files: the binding denies, and selects only c18-shop", () => {
  const { binding } = policyDocs();
  assert.equal(binding.metadata?.name, POLICY);
  assert.equal(binding.spec?.policyName, POLICY);
  assert.deepEqual(binding.spec?.validationActions, ["Deny"], "the binding says validationActions: [Warn], so failed rules only warn: use [Deny]");
  assert.deepEqual(binding.spec?.matchResources?.namespaceSelector, { matchLabels: { "kubernetes.io/metadata.name": "c18-shop" } }, "the binding must select only the namespace c18-shop (never kube-system or every namespace)");
});

test("files: the two messages stay as given", () => {
  const { policy } = policyDocs();
  const messages = (policy.spec?.validations ?? []).map((v) => v.message);
  assert.deepEqual(messages, [REGISTRY_MSG, DIGEST_MSG], "keep the two validation messages exactly as in the starter: the test reads them");
});

test("files: both objects carry kc.challenge: \"18\"", () => {
  const { policy, binding } = policyDocs();
  for (const o of [policy, binding]) assert.equal(o.metadata?.labels?.["kc.challenge"], "18", `${o.kind} needs the label kc.challenge: "18"`);
});

test("files: the given Pods and Deployment are unchanged in shape", () => {
  for (const name of ["pinned", "tagged", "lookalike", "other-registry", "init-unpinned"]) {
    const pod = readYaml(path.join(here, "pods", `${name}.yaml`));
    assert.equal(pod.metadata.name, name);
    assert.equal(pod.metadata.namespace, undefined, `pods/${name}.yaml must not name a namespace: the command gives -n`);
    for (const c of [...(pod.spec.containers ?? []), ...(pod.spec.initContainers ?? [])]) assert.ok(c.resources?.limits && c.resources?.requests, `pods/${name}.yaml: ${c.name} needs requests and limits`);
  }
  const dep = readYaml(path.join(here, "deployment.yaml"));
  assert.equal(dep.metadata.namespace, undefined);
  assert.equal(dep.spec.template.spec.containers[0].image, "daftar-api:1.0.0");
});

// ---------------------------------------------------------------------------
// Facts

test("facts: the binding denied, and only the pinned Pod got in", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p2.binding_actions"), "Deny", "c18.p2.binding_actions is not Deny: failed rules only warned. Set validationActions: [Deny], apply policy.yaml, run run.mjs again");
  assert.deepEqual(fact(facts, "c18.p2.allowed"), ["pinned"], `c18.p2.allowed should be only pinned, got ${JSON.stringify(facts["c18.p2.allowed"])}: fix startsWith and initContainers, apply, run again`);
  assert.deepEqual(fact(facts, "c18.p2.denied"), ["init-unpinned", "lookalike", "other-registry", "tagged"]);
});

test("facts: each refusal gives the right message", { skip: needsRun }, () => {
  const m = fact(readFacts(), "c18.p2.messages");
  for (const name of ["lookalike", "other-registry"]) assert.ok(String(m?.[name] ?? "").includes("registry.kapra.example"), `${name} should be refused for its registry, got ${JSON.stringify(m?.[name])}`);
  for (const name of ["tagged", "init-unpinned"]) assert.ok(String(m?.[name] ?? "").includes("pinned by digest"), `${name} should be refused for its missing digest, got ${JSON.stringify(m?.[name])}`);
});

test("facts: the other namespace is untouched, and the Deployment got no Pod", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p2.other_namespace_allowed"), true, "the tagged Pod was refused in c18: the binding must select only c18-shop");
  assert.equal(fact(facts, "c18.p2.deployment_ready"), 0, "the Deployment in c18-shop got a ready Pod: the policy did not refuse daftar-api:1.0.0");
  assert.equal(fact(facts, "c18.p2.failed_create_names_policy"), true, "no FailedCreate event named c18-trusted-images: check kubectl get events -n c18-shop --field-selector reason=FailedCreate");
});

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: the live binding denies and selects only c18-shop", (t) => {
  if (noCluster(t)) return;
  const r = kubectlRun(["get", "validatingadmissionpolicybinding", POLICY, "-o", "json"]);
  assert.equal(r.code, 0, `the binding ${POLICY} is not in the cluster: kubectl apply -f policy.yaml`);
  const b = JSON.parse(r.stdout);
  assert.deepEqual(b.spec.validationActions, ["Deny"], "the binding in the cluster is not [Deny]: apply policy.yaml again");
  assert.deepEqual(b.spec.matchResources?.namespaceSelector, { matchLabels: { "kubernetes.io/metadata.name": "c18-shop" } }, "the binding in the cluster selects more than c18-shop");
});

test("cluster: no Deployment daftar-api is left in c18-shop", (t) => {
  if (noCluster(t)) return;
  const r = kubectlRun(["get", "deployment", "daftar-api", "-n", "c18-shop", "--ignore-not-found", "-o", "name"]);
  assert.equal(r.stdout.trim(), "", "Deployment daftar-api is still in c18-shop: run.mjs deletes it; run kubectl delete deployment daftar-api -n c18-shop");
});
