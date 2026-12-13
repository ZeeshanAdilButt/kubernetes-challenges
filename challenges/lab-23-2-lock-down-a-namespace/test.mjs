// Lab 23.2: the checks.
//
//   node --test challenges/lab-23-2-lock-down-a-namespace/test.mjs
//
// It reads the files and facts.json only, so it passes after kc-c23 is deleted by the next lab.
// The file checks fail on the starter. The fact checks need a run of run.mjs --record.
//
// KC_STATIC_ONLY=1 skips the fact checks. KC_LAB_DIR=<folder> reads the files from another
// folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, PROBES, QUESTIONS, labDir, sameJson } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs --record on kc-c23 (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;
const dir = () => labDir();

function docs(file) {
  return parseAll(fs.readFileSync(path.join(dir(), file), "utf8")).filter(Boolean);
}

function one(file, kind, name) {
  const d = docs(file).find((x) => x.kind === kind && x.metadata?.name === name);
  assert.ok(d, `${file}: no ${kind} ${name}`);
  return d;
}

test("support.yaml is gone", () => {
  assert.ok(!fs.existsSync(path.join(dir(), "support.yaml")), "support.yaml binds every ServiceAccount in kapra to read Secrets in every namespace: delete it from the cluster, then git rm it");
});

test("deployer.yaml: Role deployer with only what a deploy needs, bound to kapra-deployer", () => {
  const role = docs("deployer.yaml").find((x) => x.kind === "Role" && x.metadata?.name === "deployer");
  const rb = one("deployer.yaml", "RoleBinding", "kapra-deployer");
  assert.ok(role && rb.roleRef?.kind === "Role" && rb.roleRef?.name === "deployer", "the pipeline holds edit, which reads Secrets and writes network policies: bind kapra-deployer to a Role deployer instead");
  assert.equal(role.metadata.namespace, "kapra", "Role deployer belongs in kapra");
  const rules = role.rules ?? [];
  assert.equal(rules.length, 2, "Role deployer: two rules, one for Deployments and one for Pods");
  for (const r of rules) {
    for (const k of ["apiGroups", "resources", "verbs"]) assert.ok(!(r[k] ?? []).includes("*"), `Role deployer: no * in ${k}`);
    assert.ok(!(r.resources ?? []).includes("secrets"), "Role deployer: a pipeline needs no Secrets");
  }
  const dep = rules.find((r) => (r.resources ?? []).includes("deployments"));
  assert.ok(dep, "Role deployer: no rule for deployments");
  assert.deepEqual(dep.apiGroups, ["apps"], "Role deployer: Deployments are in the group apps, not the core group \"\"");
  assert.deepEqual([...dep.resources].sort(), ["deployments"], "Role deployer: the Deployment rule names deployments only");
  assert.deepEqual([...dep.verbs].sort(), ["get", "list", "patch", "update", "watch"], "Role deployer: deployments get, list, watch, patch, update");
  const pods = rules.find((r) => (r.resources ?? []).includes("pods"));
  assert.ok(pods, "Role deployer: no rule for pods");
  assert.deepEqual(pods.apiGroups, [""], "Role deployer: Pods are in the core group \"\"");
  assert.deepEqual([...pods.resources].sort(), ["pods"], "Role deployer: the Pod rule names pods only");
  assert.deepEqual([...pods.verbs].sort(), ["get", "list", "watch"], "Role deployer: pods get, list, watch (no patch)");
  const sub = (rb.subjects ?? [])[0] ?? {};
  assert.deepEqual([sub.kind, sub.name, sub.namespace], ["ServiceAccount", "kapra-deployer", "kapra"], "RoleBinding kapra-deployer: the subject is the ServiceAccount kapra-deployer in kapra");
});

const RESTRICTED = [
  ["pod", "runAsNonRoot", (p) => p.securityContext?.runAsNonRoot === true, "runAsNonRoot != true (set securityContext.runAsNonRoot=true)"],
  ["pod", "runAsUser", (p) => p.securityContext?.runAsUser === 10001, "runAsUser: set securityContext.runAsUser=10001, the image's user"],
  ["pod", "runAsGroup", (p) => p.securityContext?.runAsGroup === 10001, "runAsGroup: set securityContext.runAsGroup=10001"],
  ["pod", "seccompProfile", (p) => p.securityContext?.seccompProfile?.type === "RuntimeDefault", "seccompProfile (set securityContext.seccompProfile.type to RuntimeDefault)"],
  ["container", "allowPrivilegeEscalation", (c) => c.securityContext?.allowPrivilegeEscalation === false, "allowPrivilegeEscalation != false (set securityContext.allowPrivilegeEscalation=false)"],
  ["container", "capabilities", (c) => sameJson(c.securityContext?.capabilities?.drop, ["ALL"]), "unrestricted capabilities (set securityContext.capabilities.drop=[\"ALL\"])"],
];

