// Lab 24.4: the checks.
//
//   node --test challenges/lab-24-4-gitops-with-a-policy/test.mjs
//
// File checks: the Application, the policy, no plain Secret in the lab's tracked files, the
// SealedSecret and the debug Deployment in the overlay, findings.md. Fact checks: the twenty
// facts run.mjs writes.
//
// KC_STATIC_ONLY=1 skips the fact checks. KC_LAB_DIR=<folder> reads the files from another
// folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, labDir, overlayResources, plainSecretFiles } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs on kc-c24 with the three tools (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;
const file = (rel) => path.join(labDir(), rel);
const docs = (rel) => parseAll(fs.readFileSync(file(rel), "utf8")).filter(Boolean);

test("gitops/apps/kapra-shop.yaml: your repository, and self-heal", () => {
  const app = docs("gitops/apps/kapra-shop.yaml").find((d) => d.kind === "Application");
  assert.ok(!/YOUR-NAME/.test(app.spec?.source?.repoURL ?? ""), "put your repository in repoURL");
  assert.equal(app.spec?.syncPolicy?.automated?.selfHeal, true, "kapra-shop.yaml: set syncPolicy.automated.selfHeal: true, so a hand edit is put back from Git");
});

test("policy/require-requests-limits.yaml: Deny, for kapra-shop only", () => {
  const p = docs("policy/require-requests-limits.yaml").find((d) => d.kind === "ValidatingPolicy");
  assert.deepEqual(p.spec?.validationActions, ["Deny"], "the policy only audits: set validationActions to [Deny]");
  const exprs = p.spec?.matchConstraints?.namespaceSelector?.matchExpressions ?? [];
  const ok = exprs.length === 1 && exprs[0].key === "kubernetes.io/metadata.name" && exprs[0].operator === "In" && JSON.stringify(exprs[0].values) === JSON.stringify(["kapra-shop"]);
  assert.ok(ok, "the policy matches every Namespace, Argo CD's own included: add a namespaceSelector whose In list is exactly kapra-shop");
});

test("no plain Secret in the lab's files", () => {
  const plain = plainSecretFiles(labDir());
  assert.deepEqual(plain, [], `a plain Secret is in Git: ${plain.join(", ")}; git rm it and seal the password instead`);
});

test("the shop overlay: a SealedSecret daftar-db, and daftar-debug with requests and limits", () => {
  const res = overlayResources(labDir());
  assert.ok(fs.existsSync(file("gitops/overlays/shop/sealed-db.yaml")), "gitops/overlays/shop/sealed-db.yaml is missing: seal the password with kubeseal");
  const s = docs("gitops/overlays/shop/sealed-db.yaml").find((d) => d.kind === "SealedSecret");
  assert.ok(s && s.metadata?.name === "daftar-db" && s.metadata?.namespace === "kapra-shop", "sealed-db.yaml: a SealedSecret named daftar-db in kapra-shop");
  assert.ok(res.includes("sealed-db.yaml"), "list sealed-db.yaml in gitops/overlays/shop/kustomization.yaml");
  assert.ok(fs.existsSync(file("gitops/overlays/shop/debug.yaml")) && res.includes("debug.yaml"), "copy starter/debug.yaml to gitops/overlays/shop/ and list it in the overlay");
  const d = docs("gitops/overlays/shop/debug.yaml").find((x) => x.kind === "Deployment");
  for (const c of d.spec.template.spec.containers) {
    const r = c.resources ?? {};
    assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, `debug.yaml: container ${c.name} needs CPU and memory requests and limits, or the policy refuses it`);
  }
});

test("findings.md: every blank filled in, and the refusal quoted", () => {
  const text = fs.readFileSync(file("findings.md"), "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
  const two = (text.match(/^2\.\s.*?:\s*(.*)$/m)?.[1] ?? "");
  assert.match(two, /require-requests-limits/, "findings.md line 2: quote the sync message, which names the policy require-requests-limits");
});

const GOALS = {
  argocd_version: "v3.6.1",
  kyverno_version: "v1.20.0",
  sealed_secrets_version: "0.41.2",
  repo_matches_origin: true,
  app_synced: true,
  app_healthy: true,
  revision_is_origin_main: true,
  self_heal: true,
  policy_actions: "Deny",
  nolimits_refused_in_shop: true,
  outside_admitted: true,
  argocd_restart_ok: true,
  debug_ready_with_limits: true,
  debug_in_app: true,
  secret_from_sealed: true,
  plain_secrets_in_git: 0,
};

test("facts: the tools, the sync, self-heal, the policy and the secret", live, () => {
  const f = readFacts();
  const wrong = [];
  const all = [...Object.keys(GOALS), "git_revision", "drift_revert_s", "refusal_message_seen", "minutes"];
  for (const name of all) if (f[`${P}.${name}`] === undefined) wrong.push(`${P}.${name} is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs`);
  for (const [name, want] of Object.entries(GOALS)) {
    const v = f[`${P}.${name}`];
    if (v !== undefined && v !== want) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(want)}`);
  }
  const rev = f[`${P}.git_revision`];
  if (rev !== undefined && !(typeof rev === "string" && rev.length === 7)) wrong.push(`${P}.git_revision should be 7 characters`);
  const d = f[`${P}.drift_revert_s`];
  if (d !== undefined && !(typeof d === "number" && d < 120)) wrong.push(`${P}.drift_revert_s is ${JSON.stringify(d)}: self-heal should put the scale back within 120 s`);
  const m = f[`${P}.minutes`];
  if (m !== undefined && !(m > 0)) wrong.push(`${P}.minutes is ${JSON.stringify(m)}: run setup.mjs at the start`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
