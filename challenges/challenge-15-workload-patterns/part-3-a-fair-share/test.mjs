// test.mjs: challenge 15 part 3. Run: node --test challenges/challenge-15-workload-patterns/part-3-a-fair-share/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { parseCpuMillis, parseMemBytes } from "../../../toolkit/kube.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c15" : false;

const runCmd = "node challenges/challenge-15-workload-patterns/part-3-a-fair-share/run.mjs";

/** Every document of a part file; a missing file fails with the given message. */
function docs(name, missingMsg) {
  assert.ok(fs.existsSync(file(name)), missingMsg);
  return readYamlAll(file(name)).filter(Boolean);
}
const find = (list, kind, name) => list.find((d) => d.kind === kind && d.metadata?.name === name);

// ---------------------------------------------------------------------------
// limitrange.yaml

test("files: limitrange.yaml gives every container defaults and a maximum", () => {
  const lr = find(docs("limitrange.yaml", "limitrange.yaml is missing, so the quota refuses report-worker Pods that set no requests"), "LimitRange", "reports-defaults");
  assert.ok(lr, "limitrange.yaml has no LimitRange named reports-defaults");
  assert.equal(lr.metadata.namespace, "team-reports", "the LimitRange reports-defaults must say namespace: team-reports, or it lands in default and fills in nothing for the reports team");
  const item = (lr.spec?.limits ?? []).find((l) => l.type === "Container");
  assert.ok(item, "reports-defaults has no item with type: Container");
  for (const k of ["defaultRequest", "default"]) {
    for (const r of ["cpu", "memory"]) assert.ok(item[k]?.[r], `reports-defaults has no ${k}.${r}: the quota needs it filled in on every container`);
  }
  assert.ok(item.max?.cpu, "reports-defaults has no max.cpu");
  assert.ok(parseCpuMillis(item.max.cpu) <= 500, `max.cpu is ${item.max.cpu}: keep it at most 500m, so one container cannot take the whole quota`);
  assert.ok(parseCpuMillis(item.defaultRequest.cpu) <= parseCpuMillis(item.default.cpu), "defaultRequest.cpu is above default.cpu: a request cannot be above its limit");
  assert.ok(parseMemBytes(item.defaultRequest.memory) <= parseMemBytes(item.default.memory), "defaultRequest.memory is above default.memory: a request cannot be above its limit");
});

// ---------------------------------------------------------------------------
// priority.yaml

test("files: priority.yaml has kapra-critical and batch-low", () => {
  const list = docs("priority.yaml", "priority.yaml is missing");
  const critical = find(list, "PriorityClass", "kapra-critical");
  const low = find(list, "PriorityClass", "batch-low");
  assert.ok(critical, "priority.yaml has no PriorityClass named kapra-critical");
  assert.ok(low, "priority.yaml has no PriorityClass named batch-low");
  assert.ok(Number.isInteger(critical.value) && critical.value >= 1000 && critical.value <= 1000000000, `kapra-critical has value ${critical.value}: use a number from 1000 to 1000000000 (above that is reserved for system classes)`);
  assert.ok(Number.isInteger(low.value) && low.value <= 0, `batch-low has value ${low.value}: use 0 or less, below Pods with no class`);
  for (const pc of [critical, low]) assert.equal(pc.globalDefault, false, `${pc.metadata.name} must say globalDefault: false, or every Pod with no class gets it`);
});

// ---------------------------------------------------------------------------
// namespace.yaml

test("files: namespace.yaml keeps reports-quota as given", () => {
  const list = docs("namespace.yaml", "namespace.yaml is missing");
  assert.ok(find(list, "Namespace", "team-reports"), "namespace.yaml has no Namespace team-reports");
  const q = find(list, "ResourceQuota", "reports-quota");
  assert.ok(q, "namespace.yaml has no ResourceQuota reports-quota");
  assert.equal(q.metadata.namespace, "team-reports", "reports-quota must stay in namespace team-reports");
  const h = q.spec?.hard ?? {};
  const same =
    parseCpuMillis(h["requests.cpu"]) === 500 &&
    parseMemBytes(h["requests.memory"]) === 512 * 1024 ** 2 &&
    parseCpuMillis(h["limits.cpu"]) === 1000 &&
    parseMemBytes(h["limits.memory"]) === 1024 ** 3 &&
    String(h.pods) === "4";
  assert.ok(same, `reports-quota changed: keep requests.cpu 500m, requests.memory 512Mi, limits.cpu 1, limits.memory 1Gi, pods 4 (found ${JSON.stringify(h)})`);
});

