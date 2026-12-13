// Challenge 12 part 3: your policy and the facts of both runs.
//
//   node --test challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs
//
// The policy is graded by what the API server did with the five Pods (the facts of run.mjs),
// not by the text of your expression. One check reads policy.yaml itself. The last check looks
// at the live cluster for a leftover webhook, and is skipped when kc-c12 no longer exists.

import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { kindRun, unguardedRun } from "../../../toolkit/kube.js";
import { readFacts } from "../../../toolkit/facts.js";
import { readYamlAll } from "../../../toolkit/yaml.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const P3 = "challenges/challenge-12-internals/part-3-an-admission-policy";
const MISSING = `run node ${P3}/run.mjs and node ${P3}/run.mjs webhook first`;

test("policy.yaml: the binding refuses, and selects only c12", () => {
  const docs = readYamlAll(path.join(here, "policy.yaml"));
  const binding = docs.find((d) => d?.kind === "ValidatingAdmissionPolicyBinding");
  assert.ok(binding, "policy.yaml has no ValidatingAdmissionPolicyBinding");
  assert.deepEqual(binding.spec?.validationActions, ["Deny"], "the binding only warns: change validationActions to [Deny]");
  assert.deepEqual(binding.spec?.matchResources?.namespaceSelector?.matchLabels, { "kubernetes.io/metadata.name": "c12" }, "the binding must select only the namespace c12");
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: ${MISSING}`);
    return facts[key];
  };

  test("the binding denies", () => {
    assert.equal(need("c12.p3.binding_actions"), "Deny", "the binding only warns: change validationActions to [Deny]");
  });

  test("the five Pods", () => {
    const denied = need("c12.p3.denied");
    const want = ["latest", "port-no-tag", "untagged"];
    const through = want.filter((n) => !String(denied).split(",").includes(n));
    assert.ok(through.length === 0 && denied === want.join(","), `the policy still lets ${through.join(", ") || "the wrong Pods"} through: check the part after the last / and the latest tag (denied: ${denied || "none"})`);
    assert.equal(need("c12.p3.allowed"), "digest,pinned", "the policy refuses a Pod it should allow: a version tag or a digest is enough");
    assert.equal(need("c12.p3.default_ns_latest_allowed"), true, "the :latest Pod was refused in default: the binding must select only c12");
    assert.equal(need("c12.p3.denial_names_policy"), true, "the denial message does not name ValidatingAdmissionPolicy 'c12-pinned-images'");
  });

  test("the broken webhook drill", () => {
    assert.equal(need("c12.p3.webhook_fail_closed"), true, "the create in c12 was not refused with failed calling webhook");
    assert.equal(need("c12.p3.reads_still_work"), true, "the read in c12 failed while the webhook was installed");
    assert.equal(need("c12.p3.other_namespace_unaffected"), true, "the create in default failed: the webhook must select only c12");
    assert.equal(need("c12.p3.webhook_fail_open"), true, "with failurePolicy Ignore the create in c12 was still refused");
    assert.equal(need("c12.p3.webhook_removed"), true, `the broken webhook is still installed: kubectl delete -f ${P3}/webhook.yaml`);
  });
});

const kind = kindRun(["get", "clusters"]);
const live = kind.code === 0 && kind.stdout.split("\n").map((s) => s.trim()).includes("kc-c12");
const skip = kind.code === 127 ? "kind is not installed here: live check skipped, facts checked" : !live ? "kc-c12 does not exist: live check skipped, facts checked" : false;

test("no broken webhook is left on kc-c12", { skip }, () => {
  const r = unguardedRun("kubectl", ["--context", "kind-kc-c12", "get", "validatingwebhookconfiguration", "c12-broken-checker", "--ignore-not-found", "-o", "name"]);
  assert.equal(r.code, 0, `kubectl could not read kind-kc-c12: ${r.stderr.trim()}`);
  assert.equal(r.stdout.trim(), "", `the broken webhook is still installed: kubectl delete -f ${P3}/webhook.yaml`);
});
