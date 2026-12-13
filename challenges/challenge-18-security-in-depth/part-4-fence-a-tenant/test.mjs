// test.mjs: challenge 18 part 4. Run: node --test challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, kubectlRun, parseCpuMillis, parseMemBytes } from "../../../toolkit/kube.js";
import { parseCanI } from "../lib.mjs";
import { parseProbeLog, probePlan, probePod, PREFIX } from "./probe.mjs";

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

const RUN = "node challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/run.mjs";
const STARTER_COMMENT = "# write your objects here (chapter 18.5, part 4)";
const ADMIN_MSG = "the tenant can delete its own network policy: replace admin with a narrow Role";
const WRITE_VERBS = ["create", "update", "patch", "delete", "deletecollection", "*"];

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

function docs(name) {
  assert.ok(fs.existsSync(file(name)), `${name} is missing`);
  return readYamlAll(file(name)).filter(Boolean);
}

function written(name) {
  const text = fs.readFileSync(file(name), "utf8").trim();
  assert.ok(text !== "" && text !== STARTER_COMMENT, `${name} still holds only the starter comment: write its objects (chapter 18.5, part 4)`);
  return docs(name);
}

// ---------------------------------------------------------------------------
// Files

test("files: tenant.yaml binds a narrow Role, not admin", () => {
  const d = docs("tenant.yaml");
  const rb = d.find((o) => o.kind === "RoleBinding" && o.metadata?.name === "tenant-b-devs");
  assert.ok(rb, "tenant.yaml must keep the RoleBinding tenant-b-devs");
  assert.notEqual(rb.roleRef?.name, "admin", ADMIN_MSG);
  assert.deepEqual({ kind: rb.roleRef?.kind, name: rb.roleRef?.name }, { kind: "Role", name: "tenant-b-developer" }, "point the RoleBinding at Role tenant-b-developer");
  assert.deepEqual(rb.subjects?.map((s) => `${s.kind}/${s.name}`), ["Group/tenant-b-devs"], "keep the subject: the Group tenant-b-devs");
});

test("files: the Role tenant-b-developer cannot touch the fence", () => {
  const role = docs("tenant.yaml").find((o) => o.kind === "Role" && o.metadata?.name === "tenant-b-developer");
  assert.ok(role, "write a Role tenant-b-developer in tenant-b (chapter 18.4's agency-developer)");
  assert.equal(role.metadata.namespace, "tenant-b", "the Role belongs in tenant-b");
  const fence = ["networkpolicies", "resourcequotas", "limitranges", "roles", "rolebindings", "namespaces", "*"];
  for (const rule of role.rules ?? []) {
    const touches = (rule.resources ?? []).filter((r) => fence.includes(r));
    const writes = (rule.verbs ?? []).filter((v) => WRITE_VERBS.includes(v));
    assert.ok(touches.length === 0 || writes.length === 0, `the Role may ${writes.join(", ")} ${touches.join(", ")}: the tenant could remove its own fence; give these get, list and watch only`);
  }
  const canWrite = (group, res) => (role.rules ?? []).some((r) => (r.apiGroups ?? []).includes(group) && (r.resources ?? []).includes(res) && (r.verbs ?? []).includes("create"));
  assert.ok(canWrite("apps", "deployments"), "the Role must let the tenant create deployments (apps)");
  assert.ok(canWrite("", "pods") && canWrite("", "services"), "the Role must let the tenant create pods and services");
});

test("files: the namespace enforces the restricted level", () => {
  const ns = docs("tenant.yaml").find((o) => o.kind === "Namespace" && o.metadata?.name === "tenant-b");
  assert.ok(ns, "tenant.yaml must keep the Namespace tenant-b");
  assert.equal(ns.metadata?.labels?.["pod-security.kubernetes.io/enforce"], "restricted", "label the Namespace tenant-b with pod-security.kubernetes.io/enforce: restricted");
});

