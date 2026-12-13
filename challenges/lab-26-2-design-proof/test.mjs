// Lab 26.2: the checks.
//
//   node --test challenges/lab-26-2-design-proof/test.mjs
//
// File checks: DESIGN.md, prediction.json and the four manifests you fix. Live checks (after the
// context guard, kind-kc-c26 only; skipped when kc-c26 is gone): the debug binding is gone from
// the cluster and the budget allows a disruption. Fact checks: what run.mjs drain and fence
// wrote. No test asserts a time.
//
// KC_STATIC_ONLY=1 skips the live and fact checks. KC_LAB_DIR=<folder> reads the files from
// another folder (used to check the reference answer).

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, kubectlRun } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, MODULE, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const P = `l${LAB}`;
const file = (rel) => path.join(labDir(), rel);
const docs = (rel) => parseAll(fs.readFileSync(file(rel), "utf8")).filter(Boolean);

const HEADINGS = ["Requirements and numbers", "The design", "Claim 1: the storefront survives a drain", "Claim 2: one tenant cannot reach another", "What I did not prove", "Costs and what I would change at 1,000 sellers"];

/** The text under one ## heading of a markdown file. */
export function section(text, heading) {
  const i = text.indexOf(`## ${heading}`);
  if (i === -1) return null;
  const rest = text.slice(i + heading.length + 3);
  const j = rest.search(/^## /m);
  return (j === -1 ? rest : rest.slice(0, j)).trim();
}

test("DESIGN.md: six sections, the brief's numbers, both proofs and what you did not prove", () => {
  const text = fs.readFileSync(file("DESIGN.md"), "utf8");
  for (const h of HEADINGS) assert.ok(section(text, h) !== null, `DESIGN.md: the heading ## ${h} is missing`);
  assert.ok(!/TODO/.test(text), "DESIGN.md: replace every TODO with your own answer");
  const words = text.split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 400, `DESIGN.md has ${words} words; a design answer needs at least 400`);
  const nums = [/\b200\b/, /\b1,?000\b/, /\b300\b/].filter((re) => re.test(text)).length;
  assert.equal(nums, 3, "DESIGN.md: use the brief's numbers (200 sellers, 1,000 next year, 300 requests a second)");
  assert.ok(/PodDisruptionBudget/.test(text) && /NetworkPolicy/.test(text), "DESIGN.md: name the objects that make each claim true (a PodDisruptionBudget, a NetworkPolicy)");
  const notProved = section(text, "What I did not prove") ?? "";
  assert.ok(notProved.split("\n").some((l) => /database/i.test(l) && /node/i.test(l)), "DESIGN.md: under What I did not prove, name the loss of the node that holds the databases");
});

test("prediction.json: both guesses, made before the run", () => {
  const p = JSON.parse(fs.readFileSync(file("prediction.json"), "utf8"));
  assert.ok(Number.isInteger(p.drain_failed_requests_guess) && p.drain_failed_requests_guess >= 0, "prediction.json: drain_failed_requests_guess should be a whole number, 0 or more");
  assert.ok(["blocked", "allowed"].includes(p.cross_tenant_connect_guess), "prediction.json: cross_tenant_connect_guess should be the word blocked or allowed");
});

test("manifests/storefront.yaml: three copies that survive a drain", () => {
  const d = docs("manifests/storefront.yaml").find((x) => x.kind === "Deployment" && x.metadata?.name === "storefront");
  assert.ok(d.spec?.replicas >= 3, "storefront.yaml: one copy cannot survive a drain; run three or more");
  const pod = d.spec.template.spec;
  const c = pod.containers[0];
  assert.equal(c.readinessProbe?.httpGet?.path, "/ready", "storefront.yaml: no readiness probe on /ready, so a new copy gets traffic before it can serve (chapter 6.2)");
  assert.ok(c.lifecycle?.preStop, "storefront.yaml: no preStop, so a copy stops before it leaves the endpoints (chapter 6.4)");
  assert.ok((pod.terminationGracePeriodSeconds ?? 0) >= 15, "storefront.yaml: terminationGracePeriodSeconds should be 15 or more (chapter 6.4)");
  const spread = (pod.topologySpreadConstraints ?? []).find((s) => s.topologyKey === "kubernetes.io/hostname");
  assert.ok(spread && spread.maxSkew === 1 && spread.whenUnsatisfiable === "ScheduleAnyway" && spread.labelSelector?.matchLabels?.app === "storefront", "storefront.yaml: no spread rule by hostname (maxSkew 1, ScheduleAnyway, app: storefront), so all copies may sit on one node (chapter 15.4)");
  assert.ok(pod.securityContext?.runAsNonRoot === true && c.securityContext?.allowPrivilegeEscalation === false, "storefront.yaml: keep the restricted securityContext from the starter");
});

test("manifests/pdb.yaml: a budget that lets the drain take one copy at a time", () => {
  const b = docs("manifests/pdb.yaml").find((x) => x.kind === "PodDisruptionBudget");
  assert.ok(b, "pdb.yaml holds no PodDisruptionBudget (chapter 12.2)");
  assert.ok(b.metadata?.name === "storefront" && b.metadata?.namespace === "stallbook" && b.spec?.selector?.matchLabels?.app === "storefront", "pdb.yaml: a budget storefront in stallbook that selects app: storefront");
  assert.ok(b.spec?.maxUnavailable === 1 || b.spec?.minAvailable === 2, "pdb.yaml: maxUnavailable 1 or minAvailable 2");
});

