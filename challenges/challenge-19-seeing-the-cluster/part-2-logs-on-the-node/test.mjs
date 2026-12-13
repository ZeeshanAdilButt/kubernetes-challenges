// test.mjs: challenge 19 part 2. Run: node --test challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, guardState, kubectlJson, kubectlRun, helmRun } from "../../../toolkit/kube.js";
import { tailProblems, tailInputs, tails, sortLogFiles, readPrediction, predictionCommitted, KAPRA_SAMPLE, AGENT_SAMPLE } from "./run.mjs";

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

const RUN = "node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs";
const UPGRADE = "helm upgrade fluent-bit fluent/fluent-bit --version 0.58.3 -n logging -f challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/fluent-bit-values.yaml --wait";

function values() {
  const p = file("fluent-bit-values.yaml");
  assert.ok(fs.existsSync(p), "fluent-bit-values.yaml is missing");
  return readYaml(p) ?? {};
}

function cluster() {
  if (!guardState()) guard(19, { quiet: true });
}

function fact(facts, name) {
  assert.ok(name in facts, `${name} is missing: run ${RUN}`);
  return facts[name];
}

// ---------------------------------------------------------------------------
// Files

test("files: prediction.json holds true or false", () => {
  const p = file("prediction.json");
  assert.ok(fs.existsSync(p), "prediction.json is missing");
  assert.notEqual(readPrediction(p), null, 'prediction.json: write true or false for "marker_survives_in_agent" (will the request line still be in the agent\'s output after the Pod is deleted?), then commit it');
});

test("files: fluent-bit-values.yaml tails the kapra links under /var/log/containers", () => {
  const problems = tailProblems(values());
  assert.deepEqual(problems, [], `fluent-bit-values.yaml: ${problems.join("; ")}`);
});

test("files: fluent-bit-values.yaml keeps requests and limits, the Kubernetes filter and the stdout output", () => {
  const v = values();
  for (const k of ["cpu", "memory"]) {
    assert.ok(v.resources?.requests?.[k], `fluent-bit-values.yaml: resources.requests.${k} is missing: every container in these challenges has requests and limits`);
    assert.ok(v.resources?.limits?.[k], `fluent-bit-values.yaml: resources.limits.${k} is missing: every container in these challenges has requests and limits`);
  }
  assert.match(String(v.config?.filters ?? ""), /Name\s+kubernetes/i, "fluent-bit-values.yaml: keep the Kubernetes filter: it adds the Pod name, Namespace and labels to each record");
  assert.match(String(v.config?.outputs ?? ""), /Name\s+stdout/i, "fluent-bit-values.yaml: keep the stdout output: run.mjs reads the agent's own logs");
});

test("files: the Path checker reads Fluent Bit's tail input as the agent does", () => {
  assert.equal(tailProblems({ config: { inputs: "[INPUT]\n    Name tail\n    Path /var/log/pods/*.log\n" } }).length, 1);
  assert.deepEqual(tailProblems({ config: { inputs: "[INPUT]\n    Name tail\n    Path /var/log/containers/*_kapra_*.log\n" } }), []);
  const everything = tailInputs("[INPUT]\n    Name tail\n    Path /var/log/containers/*.log\n");
  assert.equal(tails(everything, KAPRA_SAMPLE), true);
  assert.equal(tails(everything, AGENT_SAMPLE), true, "a Path of *.log also reads the agent's own file");
  assert.deepEqual(tailProblems({ config: { inputs: "[INPUT]\n    Name tail\n    Path /var/log/containers/*.log\n    Exclude_Path /var/log/containers/*_logging_*.log\n" } }), []);
  assert.deepEqual(sortLogFiles(["10.log", "9.log"]), ["9.log", "10.log"]);
});

// ---------------------------------------------------------------------------
// Git

test("git: prediction.json was committed before the run", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git history" : false }, (t) => {
  const c = predictionCommitted(here);
  if (!c.repo) {
    t.skip(`${c.why}: the commit check needs the repository`);
    return;
  }
  assert.ok(c.ok, `${c.why}: git add the file and git commit -m "Challenge 19 part 2: my guess" before you run run.mjs`);
});

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: the deployed fluent-bit release tails the kapra links under /var/log/containers", { skip: needsCluster }, () => {
  cluster();
  const r = helmRun(["get", "values", "fluent-bit", "-n", "logging", "-o", "json"]);
  assert.equal(r.code, 0, `helm get values fluent-bit -n logging failed: install the chart first (${(r.stderr || "").trim()})`);
  const problems = tailProblems(JSON.parse(r.stdout || "{}"));
  assert.deepEqual(problems, [], `the deployed release: ${problems.join("; ")}. Fix the file, then run ${UPGRADE}`);
});

test("cluster: the DaemonSet fluent-bit has one ready Pod per node", { skip: needsCluster }, () => {
  cluster();
  const nodes = kubectlJson(["get", "nodes"]).items.length;
  const ds = kubectlRun(["-n", "logging", "get", "daemonset", "fluent-bit", "-o", "json"]);
  assert.equal(ds.code, 0, "no DaemonSet fluent-bit in logging: run the helm install of chapter 19.6, part 2");
  const ready = JSON.parse(ds.stdout).status?.numberReady ?? 0;
  assert.equal(ready, nodes, `fluent-bit has ${ready} ready Pods for ${nodes} nodes: kubectl -n logging get pods`);
  const facts = readFacts();
  if ("c19.p2.agent_pods" in facts) assert.equal(facts["c19.p2.agent_pods"], nodes, `c19.p2.agent_pods is ${facts["c19.p2.agent_pods"]}, the cluster has ${nodes} nodes: run ${RUN} again`);
});

// ---------------------------------------------------------------------------
// Facts

test("facts: the agent saw the marker, before and after the delete", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c19.p2.agent_saw_marker"), true, `c19.p2.agent_saw_marker is not true: the agent read nothing. Fix the Path, run ${UPGRADE}, then ${RUN}`);
  assert.equal(fact(facts, "c19.p2.marker_in_agent_after_delete"), true, "c19.p2.marker_in_agent_after_delete is not true: the agent's copy should outlive the Pod; is the agent Pod the same one (kubectl -n logging get pods)?");
});

test("facts: kubectl logs failed after the delete, the node file was gone", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c19.p2.kubectl_logs_after_delete_ok"), false, "c19.p2.kubectl_logs_after_delete_ok is not false: kubectl logs of a deleted Pod should fail with NotFound");
  assert.equal(fact(facts, "c19.p2.pod_folder_gone_after_delete"), true, `c19.p2.pod_folder_gone_after_delete is not true: the Pod's folder stayed on the node; run ${RUN} again`);
});

test("facts: the c19.p2 facts exist", { skip: needsRun }, () => {
  const facts = readFacts();
  for (const n of ["pod_log_dirs_kapra", "report_log_files", "report_restarts", "agent_pods", "agent_saw_marker", "pod_folder_gone_after_delete", "kubectl_logs_after_delete_ok", "marker_in_agent_after_delete", "prediction_marker_survives"]) fact(facts, `c19.p2.${n}`);
  assert.ok(Array.isArray(facts["c19.p2.report_log_files"]), "c19.p2.report_log_files should be a list such as [\"3.log\",\"4.log\"]");
  assert.ok(facts["c19.p2.agent_pods"] >= 1, `c19.p2.agent_pods is ${facts["c19.p2.agent_pods"]}: the agent has no ready Pod`);
});
