// Lab 23.5: the checks.
//
//   node --test challenges/lab-23-5-drain-and-upgrade/test.mjs
//
// File checks on app/ and upgrade/; fact checks on what drain.mjs, check-apis.mjs and move.mjs
// wrote; one read of `kind get clusters` (run the test before you delete kc-c23b). No time is
// asserted.
//
// KC_STATIC_ONLY=1 skips the fact checks and the kind check. KC_LAB_DIR=<folder> reads the files
// from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseMemBytes } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, labDir, selects } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs the runs of drain.mjs, check-apis.mjs and move.mjs (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;

function docs(rel) {
  const f = path.join(labDir(), rel);
  assert.ok(fs.existsSync(f), `${rel} does not exist yet`);
  return parseAll(fs.readFileSync(f, "utf8")).filter(Boolean);
}

/** The preStop wait in seconds: a sleep handler, or an exec hook running sleep <n>; null when none. */
function preStopSeconds(c) {
  const h = c.lifecycle?.preStop;
  if (!h) return null;
  if (h.sleep) return h.sleep.seconds;
  const m = (h.exec?.command ?? []).join(" ").match(/(?:^|\s)sleep\s+(\d+)/);
  return m ? Number(m[1]) : null;
}

test("app/deployment.yaml: ready before traffic, a wait before SIGTERM, a grace period", () => {
  const d = docs("app/deployment.yaml").find((x) => x.kind === "Deployment");
  const pod = d.spec.template.spec;
  const c = pod.containers[0];
  const wait = preStopSeconds(c);
  const grace = pod.terminationGracePeriodSeconds;
  const ok = c.readinessProbe?.httpGet?.path === "/ready" && c.readinessProbe?.httpGet?.port === 8080 && Number.isInteger(wait) && wait >= 3 && Number.isInteger(grace) && grace > wait + 1;
  assert.ok(ok, "the api stops at once and its replacement gets traffic before it is ready (readiness on /ready 8080, a preStop sleep of 3 s or more, a grace period longer than the sleep plus 1; chapters 6.2 and 6.4)");
  assert.equal(d.spec.replicas, 3, "app/deployment.yaml: keep 3 replicas");
  const r = c.resources ?? {};
  assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, "app/deployment.yaml: keep the requests and limits");
});

test("app/pdb.yaml: a policy/v1 budget for the api that keeps 2 of 3 and allows 1", () => {
  const b = docs("app/pdb.yaml").find((x) => x.kind === "PodDisruptionBudget");
  assert.ok(b, "app/pdb.yaml holds no PodDisruptionBudget");
  assert.equal(b.apiVersion, "policy/v1", "app/pdb.yaml: use policy/v1");
  assert.equal(b.metadata?.namespace, "kapra", "app/pdb.yaml: the budget belongs in kapra");
  assert.ok(selects(b, "daftar-api"), "app/pdb.yaml: the budget should select app: daftar-api");
  const s = b.spec;
  let keeps;
  if (s.maxUnavailable !== undefined) keeps = 3 - (String(s.maxUnavailable).endsWith("%") ? Math.ceil((parseInt(s.maxUnavailable, 10) * 3) / 100) : s.maxUnavailable);
  else if (s.minAvailable !== undefined) keeps = String(s.minAvailable).endsWith("%") ? Math.ceil((parseInt(s.minAvailable, 10) * 3) / 100) : s.minAvailable;
  assert.ok(keeps >= 2 && keeps <= 2, `app/pdb.yaml: with 3 copies the budget should keep 2 and allow 1 to move (it keeps ${keeps})`);
});

test("app/stock-sync.yaml: two copies, and the budget unchanged", () => {
  const all = docs("app/stock-sync.yaml");
  const d = all.find((x) => x.kind === "Deployment" && x.metadata?.name === "stock-sync");
  const b = all.find((x) => x.kind === "PodDisruptionBudget" && x.metadata?.name === "stock-sync");
  assert.ok(b && b.apiVersion === "policy/v1" && b.spec?.minAvailable === 1 && b.spec?.maxUnavailable === undefined && b.spec?.selector?.matchLabels?.app === "stock-sync", "fix the app, not the rule: the stock-sync budget stays minAvailable: 1 for app: stock-sync");
  assert.equal(d?.spec?.replicas, 2, "one copy with minAvailable 1 allows no disruption, so every drain of its node waits for ever");
  const r = d.spec.template.spec.containers[0].resources ?? {};
  assert.ok(parseMemBytes(r.limits?.memory) > 0 && r.requests?.cpu, "app/stock-sync.yaml: keep the requests and limits");
});