test("files: quota.yaml holds the quota and a LimitRange that fits inside it", () => {
  const d = written("quota.yaml");
  const q = d.find((o) => o.kind === "ResourceQuota" && o.metadata?.name === "tenant-b-quota");
  assert.ok(q, "write a ResourceQuota tenant-b-quota in tenant-b");
  assert.equal(q.metadata.namespace, "tenant-b");
  const h = q.spec?.hard ?? {};
  assert.equal(String(h.pods), "10", "quota: pods \"10\"");
  assert.equal(parseCpuMillis(String(h["requests.cpu"])), 2000, "quota: requests.cpu \"2\"");
  assert.equal(parseMemBytes(h["requests.memory"]), parseMemBytes("2Gi"), "quota: requests.memory 2Gi");
  assert.equal(parseCpuMillis(String(h["limits.cpu"])), 4000, "quota: limits.cpu \"4\"");
  assert.equal(parseMemBytes(h["limits.memory"]), parseMemBytes("4Gi"), "quota: limits.memory 4Gi");
  const lr = d.find((o) => o.kind === "LimitRange" && o.metadata?.name === "tenant-b-defaults");
  assert.ok(lr, "write a LimitRange tenant-b-defaults beside the quota: once a quota counts CPU and memory, a Pod without requests and limits is refused");
  const c = (lr.spec?.limits ?? []).find((l) => l.type === "Container");
  assert.ok(c?.default?.cpu && c?.default?.memory && c?.defaultRequest?.cpu && c?.defaultRequest?.memory, "the LimitRange needs default and defaultRequest for cpu and memory (type Container)");
  assert.ok(parseCpuMillis(String(c.defaultRequest.cpu)) <= parseCpuMillis(String(c.default.cpu)), "defaultRequest cpu must not be above default cpu");
  assert.ok(parseMemBytes(c.defaultRequest.memory) <= parseMemBytes(c.default.memory), "defaultRequest memory must not be above default memory");
  assert.ok(parseCpuMillis(String(c.default.cpu)) <= 4000 && parseMemBytes(c.default.memory) <= parseMemBytes("4Gi"), "the LimitRange defaults must fit inside the quota");
});

test("files: policies.yaml denies ingress and allows the same namespace", () => {
  const d = written("policies.yaml");
  const deny = d.find((o) => o.kind === "NetworkPolicy" && o.metadata?.name === "default-deny-ingress");
  assert.ok(deny, "write the NetworkPolicy default-deny-ingress");
  assert.equal(deny.metadata.namespace, "tenant-b");
  assert.deepEqual(deny.spec?.podSelector, {}, "default-deny-ingress needs podSelector: {} (every Pod)");
  assert.deepEqual(deny.spec?.policyTypes, ["Ingress"], "default-deny-ingress needs policyTypes: [Ingress]");
  assert.ok(!deny.spec?.ingress || deny.spec.ingress.length === 0, "default-deny-ingress must have no ingress rules");
  const same = d.find((o) => o.kind === "NetworkPolicy" && o.metadata?.name === "allow-same-namespace");
  assert.ok(same, "write the NetworkPolicy allow-same-namespace");
  assert.equal(same.metadata.namespace, "tenant-b");
  assert.deepEqual(same.spec?.podSelector, {});
  assert.deepEqual(same.spec?.ingress, [{ from: [{ podSelector: {} }] }], "allow-same-namespace: ingress: [{ from: [{ podSelector: {} }] }]");
});

test("files: the given workload and privileged Pod", () => {
  const w = readYamlAll(path.join(here, "workload.yaml"));
  const dep = w.find((o) => o.kind === "Deployment");
  assert.equal(dep.spec.template.spec.automountServiceAccountToken, false);
  assert.equal(w.find((o) => o.kind === "Service").spec.type, "ClusterIP");
  const p = readYaml(path.join(here, "privileged.yaml"));
  assert.equal(p.metadata.namespace, undefined);
  assert.equal(p.spec.containers[0].securityContext.privileged, true);
});

// Unit tests of the pure helpers

test("files: parseCanI reads yes and no, and refuses anything else", () => {
  assert.equal(parseCanI({ code: 0, stdout: "yes\n", stderr: "" }), "yes");
  assert.equal(parseCanI({ code: 1, stdout: "no\n", stderr: "" }), "no");
  assert.throws(() => parseCanI({ code: 1, stdout: "", stderr: "error: the server doesn't have a resource type" }), /no yes or no/);
});

