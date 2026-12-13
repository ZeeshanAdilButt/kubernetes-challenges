// Lab 22.3: the checks.
//
//   node --test challenges/lab-22-3-right-size-and-autoscale/test.mjs
//
// The file checks compare deployment.yaml with the rule and your own measured facts
// (l22.3.measured_*, written by measure.mjs), and read hpa.yaml. The live checks read the
// facts of the rush that run.mjs wrote, after the context guard (kind-kc-c22 only).
//
// KC_STATIC_ONLY=1 skips the live checks (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, parseCpuMillis } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, MODULE, labDir, memMi, ruleFor } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c22 and a run of run.mjs (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;
const RULE = "the rule: memory = highest working set + 25%, rounded up, request = limit; CPU request = 95th percentile rounded up to 10m, limit twice that; never below 50m or 128Mi";

function readDoc(file, kind) {
  const f = path.join(labDir(), file);
  assert.ok(fs.existsSync(f), `${file} does not exist yet${file === "hpa.yaml" ? ": write it in the lab folder" : ""}`);
  const doc = parseAll(fs.readFileSync(f, "utf8")).find((d) => d?.kind === kind);
  assert.ok(doc, `${file} holds no ${kind}`);
  return doc;
}

function resources() {
  const d = readDoc("deployment.yaml", "Deployment");
  return d.spec?.template?.spec?.containers?.[0]?.resources ?? {};
}

function measured() {
  const f = readFacts();
  const peak = f[`${P}.measured_peak_mem_mi`];
  const cpu = f[`${P}.measured_p95_cpu_m`];
  assert.ok(typeof peak === "number" && typeof cpu === "number", `${P}.measured_peak_mem_mi and ${P}.measured_p95_cpu_m are missing: run measure.mjs first`);
  return { peak, cpu, rule: ruleFor(peak, cpu) };
}

const fmt = (q) => JSON.stringify(q ?? null);

test("memory request equals the limit, and follows the rule from your measured peak", () => {
  const r = resources();
  const { peak, rule } = measured();
  const req = memMi(r.requests?.memory);
  const lim = memMi(r.limits?.memory);
  assert.ok(req >= rule.memMi && req <= rule.memMi + 16, `memory request is ${fmt(r.requests?.memory)}; your peak was ${peak} Mi, so the rule gives ${rule.memMi} Mi (${RULE})`);
  assert.equal(lim, req, `memory limit ${fmt(r.limits?.memory)} differs from the request ${fmt(r.requests?.memory)}: the rule makes them the same`);
});

test("CPU request follows the rule from your measured 95th percentile, and the limit is twice it", () => {
  const r = resources();
  const { cpu, rule } = measured();
  const req = parseCpuMillis(r.requests?.cpu);
  assert.ok(req >= rule.cpuRequestM && req <= rule.cpuRequestM + 10, `CPU request is ${fmt(r.requests?.cpu)}; your 95th percentile was ${cpu}m, so the rule gives ${rule.cpuRequestM}m (${RULE})`);
  const lim = parseCpuMillis(r.limits?.cpu);
  assert.equal(lim, req * 2, `CPU limit is ${fmt(r.limits?.cpu)}; the rule gives twice the request, ${req * 2}m`);
});

test("hpa.yaml: autoscaling/v2 for daftar-api, 2 to 6, CPU at 60 percent, scale-down window 600 s", () => {
  const h = readDoc("hpa.yaml", "HorizontalPodAutoscaler");
  assert.equal(h.apiVersion, "autoscaling/v2", "hpa.yaml: apiVersion should be autoscaling/v2 (chapter 7.4)");
  assert.equal(h.metadata?.name, "daftar-api", "hpa.yaml: name the HPA daftar-api");
  const ref = h.spec?.scaleTargetRef ?? {};
  assert.deepEqual([ref.kind, ref.name], ["Deployment", "daftar-api"], "hpa.yaml: scaleTargetRef should be the Deployment daftar-api");
  assert.equal(h.spec?.minReplicas, 2, "hpa.yaml: the floor (minReplicas) is 2");
  assert.equal(h.spec?.maxReplicas, 6, "hpa.yaml: the ceiling (maxReplicas) is 6: one laptop node holds 6 small copies");
  const m = (h.spec?.metrics ?? []).find((x) => x.type === "Resource" && x.resource?.name === "cpu");
  assert.ok(m, "hpa.yaml: no Resource metric for cpu");
  assert.equal(m.resource.target?.type, "Utilization", "hpa.yaml: the CPU target type is Utilization (a percentage of the request)");
  assert.equal(m.resource.target?.averageUtilization, 60, "hpa.yaml: aim at 60 percent of the CPU request");
  assert.equal(h.spec?.behavior?.scaleDown?.stabilizationWindowSeconds, 600, "hpa.yaml: behavior.scaleDown.stabilizationWindowSeconds is 600, so a second rush does not start on too few Pods");
});

// ---------------------------------------------------------------------------
// The rush, from facts.json

function fact(name) {
  const v = readFacts()[`${P}.${name}`];
  assert.ok(v !== undefined, `${P}.${name} is missing: run node challenges/lab-22-3-right-size-and-autoscale/run.mjs`);
  return v;
}

test("live: the context guard passes", live, () => {
  guard(MODULE);
});

test("live: the cluster ran the CPU request your file says", live, () => {
  const file = parseCpuMillis(resources().requests?.cpu);
  const ran = fact("cpu_request_m");
  assert.equal(ran, file, `${P}.cpu_request_m is ${ran}m but deployment.yaml says ${file}m: apply the file and run run.mjs again`);
});

test("live: the rush scaled daftar-api above its floor, and not above 6", live, (t) => {
  const max = fact("max_replicas");
  assert.ok(max > 2 && max <= 6, `${P}.max_replicas is ${max}: the HPA should go above the floor of 2 and stay at 6 or less. If it stayed at 2, the CPU request is far above the measured use`);
  const up = fact("first_scale_up_s");
  assert.equal(typeof up, "number", `${P}.first_scale_up_s is ${up}: the HPA never scaled up during the rush`);
  t.diagnostic(`replicas 60 s after the load: ${readFacts()[`${P}.replicas_after_load_60s`]} (with a 600 s window they should still be at the peak)`);
});

test("live: 0 failed requests, 0 restarts, no OOMKilled container", live, () => {
  const failed = fact("failed_requests");
  assert.equal(failed, 0, `${P}.failed_requests is ${failed}, the goal is 0`);
  const restarts = fact("restarts_count");
  assert.equal(restarts, 0, `${P}.restarts_count is ${restarts}, the goal is 0`);
  const oom = fact("oomkilled_count");
  assert.equal(oom, 0, `${P}.oomkilled_count is ${oom}: the memory limit is below what the Pod needs; measure again and check the rounding`);
});