test("upgrade/coredns-pdb.yaml: a version the new cluster serves, the same budget", () => {
  const b = docs("upgrade/coredns-pdb.yaml").find((x) => x.kind === "PodDisruptionBudget");
  assert.equal(b?.apiVersion, "policy/v1", "policy/v1beta1 is no longer served as of 1.25");
  assert.deepEqual([b.metadata.name, b.metadata.namespace, b.spec.maxUnavailable, b.spec.selector?.matchLabels], ["coredns", "kube-system", 1, { "k8s-app": "kube-dns" }], "upgrade/coredns-pdb.yaml: change only the apiVersion");
});

const GOALS = [
  ["drain_total_requests", (v) => v > 0, "> 0", "drain.mjs"],
  ["drain_failed_requests", (v) => v === 0, "0", "drain.mjs"],
  ["drain_ready_api_min", (v) => v >= 2, "2 or more", "drain.mjs"],
  ["drain_api_pdb_allowed_min", (v) => v === 0, "0", "drain.mjs"],
  ["drain_stock_sync_blocked", (v) => v === true, "true (the starter budget held the first drain)", "drain.mjs"],
  ["drain_stock_sync_ready_min", (v) => v >= 1, "1 or more", "drain.mjs"],
  ["node_restarted", (v) => v === true, "true", "drain.mjs"],
  ["uncordoned", (v) => v === true, "true", "drain.mjs"],
  ["apis_checked_context", (v) => v === "kind-kc-c23b", "kind-kc-c23b", "check-apis.mjs kind-kc-c23b"],
  ["apis_checked_count", (v) => v > 0, "> 0", "check-apis.mjs kind-kc-c23b"],
  ["apis_not_served_count", (v) => v === 0, "0", "check-apis.mjs kind-kc-c23b"],
  ["apis_server_version", (v) => typeof v === "string", "a version", "check-apis.mjs kind-kc-c23b"],
  ["smoke_failed", (v) => v === 0, "0", "move.mjs"],
  ["move_total_requests", (v) => v > 0, "> 0", "move.mjs"],
  ["move_failed_requests", (v) => v === 0, "0", "move.mjs"],
  ["move_requests_old", (v) => v > 0, "> 0", "move.mjs"],
  ["move_requests_new", (v) => v > 0, "> 0", "move.mjs"],
  ["platform_budget_on_new", (v) => v === true, "true", "move.mjs"],
];

test("facts: the drain, the API check and the move", live, () => {
  const f = readFacts();
  const wrong = [];
  for (const [name, ok, goal, script] of GOALS) {
    const v = f[`${P}.${name}`];
    if (v === undefined || v === null) wrong.push(`${P}.${name} is missing: node challenges/lab-23-5-drain-and-upgrade/${script}`);
    else if (!ok(v)) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is ${goal}`);
  }
  const o = f[`${P}.old_server_minor`];
  const n = f[`${P}.new_server_minor`];
  if (typeof o !== "number" || typeof n !== "number") wrong.push(`${P}.old_server_minor and new_server_minor are missing: node challenges/lab-23-5-drain-and-upgrade/move.mjs`);
  else if (n !== o + 1) wrong.push(`the new cluster is 1.${n} and the old 1.${o}: move one minor version at a time`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});

test("kind: the old cluster is gone, the new one still runs", live, (t) => {
  const r = spawnSync(process.env.KC_KIND || "kind", ["get", "clusters"], { encoding: "utf8" });
  if (r.error) {
    t.skip("kind is not on the PATH");
    return;
  }
  const names = `${r.stdout}`.split("\n").map((s) => s.trim()).filter(Boolean);
  if (!names.includes("kc-c23") && !names.includes("kc-c23b")) {
    t.diagnostic("neither kc-c23 nor kc-c23b exists: the facts above were checked");
    return;
  }
  assert.ok(!names.includes("kc-c23"), "delete the old cluster when you trust the new one: node toolkit/cluster.mjs delete kc-c23");
  assert.ok(names.includes("kc-c23b"), "kc-c23b is not listed");
});
