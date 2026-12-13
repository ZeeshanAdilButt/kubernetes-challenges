// test.mjs: challenge 19 part 3. Run: node --test challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, guardState, kubectlRun } from "../../../toolkit/kube.js";
import {
  prometheusProblems, deploymentSizes, shapeProblems, sizingProblems, sizingSections, sizingRule,
  percentileNearestRank, parseTop, parseLoadResult, promPeakMi, retentionHours, sharePct, resultsText, loadObjects,
  SIZING_HEADINGS, STARTER,
} from "./run.mjs";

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

const PART = "challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing";
const MEASURE = `node ${PART}/run.mjs measure`;
const VERIFY = `node ${PART}/run.mjs verify`;
const facts = filesOnly ? {} : readFacts();
const lightPath = facts["c19.p3.path"] === "light";

function need(name, cmd) {
  assert.ok(name in facts, `${name} is missing: run ${cmd}`);
  return facts[name];
}

function fileSizes() {
  const p = file("deployment.yaml");
  assert.ok(fs.existsSync(p), "deployment.yaml is missing");
  const d = readYamlAll(p).find((x) => x?.kind === "Deployment" && x.metadata?.name === "daftar-api");
  assert.ok(d, "deployment.yaml has no Deployment named daftar-api");
  assert.equal(d.metadata?.namespace, "kapra", "deployment.yaml: the Deployment daftar-api belongs in Namespace kapra");
  return deploymentSizes(d);
}

function sizing() {
  const p = file("sizing.md");
  assert.ok(fs.existsSync(p), "sizing.md is missing");
  return fs.readFileSync(p, "utf8");
}

// ---------------------------------------------------------------------------
// Files

test("files: values-light.yaml gives Prometheus requests, limits and a short retention", { skip: lightPath ? "the light path installs no Prometheus" : false }, () => {
  const p = file("values-light.yaml");
  assert.ok(fs.existsSync(p), "values-light.yaml is missing");
  const problems = prometheusProblems(readYaml(p) ?? {});
  assert.deepEqual(problems, [], `values-light.yaml: ${problems.join("; ")}. Every Pod in these challenges has requests and limits; add the Prometheus block from chapter 19.4`);
});

test("files: values-light.yaml keeps fullnameOverride kps and Grafana's requests and limits", () => {
  const v = readYaml(file("values-light.yaml")) ?? {};
  assert.equal(v.fullnameOverride, "kps", "values-light.yaml: keep fullnameOverride: kps, so the Services are kps-prometheus and kps-grafana");
  for (const side of ["requests", "limits"]) {
    for (const k of ["cpu", "memory"]) assert.ok(v.grafana?.resources?.[side]?.[k], `values-light.yaml: grafana.resources.${side}.${k} is missing`);
  }
  for (const off of ["alertmanager", "nodeExporter", "kubeEtcd", "kubeControllerManager", "kubeScheduler", "kubeProxy"]) {
    assert.equal(v[off]?.enabled, false, `values-light.yaml: keep ${off}.enabled: false, the laptop does not need it`);
  }
});

test("files: deployment.yaml has memory request = limit and a CPU limit twice the request", () => {
  const problems = shapeProblems(fileSizes());
  assert.deepEqual(problems, [], `deployment.yaml: ${problems.join("; ")}`);
});

test("files: sizing.md says what you measured, the rule and the new values", () => {
  const sections = sizingSections(sizing());
  for (const h of SIZING_HEADINGS.slice(0, 3)) {
    assert.ok(h in sections, `sizing.md: the heading "## ${h}" is missing`);
    assert.ok(sections[h].length > 0, `sizing.md: the section "${h}" is empty: write it from your numbers (node toolkit/facts.js c19.p3)`);
  }
});

