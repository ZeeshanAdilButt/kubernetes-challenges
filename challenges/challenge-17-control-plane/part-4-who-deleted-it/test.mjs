// test.mjs: challenge 17 part 4. Run: node --test challenges/challenge-17-control-plane/part-4-who-deleted-it/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts, factsPath } from "../../../toolkit/facts.js";
import { POLICY_QUESTIONS, policyLevel, parseAuditLines, analyzeAudit, containerStartedMs, gitUnavailable, guessCommittedBeforeRun } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c17" : false;

const RUN = "node challenges/challenge-17-control-plane/part-4-who-deleted-it/run.mjs";
const noGit = gitUnavailable(here);
// The policy you fix is the shared audit/audit-policy.yaml (an audit-policy.yaml in KC_PART_DIR wins).
const policyFile = fs.existsSync(path.join(partDir, "audit-policy.yaml")) ? path.join(partDir, "audit-policy.yaml") : path.join(here, "..", "audit", "audit-policy.yaml");

function fact(name) {
  const facts = readFacts();
  assert.ok(Object.hasOwn(facts, name), `${name} is missing: run ${RUN} first`);
  return facts[name];
}

function policy() {
  assert.ok(fs.existsSync(policyFile), "challenges/challenge-17-control-plane/audit/audit-policy.yaml is missing: restore it with git checkout");
  const p = readYaml(policyFile);
  assert.equal(p?.kind, "Policy", "audit-policy.yaml is not an audit Policy (kind: Policy)");
  assert.equal(p.apiVersion, "audit.k8s.io/v1", "audit-policy.yaml needs apiVersion: audit.k8s.io/v1");
  assert.ok(Array.isArray(p.rules) && p.rules.length > 0, "audit-policy.yaml has no rules");
  return p;
}

// ---------------------------------------------------------------------------
// files

test("files: the policy keeps omitStages: [RequestReceived]", () => {
  assert.deepEqual(policy().omitStages, ["RequestReceived"], "keep omitStages: [RequestReceived], so each request makes one line, not two");
});

test("files: the policy records reads of Secrets at Metadata, never with bodies", () => {
  const level = policyLevel(policy(), POLICY_QUESTIONS.secrets);
  assert.notEqual(level, "Request", "your policy would copy Secret values into the log: put Secrets at Metadata, before any rule with bodies");
  assert.notEqual(level, "RequestResponse", "your policy would copy Secret values into the log: put Secrets at Metadata, before any rule with bodies");
  assert.equal(level, "Metadata", `your policy gives a read of a Secret the level ${level}: keep Secrets at Metadata, so the log says who read which Secret`);
});

test("files: the policy records deletes of Deployments", () => {
  const level = policyLevel(policy(), POLICY_QUESTIONS.deploymentDelete);
  assert.ok(["Metadata", "Request", "RequestResponse"].includes(level), "your policy still hides deletes of Deployments: the first rule that matches them sets level None");
});

test("files: prediction.json holds your guess", () => {
  const p = file("prediction.json");
  assert.ok(fs.existsSync(p), "prediction.json is missing: write { \"first_delete_logged_guess\": true } or false");
  const j = JSON.parse(fs.readFileSync(p, "utf8"));
  assert.equal(typeof j.first_delete_logged_guess, "boolean", "write your guess in prediction.json: will the starter policy record Amina's delete, true or false? Then commit it before the delete");
});

test("files: every line of findings.md is filled in", () => {
  const p = file("findings.md");
  assert.ok(fs.existsSync(p), "findings.md is missing: it came with the challenge, restore it with git checkout");
  const text = fs.readFileSync(p, "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
  assert.ok(text.split("\n").filter((l) => /^\s*\d+\.\s+\S/.test(l)).length >= 5, "fill in every ____ in findings.md (5 numbered lines expected)");
});

// ---------------------------------------------------------------------------
// git

test("git: your guess was committed before the run", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git history" : process.env.KC_PART_DIR ? "KC_PART_DIR is set: the guess under test is not the committed one" : noGit ?? false }, () => {
  const r = guessCommittedBeforeRun(path.join(here, "prediction.json"), factsPath(), "c17.p4");
  assert.ok(r.ok, r.message);
});

// ---------------------------------------------------------------------------
// logic: first match and the log search (no cluster)

