// test.mjs: challenge 20 part 3. Run: node --test challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { allContainersSized, gitopsFile, inGitRepo, lastCommitOf } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c20" : false;

const RUN = "node challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/run.mjs";
// gitops/ is shared by the four parts; reference/gitops/<folder> replaces a whole folder (see ../lib.mjs).
const gitops = (rel) => gitopsFile(rel, process.env.KC_PART_DIR ? partDir : null);
const policy = () => readYaml(file("require-requests-limits.yaml"));

test("files: the policy denies (validationActions: [Deny])", () => {
  const actions = policy()?.spec?.validationActions;
  assert.deepEqual(actions, ["Deny"], `require-requests-limits.yaml has validationActions ${JSON.stringify(actions)}: the policy only audits: set validationActions to Deny`);
});

test("files: the policy selects only daftar-dev, daftar-prod and daftar-chart", () => {
  const sel = policy()?.spec?.matchConstraints?.namespaceSelector;
  assert.ok(sel, "require-requests-limits.yaml has no namespaceSelector under matchConstraints: in Deny it would reach every Namespace its rules match, argocd included. Add the namespaceSelector from chapter 20.5");
  const exprs = sel.matchExpressions ?? [];
  const e = exprs.find((x) => x?.key === "kubernetes.io/metadata.name");
  assert.ok(e, "namespaceSelector: match on the key kubernetes.io/metadata.name, the label every Namespace has");
  assert.equal(e.operator, "In", "namespaceSelector: use operator In with the three app Namespaces");
  assert.deepEqual([...(e.values ?? [])].sort(), ["daftar-chart", "daftar-dev", "daftar-prod"], `namespaceSelector values are ${JSON.stringify(e.values)}: want exactly daftar-dev, daftar-prod and daftar-chart (never kube-system, argocd or kyverno)`);
  assert.equal(exprs.length, 1, "namespaceSelector: one expression, the In list");
});

test("files: the policy still checks CPU and memory requests and limits on Pods", () => {
  const p = policy();
  assert.equal(p?.kind, "ValidatingPolicy", "require-requests-limits.yaml: keep kind ValidatingPolicy (policies.kyverno.io/v1)");
  assert.equal(p?.metadata?.name, "require-requests-limits", "keep the name require-requests-limits: run.mjs and the chapter look for it");
  const expr = (p?.spec?.validations ?? []).map((v) => v?.expression ?? "").join(" ");
  for (const f of ["requests.cpu", "requests.memory", "limits.cpu", "limits.memory"]) assert.ok(expr.includes(f), `the validation expression no longer checks ${f}`);
  const ctl = p?.spec?.autogen?.podControllers?.controllers ?? [];
  assert.ok(ctl.includes("deployments"), "autogen.podControllers.controllers must include deployments, so a Deployment is refused before its Pods");
});

test("files: gitops/overlays/dev/debug.yaml sets requests and limits and is in the dev overlay", () => {
  const f = gitops("overlays/dev/debug.yaml");
  assert.ok(fs.existsSync(f), "gitops/overlays/dev/debug.yaml is missing: cp the part's debug.yaml into the dev overlay");
  const d = readYamlAll(f).find((x) => x?.kind === "Deployment");
  assert.equal(d?.metadata?.name, "daftar-debug", "gitops/overlays/dev/debug.yaml: the Deployment daftar-debug");
  assert.ok(allContainersSized(d?.spec?.template?.spec), "gitops/overlays/dev/debug.yaml: every container needs CPU and memory requests and limits (the base uses requests cpu 50m, memory 64Mi, limits cpu 200m, memory 128Mi)");
  const res = readYaml(gitops("overlays/dev/kustomization.yaml"))?.resources ?? [];
  assert.ok(res.includes("debug.yaml"), "gitops/overlays/dev/kustomization.yaml: add debug.yaml to resources");
});

test("files: prediction.json holds your guess (true or false)", () => {
  const f = file("prediction.json");
  assert.ok(fs.existsSync(f), "prediction.json is missing");
  const v = JSON.parse(fs.readFileSync(f, "utf8")).audit_refuses_nolimits_pod;
  assert.equal(typeof v, "boolean", "prediction.json: write true or false for audit_refuses_nolimits_pod, then commit it before you apply the policy");
});

test("git: prediction.json is committed", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git history" : !inGitRepo(here) ? "not a git repository here" : process.env.KC_PART_DIR ? "KC_PART_DIR is set: the reference build checks files, not your commits" : false }, () => {
  assert.ok(lastCommitOf(path.join(here, "prediction.json")), "prediction.json is not committed: git add it and commit, before you apply the policy");
});

const EXPECT = {
  kyverno_version: "v1.20.0",
  policy_actions: "Deny",
  audit_admitted: true,
  deny_refused: true,
  refusal_message_seen: true,
  with_limits_admitted: true,
  outside_scope_admitted: true,
  argocd_restart_ok: true,
  dev_synced_with_debug: true,
};

test("facts: the eleven c20.p3 facts exist with the expected values", { skip: needsRun }, () => {
  const facts = readFacts();
  for (const f of [...Object.keys(EXPECT), "node_mem_mb", "prediction_audit_refuses"]) {
    assert.ok(Object.hasOwn(facts, `c20.p3.${f}`), `c20.p3.${f} is missing: run ${RUN}`);
  }
  for (const [f, want] of Object.entries(EXPECT)) {
    assert.equal(facts[`c20.p3.${f}`], want, `c20.p3.${f} is ${JSON.stringify(facts[`c20.p3.${f}`])}, want ${JSON.stringify(want)}`);
  }
  const mem = facts["c20.p3.node_mem_mb"];
  assert.ok(typeof mem === "number" && mem > 0, `c20.p3.node_mem_mb is ${JSON.stringify(mem)}, want a positive number`);
  assert.equal(typeof facts["c20.p3.prediction_audit_refuses"], "boolean", "c20.p3.prediction_audit_refuses: copied from prediction.json, true or false");
});
