// test.mjs: challenge 19 part 1. Run: node --test challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, guardState, kubectlJson, helmRun } from "../../../toolkit/kube.js";
import { answerFileProblems, checkAnswers, chartClusterRoles, canI, ANSWER_KEYS } from "./run.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c19" : false;
const needsCluster = filesOnly ? "KC_FILES_ONLY=1: needs the live cluster kind-kc-c19" : false;

const RUN = "node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs";
const UPGRADE = "helm upgrade headlamp headlamp/headlamp --version 0.46.0 -n headlamp -f challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/headlamp-values.yaml --wait";

function readAnswers() {
  const p = file("answers.json");
  assert.ok(fs.existsSync(p), "answers.json is missing: it holds your four answers");
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch (err) {
    assert.fail(`answers.json is not valid JSON (${err.message})`);
  }
}

function cluster() {
  if (!guardState()) guard(19, { quiet: true });
}

// ---------------------------------------------------------------------------
// Files

test("files: answers.json holds four non-empty answers", () => {
  const problems = answerFileProblems(readAnswers());
  assert.deepEqual(problems, [], `answers.json: ${problems.join("; ")}`);
});

test("files: each answer in answers.json looks like a Pod name or an event reason", () => {
  const a = readAnswers();
  for (const k of ["restarting_pod", "pending_pod"]) {
    if (!a[k]) continue;
    assert.match(a[k], /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/, `answers.json: ${k} "${a[k]}" is not a Pod name: copy the full name from kubectl get pods -n kapra`);
  }
  for (const k of ["restarting_event_reason", "pending_event_reason"]) {
    if (!a[k]) continue;
    assert.match(a[k], /^[A-Z][A-Za-z]+$/, `answers.json: ${k} "${a[k]}" is not an event reason: copy the REASON column of kubectl events -n kapra --types Warning`);
  }
});

test("files: headlamp-values.yaml binds Headlamp to view, not cluster-admin", () => {
  const p = file("headlamp-values.yaml");
  assert.ok(fs.existsSync(p), "headlamp-values.yaml is missing");
  const v = readYaml(p) ?? {};
  const crb = v.clusterRoleBinding ?? {};
  assert.notEqual(crb.clusterRoleName, "cluster-admin", "headlamp-values.yaml binds Headlamp's ServiceAccount to cluster-admin: anyone who reaches the UI can do anything. Set clusterRoleBinding.clusterRoleName to view");
  assert.equal(crb.clusterRoleName, "view", `headlamp-values.yaml: clusterRoleBinding.clusterRoleName is ${JSON.stringify(crb.clusterRoleName)}; set it to view`);
});

test("files: headlamp-values.yaml keeps requests and limits", () => {
  const v = readYaml(file("headlamp-values.yaml")) ?? {};
  const r = v.resources ?? {};
  for (const k of ["cpu", "memory"]) {
    assert.ok(r.requests?.[k], `headlamp-values.yaml: resources.requests.${k} is missing: every container in these challenges has requests and limits`);
    assert.ok(r.limits?.[k], `headlamp-values.yaml: resources.limits.${k} is missing: every container in these challenges has requests and limits`);
  }
});

test("files: viewer.yaml is a ServiceAccount viewer bound to the ClusterRole view", () => {
  const docs = readYamlAll(file("viewer.yaml"));
  const sa = docs.find((d) => d?.kind === "ServiceAccount" && d.metadata?.name === "viewer");
  assert.ok(sa && sa.metadata.namespace === "headlamp", "viewer.yaml: no ServiceAccount viewer in Namespace headlamp (it is given: restore it with git checkout)");
  const crb = docs.find((d) => d?.kind === "ClusterRoleBinding" && d.metadata?.name === "headlamp-viewer");
  assert.ok(crb, "viewer.yaml: no ClusterRoleBinding headlamp-viewer");
  assert.equal(crb.roleRef?.name, "view", "viewer.yaml: headlamp-viewer must bind the ClusterRole view, the read-only role that leaves out Secrets");
  assert.ok((crb.subjects ?? []).some((s) => s.kind === "ServiceAccount" && s.name === "viewer" && s.namespace === "headlamp"), "viewer.yaml: headlamp-viewer must name the ServiceAccount viewer in headlamp");
});

