// Challenge 8 part 1 test: your RBAC files, then the answers run.mjs recorded.
//
//   node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs
//
// "files" reads the files in this folder; "facts" reads facts.json (written by run.mjs).

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const file = (name) => new URL(`./${name}`, import.meta.url);
const RUN = "node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record";

function docs(name) {
  return readYamlAll(file(name)).filter(Boolean);
}

function find(list, kind, name, namespace) {
  return list.find((d) => d.kind === kind && d.metadata?.name === name && (namespace === undefined || d.metadata?.namespace === namespace));
}

describe("files", () => {
  test("inherited.yaml is gone", () => {
    assert.ok(!fs.existsSync(file("inherited.yaml")),
      "inherited.yaml is still here: it binds kapra:default to read Secrets in every Namespace. Delete it from the cluster with kubectl delete -f, then from Git with git rm");
  });

  test("serviceaccounts.yaml: daftar-api has no token, kapra-deployer exists", () => {
    const list = docs("serviceaccounts.yaml");
    const api = find(list, "ServiceAccount", "daftar-api", "kapra");
    assert.ok(api, "serviceaccounts.yaml has no ServiceAccount daftar-api in namespace kapra");
    assert.equal(api.automountServiceAccountToken, false,
      "daftar-api never calls the API server, so set automountServiceAccountToken: false on its ServiceAccount");
    assert.ok(find(list, "ServiceAccount", "kapra-deployer", "kapra"), "serviceaccounts.yaml has no ServiceAccount kapra-deployer in namespace kapra");
  });

  test("deployer-rbac.yaml: a Role in kapra with least privilege", () => {
    const list = docs("deployer-rbac.yaml");
    assert.ok(!list.some((d) => d.kind === "ClusterRole" || d.kind === "ClusterRoleBinding"),
      "deployer-rbac.yaml has a ClusterRole or ClusterRoleBinding: the deployer needs a Role and a RoleBinding in kapra only");
    const role = find(list, "Role", "deployer", "kapra");
    assert.ok(role, "deployer-rbac.yaml has no Role deployer in namespace kapra");
    const rules = role.rules ?? [];
    for (const r of rules) {
      for (const key of ["apiGroups", "resources", "verbs", "resourceNames"]) {
        assert.ok(!(r[key] ?? []).includes("*"), `a rule uses * in ${key}: name each group, resource and verb`);
      }
      assert.ok(!(r.resources ?? []).includes("secrets"), "a rule names secrets: the deployer must not read Secrets directly");
    }
    const deployRule = rules.find((r) => (r.resources ?? []).includes("deployments"));
    assert.ok(deployRule, "no rule names deployments");
    assert.ok((deployRule.apiGroups ?? []).includes("apps"),
      "deployments and replicasets are in the API group apps, not the core group \"\": the rule matches nothing");
    assert.ok((deployRule.verbs ?? []).includes("patch"), "the deployments rule does not include the verb patch");
    const rsRule = rules.find((r) => (r.resources ?? []).includes("replicasets"));
    if (rsRule) {
      assert.ok((rsRule.apiGroups ?? []).includes("apps"),
        "deployments and replicasets are in the API group apps, not the core group \"\": the rule matches nothing");
    }
  });

  test("deployer-rbac.yaml: RoleBinding deployer gives Role deployer to kapra:kapra-deployer", () => {
    const rb = find(docs("deployer-rbac.yaml"), "RoleBinding", "deployer", "kapra");
    assert.ok(rb, "deployer-rbac.yaml has no RoleBinding deployer in namespace kapra");
    assert.equal(rb.roleRef?.kind, "Role", "RoleBinding deployer must point at the Role deployer, not a ClusterRole");
    assert.equal(rb.roleRef?.name, "deployer", "RoleBinding deployer must point at the Role deployer");
    assert.ok((rb.subjects ?? []).some((s) => s.kind === "ServiceAccount" && s.name === "kapra-deployer" && s.namespace === "kapra"),
      "RoleBinding deployer must name the ServiceAccount kapra-deployer in namespace kapra");
  });

  test("prediction.json has three guesses", () => {
    const p = JSON.parse(fs.readFileSync(file("prediction.json"), "utf8"));
    for (const k of ["deployer_patch_deployments_kapra", "deployer_patch_deployments_default", "deployer_get_secrets_kapra"]) {
      assert.equal(typeof p[k], "boolean", "write your three guesses in prediction.json and commit them before the run");
    }
  });
});

describe("facts", () => {
  const GOALS = {
    "c8.p1.default_list_secrets_all_ns": false,
    "c8.p1.default_get_secrets_kapra_data": false,
    "c8.p1.api_get_secrets_kapra": false,
    "c8.p1.api_automount_token": false,
    "c8.p1.deployer_patch_deployments_kapra": true,
    "c8.p1.deployer_patch_deployments_default": false,
    "c8.p1.deployer_get_secrets_kapra": false,
    "c8.p1.deployer_create_pods_kapra": false,
    "c8.p1.wide_bindings_to_kapra": 0,
  };
  for (const [name, goal] of Object.entries(GOALS)) {
    test(`${name} is ${goal}`, () => {
      const facts = readFacts();
      assert.ok(name in facts, `${name} is missing: run ${RUN}`);
      assert.equal(facts[name], goal, `${name} is ${facts[name]}, the goal is ${goal}`);
    });
  }
  test("c8.p1.predictions_right is recorded", () => {
    const facts = readFacts();
    assert.ok("c8.p1.predictions_right" in facts, `c8.p1.predictions_right is missing: run ${RUN}`);
    assert.equal(typeof facts["c8.p1.predictions_right"], "number");
  });
});