test("apps.yaml: each app has its own ServiceAccount with no token, and meets restricted", () => {
  const all = docs("apps.yaml");
  for (const app of ["daftar-api", "daftar-web"]) {
    const sa = all.find((x) => x.kind === "ServiceAccount" && x.metadata?.name === app);
    assert.ok(sa, `apps.yaml: no ServiceAccount ${app}; the app runs as default, with a token it never uses`);
    assert.equal(sa.automountServiceAccountToken, false, `apps.yaml: ServiceAccount ${app} needs automountServiceAccountToken: false`);
    const d = all.find((x) => x.kind === "Deployment" && x.metadata?.name === app);
    assert.ok(d, `apps.yaml: no Deployment ${app}`);
    const pod = d.spec?.template?.spec ?? {};
    assert.equal(pod.serviceAccountName, app, `apps.yaml: Deployment ${app} needs serviceAccountName: ${app}`);
    const missing = [];
    for (const [where, , ok, msg] of RESTRICTED) {
      if (where === "pod" && !ok(pod)) missing.push(msg);
      if (where === "container") for (const c of pod.containers ?? []) if (!ok(c)) missing.push(`container ${c.name}: ${msg}`);
    }
    assert.deepEqual(missing, [], `apps.yaml: Deployment ${app} does not meet restricted:\n  ${missing.join("\n  ")}`);
    for (const c of pod.containers ?? []) {
      const r = c.resources ?? {};
      assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, `apps.yaml: container ${c.name} needs requests and limits`);
      if (c.securityContext?.readOnlyRootFilesystem === true) {
        assert.ok((c.volumeMounts ?? []).some((m) => m.mountPath === "/tmp"), `apps.yaml: container ${c.name} has a read-only root, so keep the emptyDir at /tmp mounted`);
      }
    }
  }
});

test("namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline", () => {
  const k = one("namespaces.yaml", "Namespace", "kapra").metadata.labels ?? {};
  assert.equal(k["pod-security.kubernetes.io/enforce"], "restricted", "namespaces.yaml: kapra only warns about restricted; enforce it (apply after apps.yaml)");
  const d = one("namespaces.yaml", "Namespace", "kapra-data").metadata.labels ?? {};
  assert.equal(d["pod-security.kubernetes.io/enforce"], "baseline", "namespaces.yaml: keep kapra-data at enforce: baseline (Postgres runs as root)");
});

function policy(file) {
  const p = docs(path.join("policies", file)).find((x) => x.kind === "NetworkPolicy");
  assert.ok(p, `policies/${file}: no NetworkPolicy`);
  return p.spec ?? {};
}

test("policies/: default deny, DNS for every Pod, web to api, and api to Postgres with both selectors in one entry", () => {
  const deny = policy("default-deny.yaml");
  assert.ok(sameJson(deny.podSelector, {}) && sameJson([...(deny.policyTypes ?? [])].sort(), ["Egress", "Ingress"]) && !deny.ingress && !deny.egress, "policies/default-deny.yaml: keep it as given, every Pod, both directions, no rules");
  const dns = policy("allow-dns.yaml");
  assert.ok(sameJson(dns.podSelector ?? {}, {}), "policies/allow-dns.yaml: the DNS allow selects only the api Pods");
  const w2a = policy("allow-web-to-api.yaml");
  const from = w2a.ingress?.[0]?.from?.[0]?.podSelector?.matchLabels ?? {};
  assert.equal(from.app, "daftar-web", "policies/allow-web-to-api.yaml: no Pod carries app: web");
  const weg = policy("allow-web-egress.yaml");
  assert.equal(weg.egress?.[0]?.to?.[0]?.podSelector?.matchLabels?.app, "daftar-api", "policies/allow-web-egress.yaml: keep it as given, web to api on 8080");
  const db = policy("allow-api-to-db.yaml");
  const to = db.egress?.[0]?.to ?? [];
  assert.equal(to.length, 1, "policies/allow-api-to-db.yaml: two entries mean OR: remove the dash before podSelector");
  assert.equal(to[0].namespaceSelector?.matchLabels?.["kubernetes.io/metadata.name"], "kapra-data", "policies/allow-api-to-db.yaml: the entry selects the namespace kapra-data");
  assert.equal(to[0].podSelector?.matchLabels?.app, "postgres", "policies/allow-api-to-db.yaml: the entry selects app: postgres");
  for (const f of fs.readdirSync(path.join(dir(), "policies")).filter((n) => /\.ya?ml$/.test(n))) {
    const s = policy(f);
    for (const r of s.egress ?? []) assert.ok(r.to, `policies/${f}: an egress rule without to allows every destination`);
    for (const r of s.ingress ?? []) assert.ok(r.from, `policies/${f}: an ingress rule without from allows every source`);
  }
});

// ---------------------------------------------------------------------------
// Facts written by run.mjs --record

const GOALS = {
  ...Object.fromEntries(QUESTIONS.map(([n, , , g]) => [n, g])),
  wide_bindings_to_kapra: 0,
  api_service_account: "daftar-api",
  web_service_account: "daftar-web",
  api_automount: false,
  web_automount: false,
  token_volumes: 0,
  kapra_enforce: "restricted",
  kapra_data_enforce: "baseline",
  plain_pod_admitted: false,
  api_ready: 2,
  web_ready: 1,
  web_dns: "allowed",
  web_items_status: 200,
  api_to_postgres: "allowed",
  web_to_postgres: "blocked",
  intruder_dns: "allowed",
  intruder_to_api: "blocked",
  intruder_to_postgres: "blocked",
  outsider_to_api: "blocked",
  outsider_to_postgres: "blocked",
  policies_kapra: 5,
  policies_match_files: true,
};

test("facts: every right, token, level, probe and policy meets its goal", live, () => {
  assert.equal(PROBES.length, 9);
  const f = readFacts();
  const wrong = [];
  for (const [name, want] of Object.entries(GOALS)) {
    const v = f[`${P}.${name}`];
    if (v === undefined) wrong.push(`${P}.${name} is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record`);
    else if (v !== want) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(want)}`);
  }
  if (typeof f[`${P}.blocked_error`] !== "string") wrong.push(`${P}.blocked_error is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