test("files: the probe Pod meets restricted and the log reader", () => {
  const plan = probePlan({ from: "tenant-b/probe", to: "shop.tenant-b.svc.cluster.local:8080" });
  assert.deepEqual([plan.namespace, plan.app, plan.mode, plan.host, plan.port], ["tenant-b", "probe", "to", "shop.tenant-b.svc.cluster.local", "8080"]);
  const pod = probePod(plan, `${PREFIX}abcdef`);
  assert.equal(pod.metadata.labels["kc.challenge"], "18");
  assert.equal(pod.metadata.labels.app, "probe");
  assert.ok(pod.metadata.name.startsWith("c18-probe-"));
  assert.equal(pod.spec.securityContext.runAsNonRoot, true);
  assert.equal(pod.spec.securityContext.seccompProfile.type, "RuntimeDefault");
  assert.deepEqual(pod.spec.containers[0].securityContext.capabilities.drop, ["ALL"]);
  assert.deepEqual(pod.spec.containers[0].resources, { requests: { cpu: "50m", memory: "32Mi" }, limits: { cpu: "200m", memory: "64Mi" } });
  assert.equal(parseProbeLog("try 1: connected\nallowed\n").result, "allowed");
  assert.deepEqual(parseProbeLog("try 1: no answer in 3 s\ntry 2: no answer in 3 s\ntry 3: no answer in 3 s\nblocked: no connection\n"), { result: "blocked", reason: "no connection", httpStatus: null, lastError: "no answer in 3 s" });
  assert.equal(parseProbeLog("try 1: HTTP 200\nallowed: HTTP 200\n").httpStatus, 200);
  assert.throws(() => parseProbeLog(""), /no result/);
  assert.throws(() => probePlan({ from: "tenant-b", to: "x:1" }), /namespace/);
});

// ---------------------------------------------------------------------------
// Facts

test("facts: the tenant can work but cannot touch its fence or its neighbour", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p4.can_create_deployments"), "yes", "the tenant cannot create deployments in tenant-b: the Role tenant-b-developer must allow it");
  for (const name of ["can_delete_networkpolicies", "can_update_resourcequotas", "can_create_rolebindings", "can_list_pods_tenant_a"]) {
    assert.equal(fact(facts, `c18.p4.${name}`), "no", `c18.p4.${name} is yes: ${ADMIN_MSG}`);
  }
});

test("facts: Pod Security refuses the privileged Pod", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p4.psa_enforce"), "restricted", "tenant-b has no pod-security.kubernetes.io/enforce: restricted label");
  assert.equal(fact(facts, "c18.p4.privileged_refused"), true, "the privileged Pod was not refused by PodSecurity: label tenant-b with enforce: restricted");
});

test("facts: the quota holds the five values", { skip: needsRun }, () => {
  const h = fact(readFacts(), "c18.p4.quota_hard");
  assert.ok(h && typeof h === "object" && Object.keys(h).length > 0, "c18.p4.quota_hard is empty: apply quota.yaml, run run.mjs again");
  assert.equal(h.pods, "10");
  assert.ok(["2", "2000m"].includes(h["requests.cpu"]), `requests.cpu is ${h["requests.cpu"]}, want "2"`);
  assert.equal(h["requests.memory"], "2Gi");
  assert.ok(["4", "4000m"].includes(h["limits.cpu"]), `limits.cpu is ${h["limits.cpu"]}, want "4"`);
  assert.equal(h["limits.memory"], "4Gi");
});

test("facts: the network fence blocks tenant-a and allows tenant-b", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p4.from_tenant_a"), "blocked", "the probe from tenant-a got in: check default-deny-ingress (podSelector: {}, policyTypes: [Ingress])");
  assert.equal(fact(facts, "c18.p4.from_tenant_b"), "allowed", "the probe from inside tenant-b was blocked: check allow-same-namespace");
});

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: RoleBinding tenant-b-devs points at Role/tenant-b-developer", (t) => {
  if (noCluster(t)) return;
  const r = kubectlRun(["get", "rolebinding", "tenant-b-devs", "-n", "tenant-b", "-o", "json"]);
  assert.equal(r.code, 0, "RoleBinding tenant-b-devs is not in tenant-b: kubectl apply -f tenant.yaml");
  const ref = JSON.parse(r.stdout).roleRef;
  assert.equal(`${ref.kind}/${ref.name}`, "Role/tenant-b-developer", `the live RoleBinding points at ${ref.kind}/${ref.name}: delete it (its roleRef cannot change) and apply tenant.yaml again`);
});

test("cluster: both NetworkPolicies exist in tenant-b", (t) => {
  if (noCluster(t)) return;
  for (const name of ["default-deny-ingress", "allow-same-namespace"]) {
    const r = kubectlRun(["get", "networkpolicy", name, "-n", "tenant-b", "-o", "name"]);
    assert.equal(r.code, 0, `NetworkPolicy ${name} is not in tenant-b: kubectl apply -f policies.yaml`);
  }
});