test("logic: first match, as the API server applies it", () => {
  const starter = {
    rules: [
      { level: "None", resources: [{ group: "apps", resources: ["deployments", "replicasets"] }] },
      { level: "RequestResponse", resources: [{ group: "", resources: ["secrets"] }] },
      { level: "None", users: ["system:kube-proxy"], verbs: ["watch"] },
      { level: "Metadata" },
    ],
  };
  assert.equal(policyLevel(starter, POLICY_QUESTIONS.deploymentDelete), "None");
  assert.equal(policyLevel(starter, POLICY_QUESTIONS.secrets), "RequestResponse");
  assert.equal(policyLevel(starter, POLICY_QUESTIONS.proxyWatch), "None");
  assert.equal(policyLevel(starter, { ...POLICY_QUESTIONS.secrets, resource: "configmaps" }), "Metadata");
  const urls = { rules: [{ level: "None", nonResourceURLs: ["/healthz*"] }, { level: "Metadata" }] };
  assert.equal(policyLevel(urls, POLICY_QUESTIONS.secrets), "Metadata", "a nonResourceURLs rule never matches a resource request");
  assert.equal(policyLevel(urls, { user: "x", verb: "get", nonResourceURL: "/healthz/etcd" }), "None");
  const ns = { rules: [{ level: "Request", namespaces: ["kube-system"] }, { level: "Metadata" }] };
  assert.equal(policyLevel(ns, POLICY_QUESTIONS.deploymentDelete), "Metadata");
  assert.equal(policyLevel({ rules: [{ level: "Request", userGroups: ["kapra-devs"], verbs: ["delete"] }] }, POLICY_QUESTIONS.deploymentDelete), "Request");
  assert.equal(policyLevel({ rules: [] }, POLICY_QUESTIONS.secrets), "None");
});

test("logic: the log search finds the delete, the garbage collector and the refused read", () => {
  const ev = (time, user, verb, resource, name, code, extra = {}) => JSON.stringify({
    kind: "Event", level: "Metadata", stage: "ResponseComplete", stageTimestamp: time, verb,
    user: { username: user }, objectRef: { resource, namespace: "c17", name }, responseStatus: { code }, ...extra,
  });
  const text = [
    ev("2026-11-15T12:00:00.100000Z", "amina", "delete", "deployments", "daftar-api", 200),
    "not json",
    ev("2026-11-15T12:31:07.214406Z", "amina", "delete", "deployments", "daftar-api", 200, { level: "RequestResponse", responseObject: {} }),
    ev("2026-11-15T12:31:08.001000Z", "system:serviceaccount:kube-system:generic-garbage-collector", "delete", "replicasets", "daftar-api-6c9f8d7b5", 200),
    ev("2026-11-15T12:33:00.000000Z", "amina", "get", "secrets", "db-password", 403),
  ].join("\n");
  const start = containerStartedMs({ status: { startedAt: "2026-11-15T12:30:01.123456789Z" } });
  const a = analyzeAudit(parseAuditLines(text), start);
  assert.equal(a.foundBeforeFix, true);
  assert.equal(a.delete.user, "amina");
  assert.equal(a.delete.time, "2026-11-15T12:31:07.214406Z");
  assert.equal(a.rsDelete.user, "system:serviceaccount:kube-system:generic-garbage-collector");
  assert.deepEqual([a.secretGet.level, a.secretGet.code, a.secretGet.bodyLogged], ["Metadata", 403, false]);
  assert.equal(analyzeAudit(parseAuditLines(text), Date.parse("2026-11-15T13:00:00Z")).delete, null);
});

// ---------------------------------------------------------------------------
// facts (written by run.mjs)

test("facts: the starter policy hid the first delete", { skip: needsRun }, () => {
  assert.equal(fact("c17.p4.found_before_fix"), false, "a delete of Deployments by amina was logged before the last API server start: the starter policy should have hidden it");
});

test("facts: the log names amina for the delete of daftar-api, with 200", { skip: needsRun }, () => {
  assert.equal(fact("c17.p4.delete_user"), "amina", "the delete of daftar-api after the restart was not by amina: delete it with --context amina@kc-c17");
  assert.equal(fact("c17.p4.delete_code"), 200, "the delete of daftar-api did not answer 200");
});

test("facts: the garbage collector deleted the ReplicaSet", { skip: needsRun }, () => {
  assert.equal(fact("c17.p4.rs_delete_user"), "system:serviceaccount:kube-system:generic-garbage-collector", "the ReplicaSet delete after Amina's was not by the garbage collector");
});

test("facts: Amina's refused read is logged at Metadata, with no body", { skip: needsRun }, () => {
  assert.equal(fact("c17.p4.secret_get_level"), "Metadata", "Amina's read of db-password was not logged at Metadata: fix the policy and restart the API server, then read again");
  assert.equal(fact("c17.p4.secret_get_code"), 403, "Amina's read of db-password should be refused with 403");
  assert.equal(fact("c17.p4.secret_body_logged"), false, "the log holds a body for a Secret request: Secrets belong at Metadata");
});