test("files: the answer checker accepts the right answers and refuses BackOff", () => {
  const pods = { items: [
    { metadata: { name: "daftar-report-abc-1", labels: { app: "daftar-report" } }, status: { phase: "Running", containerStatuses: [{ restartCount: 4 }] } },
    { metadata: { name: "daftar-batch-abc-2", labels: { app: "daftar-batch" } }, status: { phase: "Pending" } },
  ] };
  const events = { items: [
    { involvedObject: { name: "daftar-report-abc-1" }, reason: "Unhealthy" },
    { involvedObject: { name: "daftar-report-abc-1" }, reason: "BackOff" },
    { involvedObject: { name: "daftar-batch-abc-2" }, reason: "FailedScheduling" },
  ] };
  const good = { restarting_pod: "daftar-report-abc-1", restarting_event_reason: "Unhealthy", pending_pod: "daftar-batch-abc-2", pending_event_reason: "FailedScheduling" };
  assert.equal(checkAnswers(good, pods, events).filter((r) => r.ok).length, 4);
  const backoff = checkAnswers({ ...good, restarting_event_reason: "BackOff" }, pods, events);
  assert.equal(backoff.find((r) => r.key === "restarting_event_reason").ok, false);
});

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: every answer in answers.json matches kind-kc-c19", { skip: needsCluster }, () => {
  cluster();
  const results = checkAnswers(readAnswers(), kubectlJson(["get", "pods", "-n", "kapra"]), kubectlJson(["get", "events", "-n", "kapra"]));
  const wrong = results.filter((r) => !r.ok).map((r) => r.line);
  assert.deepEqual(wrong, [], `answers.json:\n  ${wrong.join("\n  ")}`);
});

test("cluster: the Headlamp release exists and its ClusterRoleBinding points to view", { skip: needsCluster }, () => {
  cluster();
  const r = helmRun(["list", "-n", "headlamp", "--filter", "^headlamp$", "-o", "json"]);
  const rel = JSON.parse(r.stdout || "[]")[0];
  assert.ok(rel, "no Helm release headlamp in Namespace headlamp: run the helm install of chapter 19.6");
  assert.equal(rel.status, "deployed", `the headlamp release is ${rel.status}, not deployed`);
  const roles = chartClusterRoles(kubectlJson(["get", "clusterrolebindings"]));
  assert.ok(roles.length > 0, "the Headlamp chart made no ClusterRoleBinding: keep clusterRoleBinding.create: true with clusterRoleName: view");
  for (const b of roles) assert.equal(b.role, "view", `ClusterRoleBinding ${b.binding} gives Headlamp's ServiceAccount ${b.role}: set clusterRoleName: view, then run ${UPGRADE}`);
});

test("cluster: viewer can list Pods in kapra but not delete them", { skip: needsCluster }, () => {
  cluster();
  assert.equal(canI("list", "pods"), true, "viewer cannot list Pods in kapra: apply viewer.yaml (kubectl apply -f .../viewer.yaml)");
  assert.equal(canI("delete", "pods"), false, "viewer can delete Pods in kapra: its binding must be the ClusterRole view, nothing more");
});

// ---------------------------------------------------------------------------
// Facts

test("facts: the c19.p1 facts exist and every answer was correct", { skip: needsRun }, () => {
  const facts = readFacts();
  const names = ["k9s_version", "headlamp_chart_version", "headlamp_cluster_role", "viewer_can_list_pods", "viewer_can_delete_pods", "viewer_can_get_secrets", "report_restarts", "answers_correct", "answers_total"];
  for (const n of names) assert.ok(`c19.p1.${n}` in facts, `c19.p1.${n} is missing: run ${RUN}`);
  assert.equal(facts["c19.p1.answers_total"], ANSWER_KEYS.length, `c19.p1.answers_total is ${facts["c19.p1.answers_total"]}, expected ${ANSWER_KEYS.length}: run ${RUN}`);
  assert.equal(facts["c19.p1.answers_correct"], facts["c19.p1.answers_total"], `c19.p1.answers_correct is ${facts["c19.p1.answers_correct"]} of ${facts["c19.p1.answers_total"]}: fix answers.json and run ${RUN} again`);
});

test("facts: Headlamp bound to view, viewer reads Pods but not Secrets", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.ok("c19.p1.headlamp_cluster_role" in facts, `c19.p1.headlamp_cluster_role is missing: run ${RUN}`);
  assert.equal(facts["c19.p1.headlamp_cluster_role"], "view", `c19.p1.headlamp_cluster_role is ${facts["c19.p1.headlamp_cluster_role"]}: set clusterRoleName: view, run ${UPGRADE}, then ${RUN}`);
  assert.equal(facts["c19.p1.headlamp_chart_version"], "0.46.0", `c19.p1.headlamp_chart_version is ${facts["c19.p1.headlamp_chart_version"]}: install chart 0.46.0`);
  assert.equal(facts["c19.p1.viewer_can_list_pods"], true, "c19.p1.viewer_can_list_pods is not true: apply viewer.yaml and run run.mjs again");
  assert.equal(facts["c19.p1.viewer_can_delete_pods"], false, "c19.p1.viewer_can_delete_pods is not false: viewer must be bound to view only");
  assert.equal(facts["c19.p1.viewer_can_get_secrets"], false, "c19.p1.viewer_can_get_secrets is not false: the view ClusterRole leaves out Secrets");
});