test("files: the sizing helpers follow chapter 19.5's rule", () => {
  assert.deepEqual(sizingRule(64, 118), { memMi: 80, cpuM: 120, cpuLimitM: 240 });
  assert.deepEqual(sizingRule(59, 120), { memMi: 74, cpuM: 120, cpuLimitM: 240 });
  assert.equal(percentileNearestRank([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200], 95), 190);
  assert.equal(percentileNearestRank([5, 1, 3], 95), 5);
  assert.deepEqual(parseTop("POD NAME CPU(cores) MEMORY(bytes)\ndaftar-api-1   daftar-api   203m   45Mi\n"), [{ pod: "daftar-api-1", container: "daftar-api", cpuM: 203, memMi: 45 }]);
  assert.equal(parseLoadResult('sent 3\nresult {"sent":3,"failed":1}\n').failed, 1);
  assert.equal(promPeakMi({ data: { result: [{ value: [1, "61865984"] }, { value: [1, "59768832"] }] } }), 59);
  assert.equal(retentionHours("6h"), 6);
  assert.equal(retentionHours("1d12h"), 36);
  assert.equal(retentionHours("10d") > 12, true);
  assert.equal(sharePct(2, 500, 4000), 25);
  const f = { "c19.p3.peak_working_set_mi": 64, "c19.p3.recommended_mem_mi": 80, "c19.p3.recommended_cpu_m": 120 };
  assert.deepEqual(sizingProblems({ replicas: 2, cpuReqM: 120, cpuLimM: 240, memReqMi: 80, memLimMi: 80 }, f), []);
  assert.equal(sizingProblems({ ...STARTER }, f).length > 0, true);
  const big = { "c19.p3.peak_working_set_mi": 410, "c19.p3.recommended_mem_mi": 513, "c19.p3.recommended_cpu_m": 500 };
  assert.match(sizingProblems({ ...STARTER, memReqMi: 513, memLimMi: 513 }, big).join(""), /^$/);
  assert.match(sizingProblems({ ...STARTER }, { ...big, "c19.p3.recommended_mem_mi": 512 }).join(""), /starter's sizes: measure again/);
  const text = resultsText(resultsText("", "measure", ["a"], "t1"), "verify", ["b"], "t2");
  assert.match(text, /## run\.mjs measure[\s\S]*\na\n[\s\S]*## run\.mjs verify[\s\S]*\nb\n/);
  assert.match(resultsText(text, "measure", ["c"], "t3"), /\nc\n[\s\S]*\nb\n/);
  const pod = loadObjects("// load.js").items[1];
  assert.ok(pod.spec.containers[0].resources.limits.memory && pod.metadata.labels["kc.challenge"] === "19");
});

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: the live Deployment daftar-api matches deployment.yaml", { skip: needsCluster }, () => {
  if (!guardState()) guard(19, { quiet: true });
  const r = kubectlRun(["get", "deployment", "daftar-api", "-n", "kapra", "-o", "json"]);
  assert.equal(r.code, 0, "no Deployment daftar-api in kapra: run tools/setup.mjs");
  const liveSizes = deploymentSizes(JSON.parse(r.stdout));
  const mine = fileSizes();
  for (const k of ["cpuReqM", "cpuLimM", "memReqMi", "memLimMi"]) {
    assert.equal(liveSizes[k], mine[k], `the live Deployment has ${k} ${liveSizes[k]}, deployment.yaml has ${mine[k]}: kubectl apply -f ${PART}/deployment.yaml, then ${VERIFY}`);
  }
});

// ---------------------------------------------------------------------------
// Facts

test("facts: the c19.p3 facts of your path exist", { skip: needsRun }, () => {
  const p = need("c19.p3.path", `node ${PART}/install-stack.mjs (or --light)`);
  assert.ok(p === "full" || p === "light", `c19.p3.path is ${JSON.stringify(p)}: run install-stack.mjs again`);
  need("c19.p3.node_mem_before_mb", `node ${PART}/install-stack.mjs`);
  if (p === "full") {
    need("c19.p3.node_mem_after_mb", `node ${PART}/install-stack.mjs`);
    assert.equal(need("c19.p3.prometheus_ready", `node ${PART}/install-stack.mjs`), true, "c19.p3.prometheus_ready is not true: kubectl -n monitoring get pods");
    need("c19.p3.prom_peak_working_set_mi", MEASURE);
  }
  for (const n of ["samples", "peak_working_set_mi", "cpu_p95_m", "failed_requests_before", "recommended_mem_mi", "recommended_cpu_m"]) need(`c19.p3.${n}`, MEASURE);
  for (const n of ["failed_requests_after", "oomkilled_after", "cpu_request_share_before_pct", "cpu_request_share_after_pct", "mem_request_share_before_pct", "mem_request_share_after_pct"]) need(`c19.p3.${n}`, VERIFY);
  assert.ok(facts["c19.p3.samples"] > 0, `c19.p3.samples is ${facts["c19.p3.samples"]}: run ${MEASURE} again once kubectl top pods -n kapra answers`);
});

test("facts: deployment.yaml is sized from your numbers", { skip: needsRun }, () => {
  for (const n of ["peak_working_set_mi", "recommended_mem_mi", "recommended_cpu_m"]) need(`c19.p3.${n}`, MEASURE);
  const problems = sizingProblems(fileSizes(), facts);
  assert.deepEqual(problems, [], `deployment.yaml: ${problems.join("; ")}`);
});

test("facts: no failed requests and no OOMKilled containers at the new sizes", { skip: needsRun }, () => {
  assert.equal(need("c19.p3.failed_requests_after", VERIFY), 0, `c19.p3.failed_requests_after is ${facts["c19.p3.failed_requests_after"]}: describe an api Pod; OOMKilled means memory too low, slow but running means raise the CPU request`);
  assert.equal(need("c19.p3.oomkilled_after", VERIFY), 0, `c19.p3.oomkilled_after is ${facts["c19.p3.oomkilled_after"]}: your peak was too low; measure again with a longer window`);
});

test("facts: sizing.md names the new memory value", { skip: needsRun }, () => {
  const mem = fileSizes().memReqMi;
  const md = sizing();
  assert.match(md, new RegExp(`\\b${mem}\\s?Mi\\b`), `sizing.md does not mention the new memory value ${mem}Mi: write it under "New values"`);
  if (facts["c19.p3.path"] === "full") {
    const s = sizingSections(md);
    assert.ok((s["Grafana (full path)"] ?? "").length > 0, 'sizing.md: on the full path, write the three Grafana numbers under "Grafana (full path)"');
  }
});