test("files: namespace.yaml has the scoped quota no-critical", () => {
  const msg = "no quota stops team-reports from using kapra-critical";
  const q = find(docs("namespace.yaml", "namespace.yaml is missing"), "ResourceQuota", "no-critical");
  assert.ok(q, `${msg}: add the ResourceQuota no-critical of chapter 15.6 to namespace.yaml`);
  assert.equal(q.metadata.namespace, "team-reports", `${msg}: no-critical must say namespace: team-reports`);
  assert.equal(String(q.spec?.hard?.pods), "0", `${msg}: no-critical must set hard pods: "0"`);
  const scoped = (q.spec?.scopeSelector?.matchExpressions ?? []).some(
    (e) => e.scopeName === "PriorityClass" && e.operator === "In" && (e.values ?? []).includes("kapra-critical"),
  );
  assert.ok(scoped, `${msg}: no-critical needs scopeSelector.matchExpressions with scopeName: PriorityClass, operator: In, values: ["kapra-critical"]; without the scope it refuses every Pod`);
});

// ---------------------------------------------------------------------------
// report-worker.yaml and checkout.yaml

const podSpecOf = (name, deployName) => {
  const d = find(docs(name, `${name} is missing`), "Deployment", deployName);
  assert.ok(d, `${name} has no Deployment named ${deployName}`);
  return d.spec?.template?.spec ?? {};
};

test("files: report-worker.yaml runs at batch-low and sets no resources", () => {
  const spec = podSpecOf("report-worker.yaml", "report-worker");
  assert.equal(spec.priorityClassName, "batch-low", "report-worker.yaml names no PriorityClass batch-low: its Pods run at priority 0, the same as anything without a class");
  for (const c of spec.containers ?? []) {
    assert.equal(c.resources, undefined, `report-worker.yaml sets resources on ${c.name}: leave them out, the LimitRange reports-defaults must fill them in`);
  }
});

test("files: checkout.yaml names kapra-critical", () => {
  const spec = podSpecOf("checkout.yaml", "checkout");
  assert.ok(spec.priorityClassName, "checkout.yaml names no PriorityClass");
  assert.equal(spec.priorityClassName, "kapra-critical", `checkout.yaml names ${spec.priorityClassName}: checkout runs at kapra-critical`);
  for (const c of spec.containers ?? []) {
    assert.ok(c.resources?.requests?.cpu && c.resources?.limits?.cpu, `checkout container ${c.name} must keep its requests and limits`);
  }
});

// ---------------------------------------------------------------------------
// Facts from run.mjs

function fact(name) {
  const facts = readFacts();
  assert.ok(name in facts && facts[name] !== null, `${name} is missing: run ${runCmd}`);
  return facts[name];
}

test("facts: the control namespace without a LimitRange created no Pods", { skip: needsRun }, () => {
  assert.equal(fact("c15.p3.control_pods_created"), 0, "c15.p3.control_pods_created is not 0: the quota should refuse Pods that set no requests");
});

test("facts: your team-reports runs 2, and 4 when scaled to 6", { skip: needsRun }, () => {
  assert.equal(fact("c15.p3.yours_pods_running"), 2, "c15.p3.yours_pods_running is not 2: is the LimitRange reports-defaults in team-reports?");
  assert.equal(fact("c15.p3.scaled_pods_running"), 4, "c15.p3.scaled_pods_running is not 4: the quota's pods: \"4\" should stop the fifth");
});

test("facts: kapra-critical is refused in team-reports", { skip: needsRun }, () => {
  assert.equal(fact("c15.p3.critical_in_reports_refused"), true, "c15.p3.critical_in_reports_refused is not true: apply namespace.yaml with the quota no-critical");
});

test("facts: checkout with no class waits, yours preempts and runs", { skip: needsRun }, () => {
  assert.equal(fact("c15.p3.control_checkout_status"), "Pending", "c15.p3.control_checkout_status is not Pending: the fillers did not fill the workers");
  assert.equal(fact("c15.p3.yours_checkout_status"), "Running", "c15.p3.yours_checkout_status is not Running: does checkout.yaml name kapra-critical, and was priority.yaml applied?");
  assert.ok(fact("c15.p3.victims") >= 1, "c15.p3.victims is 0: no filler was preempted");
});

