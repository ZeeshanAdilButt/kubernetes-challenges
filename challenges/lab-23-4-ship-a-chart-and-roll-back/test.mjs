// Lab 23.4: the checks.
//
//   node --test challenges/lab-23-4-ship-a-chart-and-roll-back/test.mjs
//
// File checks: values/release-1.1.yaml, values/prod.yaml and the chart (unchanged), diagnosis.md.
// With helm on the PATH, also helm lint and a render of the chart. Fact checks: what watch.mjs
// and run.mjs --record wrote. It needs no cluster once the facts exist.
//
// KC_STATIC_ONLY=1 skips the fact checks and the helm checks. KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readFacts } from "../../toolkit/facts.js";
import { parse, parseAll } from "../../toolkit/yaml.js";
import { LAB, diagnosisValue, historyShapeOk, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs watch.mjs and run.mjs --record on kc-c23 (KC_STATIC_ONLY=1)" } : {};
const helmOk = !STATIC_ONLY && spawnSync(process.env.KC_HELM || "helm", ["version", "--short"], { encoding: "utf8" }).stdout?.startsWith("v4");
const withHelm = helmOk ? {} : { skip: "needs Helm 4 on the PATH (KC_STATIC_ONLY=1 or no helm)" };
const P = `l${LAB}`;
const file = (rel) => path.join(labDir(), rel);

// SHA-256 of the given files as the lab ships them (line endings normalized to \n).
const UNCHANGED = {
  "chart/daftar-api/Chart.yaml": "cf3d14ab8d1abc42c1e4f01a028177ad8fd65694d8a18c220c622373092d6c84",
  "chart/daftar-api/values.yaml": "0148afd7df73dc508cd44cf05cc88a21eb643a98afba79d17ba0a74ea5ae52db",
  "chart/daftar-api/templates/_helpers.tpl": "62457e3af5eeb091078f7973cbdebaf53276d1988f3f754b01850d0ab986d840",
  "chart/daftar-api/templates/deployment.yaml": "5d7c64ce4dee8434d8b406d1c388117fa2724731f549a40e7114735b4b5749f9",
  "chart/daftar-api/templates/service.yaml": "9bc6dd3701ac701d7436717918288c59305a819019dc46c86430cc546d95282b",
  "values/prod.yaml": "ed5c02952a996626da5921ee55fcb615fc0f1c6fc4b392880c7f18e4c3088b56",
};

const sha = (rel) => crypto.createHash("sha256").update(fs.readFileSync(file(rel), "utf8").replace(/\r\n/g, "\n")).digest("hex");

test("values/release-1.1.yaml ships VERSION 1.1.0 and asks for no node label", () => {
  const v = parse(fs.readFileSync(file("values/release-1.1.yaml"), "utf8")) ?? {};
  assert.ok(!Object.prototype.hasOwnProperty.call(v, "nodeSelector"), "release 1.1 still asks for a node label kc-c23 does not have");
  assert.equal(v.env?.VERSION, "1.1.0", "values/release-1.1.yaml: keep env.VERSION \"1.1.0\"; the release is still 1.1");
});

test("values/prod.yaml and the chart are unchanged", () => {
  for (const [rel, want] of Object.entries(UNCHANGED)) {
    assert.ok(fs.existsSync(file(rel)), `${rel} is missing`);
    assert.equal(sha(rel), want, `${rel} changed: the chart and the prod values were right; the fix belongs in values/release-1.1.yaml`);
  }
});

test("diagnosis.md: four sections from your own evidence, and the bad values path", () => {
  const text = fs.readFileSync(file("diagnosis.md"), "utf8");
  assert.ok(!/TODO/.test(text), "diagnosis.md still has TODO");
  for (const h of ["What Helm said", "What the cluster said", "The cause", "The fix and the proof"]) {
    const m = text.match(new RegExp(`^## ${h}\\s*\\n([\\s\\S]*?)(?=^## |^Bad value|$(?![\\s\\S]))`, "m"));
    assert.ok(m && m[1].trim().length > 0, `diagnosis.md: write at least one line under ## ${h}`);
  }
  assert.match(text, /rollback/i, "diagnosis.md: say how you rolled back");
  assert.match(text, /FailedScheduling|Pending/i, "diagnosis.md: quote what the cluster said about the new Pod");
  assert.equal(diagnosisValue(labDir()), "nodeSelector.pool", "name the values path of the bad setting, as you would write it after --set");
});

test("helm: the chart lints, and renders the same Deployment with the prod and release values", withHelm, () => {
  const h = process.env.KC_HELM || "helm";
  const lint = spawnSync(h, ["lint", file("chart/daftar-api")], { encoding: "utf8" });
  assert.equal(lint.status, 0, `helm lint failed:\n${lint.stdout}${lint.stderr}`);
  const r = spawnSync(h, ["template", "daftar-api", file("chart/daftar-api"), "-n", "kapra", "-f", file("values/prod.yaml"), "-f", file("values/release-1.1.yaml")], { encoding: "utf8" });
  assert.equal(r.status, 0, `helm template failed: ${r.stderr}`);
  const d = parseAll(r.stdout).find((x) => x?.kind === "Deployment");
  assert.equal(d.spec.replicas, 3, "the render should have 3 replicas from values/prod.yaml");
  assert.equal(d.spec.template.spec.nodeSelector, undefined, "the render still has a nodeSelector");
  assert.equal(d.spec.template.spec.containers[0].env.find((e) => e.name === "VERSION").value, "1.1.0", "the render should have VERSION 1.1.0");
});

const GOALS = {
  bad_revision: 2,
  bad_status_seen: "deployed",
  pending_seen: true,
  old_ready_min: 3,
  new_ready_max: 0,
  failed_scheduling_seen: true,
  rollback_to_1: true,
  final_status: "deployed",
  final_version: "1.1.0",
  final_has_nodeselector: false,
  ready: 3,
  pending_now: 0,
  file_has_nodeselector: false,
  diagnosis_value: "nodeSelector.pool",
};
const WRITER = { bad_revision: "watch.mjs", bad_status_seen: "watch.mjs", pending_seen: "watch.mjs", old_ready_min: "watch.mjs", new_ready_max: "watch.mjs", failed_scheduling_seen: "watch.mjs" };

test("facts: the bad release, the rollback and the fixed release", live, () => {
  const f = readFacts();
  const wrong = [];
  for (const [name, want] of Object.entries(GOALS)) {
    const v = f[`${P}.${name}`];
    const script = WRITER[name] ?? "run.mjs --record";
    if (v === undefined) wrong.push(`${P}.${name} is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/${script}`);
    else if (v !== want) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(want)}`);
  }
  const revs = f[`${P}.revisions`];
  if (revs !== 4 && revs !== 6) wrong.push(`${P}.revisions is ${revs}: the goal is 4 (6 with the optional experiment)`);
  const h = f[`${P}.history`];
  if (!Array.isArray(h) || !historyShapeOk(h)) wrong.push(`${P}.history should hold Install complete, Upgrade complete, Rollback to 1 in that order, and end with a deployed Upgrade complete`);
  if (typeof f[`${P}.final_revision`] !== "number") wrong.push(`${P}.final_revision is missing: node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs --record`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
