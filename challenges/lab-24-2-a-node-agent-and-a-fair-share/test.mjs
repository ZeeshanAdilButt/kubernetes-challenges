// Lab 24.2: the checks.
//
//   node --test challenges/lab-24-2-a-node-agent-and-a-fair-share/test.mjs
//
// File checks in the order of the starter's faults, then the facts that run.mjs wrote.
//
// KC_STATIC_ONLY=1 skips the fact checks. KC_LAB_DIR=<folder> reads the files from another
// folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseCpuMillis } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs on kc-c24 (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;
const exists = (f) => fs.existsSync(path.join(labDir(), f));
const docs = (f) => parseAll(fs.readFileSync(path.join(labDir(), f), "utf8")).filter(Boolean);

const TAINTS = [
  { key: "node-role.kubernetes.io/control-plane", value: undefined, effect: "NoSchedule" },
  { key: "dedicated", value: "checkout", effect: "NoSchedule" },
];

/** True when a toleration tolerates a taint, by the rules of the taints page. */
export function tolerates(t, taint) {
  if (t.effect && t.effect !== taint.effect) return false;
  if (t.operator === "Exists") return t.key === undefined || t.key === "" || t.key === taint.key;
  return t.key === taint.key && (t.value ?? "") === (taint.value ?? "");
}

function agentPod() {
  const ds = docs("node-agent.yaml").find((d) => d.kind === "DaemonSet" && d.metadata?.name === "kapra-agent");
  assert.ok(ds, "node-agent.yaml: no DaemonSet kapra-agent");
  return ds.spec.template.spec;
}

test("node-agent.yaml: every node is eligible", () => {
  const pod = agentPod();
  assert.ok(!pod.nodeSelector || Object.keys(pod.nodeSelector).length === 0, "kapra-agent has a nodeSelector for one pool, so the control plane and the checkout node are not eligible");
  const tol = pod.tolerations ?? [];
  assert.ok(tol.some((t) => tolerates(t, TAINTS[1])), "kapra-agent has no toleration for the taint on kc-c24-worker2");
  assert.ok(tol.some((t) => tolerates(t, TAINTS[0])), "kapra-agent has no toleration for the control plane's taint");
});

test("node-agent.yaml: priority, a read-only hostPath, and requests and limits", () => {
  const pod = agentPod();
  assert.equal(pod.priorityClassName, "kapra-critical", "kapra-agent should run at priorityClassName: kapra-critical");
  const c = pod.containers[0];
  const m = (c.volumeMounts ?? []).find((x) => x.mountPath === "/var/log/pods");
  assert.ok(m && m.readOnly === true, "kapra-agent: keep /var/log/pods mounted readOnly: true");
  const r = c.resources ?? {};
  assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, "kapra-agent: keep its requests and limits");
});

test("priority.yaml: kapra-critical and batch-low, neither the global default", () => {
  assert.ok(exists("priority.yaml"), "priority.yaml is missing");
  const all = docs("priority.yaml").filter((d) => d.kind === "PriorityClass");
  const crit = all.find((d) => d.metadata?.name === "kapra-critical");
  const low = all.find((d) => d.metadata?.name === "batch-low");
  assert.ok(crit && crit.value >= 1000 && crit.value <= 1000000000, "priority.yaml: kapra-critical needs a value from 1000 to 1000000000 (the task says 100000)");
  assert.ok(low && low.value <= 0, "priority.yaml: batch-low needs a value of 0 or less (the task says -10)");
  assert.ok(crit.globalDefault === false && low.globalDefault === false, "priority.yaml: set globalDefault: false on both");
});

test("limitrange.yaml: defaults for the reports team", () => {
  assert.ok(exists("limitrange.yaml"), "limitrange.yaml is missing, so the quota refuses report-worker Pods that set no requests");
  const lr = docs("limitrange.yaml").find((d) => d.kind === "LimitRange");
  assert.ok(lr && lr.metadata?.name === "reports-defaults" && lr.metadata?.namespace === "team-reports", "limitrange.yaml: a LimitRange reports-defaults in team-reports");
  const item = (lr.spec?.limits ?? []).find((l) => l.type === "Container") ?? {};
  for (const k of ["defaultRequest", "default"]) for (const r of ["cpu", "memory"]) assert.ok(item[k]?.[r], `limitrange.yaml: ${k}.${r} is missing; the quota needs both requests and limits filled in`);
  assert.ok(item.max?.cpu && parseCpuMillis(item.max.cpu) <= 500, "limitrange.yaml: max.cpu should be 500m or less");
});

test("team-reports.yaml: the quota as given, and a quota that stops kapra-critical", () => {
  const all = docs("team-reports.yaml");
  const ns = all.find((d) => d.kind === "Namespace" && d.metadata?.name === "team-reports");
  assert.equal(ns?.metadata?.labels?.["pod-security.kubernetes.io/enforce"], "baseline", "team-reports.yaml: keep the namespace at enforce: baseline");
  const q = all.find((d) => d.kind === "ResourceQuota" && d.metadata?.name === "reports-quota");
  assert.deepEqual(q?.spec?.hard, { "requests.cpu": "500m", "requests.memory": "512Mi", "limits.cpu": "1", "limits.memory": "1Gi", pods: "4" }, "team-reports.yaml: reports-quota stays as given");
  const nc = all.find((d) => d.kind === "ResourceQuota" && d.metadata?.name === "no-critical");
  const ok = nc && nc.metadata.namespace === "team-reports" && String(nc.spec?.hard?.pods) === "0" && (nc.spec?.scopeSelector?.matchExpressions ?? []).some((e) => e.scopeName === "PriorityClass" && e.operator === "In" && (e.values ?? []).includes("kapra-critical"));
  assert.ok(ok, "no quota stops team-reports from using kapra-critical");
});

test("report-worker.yaml: batch-low, and still no resources", () => {
  const d = docs("report-worker.yaml").find((x) => x.kind === "Deployment");
  const pod = d.spec.template.spec;
  assert.equal(pod.priorityClassName, "batch-low", "report-worker should run at priorityClassName: batch-low");
  assert.ok(pod.containers.every((c) => c.resources === undefined), "report-worker: leave resources out; the LimitRange fills them in");
});

test("findings.md: every blank filled in", () => {
  const text = fs.readFileSync(path.join(labDir(), "findings.md"), "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
});

const GOALS = {
  agent_desired: 3,
  agent_ready: 3,
  agent_priority: 100000,
  reports_running: 2,
  reports_priority: -10,
  scaled_running: 4,
  critical_refused_in_reports: true,
  critical_admitted_in_default: true,
  preempted_filler: true,
};

test("facts: the agent, the reports, the fence and the preemption", live, () => {
  const f = readFacts();
  const wrong = [];
  for (const [name, want] of Object.entries(GOALS)) {
    const v = f[`${P}.${name}`];
    if (v === undefined) wrong.push(`${P}.${name} is missing: run node challenges/lab-24-2-a-node-agent-and-a-fair-share/run.mjs`);
    else if (v !== want) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(want)}`);
  }
  const m = f[`${P}.minutes`];
  if (typeof m !== "number" || !(m > 0)) wrong.push(`${P}.minutes is ${JSON.stringify(m)}: run setup.mjs at the start, then run.mjs`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