test("manifests/fence.yaml: in each tenant, deny ingress, then allow api to db and the storefront to api", () => {
  const all = docs("manifests/fence.yaml").filter((x) => x.kind === "NetworkPolicy");
  for (const ns of ["shop-a", "shop-b"]) {
    const pol = (name) => all.find((x) => x.metadata?.name === name && x.metadata?.namespace === ns);
    const deny = pol("default-deny-ingress");
    assert.ok(deny && JSON.stringify(deny.spec?.podSelector ?? null) === "{}" && JSON.stringify(deny.spec?.policyTypes) === JSON.stringify(["Ingress"]) && !deny.spec?.ingress, `fence.yaml: no default-deny-ingress in ${ns} (every Pod, Ingress, no rules; chapter 9.4)`);
    const db = pol("db-from-api");
    assert.ok(db && db.spec?.podSelector?.matchLabels?.app === "db", `fence.yaml: no db-from-api in ${ns} that selects app: db`);
    const from = db.spec?.ingress?.[0]?.from ?? [];
    assert.ok(from.length === 1 && from[0].podSelector?.matchLabels?.app === "api", `fence.yaml: db-from-api in ${ns} should allow only podSelector app: api`);
    assert.ok(!from.some((f) => f.namespaceSelector), `fence.yaml: db-from-api in ${ns} has a namespaceSelector, so another tenant's api can reach this database`);
    assert.ok((db.spec?.ingress?.[0]?.ports ?? []).some((p) => Number(p.port) === 5432), `fence.yaml: db-from-api in ${ns} should allow port 5432`);
    const api = pol("api-from-storefront");
    const af = api?.spec?.ingress?.[0]?.from?.[0]?.namespaceSelector?.matchLabels?.["kubernetes.io/metadata.name"];
    assert.ok(api && api.spec?.podSelector?.matchLabels?.app === "api" && af === "stallbook", `fence.yaml: no api-from-storefront in ${ns} that lets the Namespace stallbook reach app: api`);
  }
});

test("manifests/rbac.yaml: no ClusterRoleBinding", () => {
  const crbs = docs("manifests/rbac.yaml").filter((x) => x.kind === "ClusterRoleBinding").map((x) => x.metadata?.name);
  assert.deepEqual(crbs, [], `rbac.yaml holds a ClusterRoleBinding (${crbs.join(", ")}) that gives every ServiceAccount read on every Secret`);
});

// ---------------------------------------------------------------------------
// The cluster and the facts

function clusterUp() {
  if (STATIC_ONLY) return false;
  const r = spawnSync(process.env.KC_KIND || "kind", ["get", "clusters"], { encoding: "utf8" });
  return !r.error && r.stdout.split("\n").map((s) => s.trim()).includes("kc-c26");
}
const UP = clusterUp();
const live = UP ? {} : { skip: STATIC_ONLY ? "live check: needs the cluster kc-c26 (KC_STATIC_ONLY=1)" : "kc-c26 is gone: the live checks are skipped" };

test("live: the debug binding is gone from the cluster, and the budget allows a disruption", live, () => {
  guard(MODULE, { quiet: true });
  assert.notEqual(kubectlRun(["get", "clusterrolebinding", "debug-tool-secrets"]).code, 0, "debug-tool-secrets is still in the cluster: kubectl apply never deletes an object, so delete it by name");
  const r = kubectlRun(["get", "pdb", "storefront", "-n", "stallbook", "-o", "jsonpath={.status.disruptionsAllowed}"]);
  assert.ok(r.code === 0 && Number(r.stdout) >= 1, `the budget storefront allows ${r.stdout || "no"} disruptions; it must allow at least one`);
});

const facts = STATIC_ONLY ? { skip: "needs run.mjs drain and fence on kc-c26 (KC_STATIC_ONLY=1)" } : {};

test("facts: the drain failed no request, and the fence holds both ways", facts, () => {
  const f = readFacts();
  const want = {
    "drain.failed_requests": 0,
    "drain.uncordoned": true,
    "fence.cross_tenant": "blocked",
    "fence.same_tenant": "allowed",
    "fence.intruder": "blocked",
    "fence.cross_tenant_secret": "no",
    "fence.own_secret": "yes",
  };
  const wrong = [];
  for (const [name, goal] of Object.entries(want)) {
    const v = f[`${P}.${name}`];
    const mode = name.split(".")[0];
    if (v === undefined) wrong.push(`${P}.${name} is missing: node challenges/lab-26-2-design-proof/run.mjs ${mode}`);
    else if (v !== goal) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(goal)}`);
  }
  const m = f[`${P}.drain.min_ready`];
  if (!(typeof m === "number" && m >= 2)) wrong.push(`${P}.drain.min_ready is ${JSON.stringify(m)}: at least two storefront copies must stay ready`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
