// Lab 22.2: the checks.
//
//   node --test challenges/lab-22-2-a-rollout-that-drops-nothing/test.mjs
//
// The static checks read deployment.yaml and fail on the starter. The live checks read the
// facts that run.mjs wrote, and the cluster once (after the context guard, kind-kc-c22 only).
//
// KC_STATIC_ONLY=1 skips the live checks (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, kubectlRun } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, MODULE, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c22 and a run of run.mjs (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;

function deployment() {
  const file = path.join(labDir(), "deployment.yaml");
  const d = parseAll(fs.readFileSync(file, "utf8")).find((x) => x?.kind === "Deployment");
  assert.ok(d, "deployment.yaml holds no Deployment");
  return d;
}

function container(d) {
  const c = (d.spec?.template?.spec?.containers ?? []).find((x) => x.name === "daftar-api");
  assert.ok(c, "deployment.yaml: no container named daftar-api");
  return c;
}

/** A rollout limit resolved against the replica count: percentages round down (unavailable) or up (surge). */
export function resolveLimit(value, replicas, roundUp) {
  if (typeof value === "number") return value;
  const m = String(value).match(/^(\d+)%$/);
  if (!m) return NaN;
  const x = (Number(m[1]) * replicas) / 100;
  return roundUp ? Math.ceil(x) : Math.floor(x);
}

/** The preStop wait in seconds: a sleep handler, or an exec hook running sleep <n>; null when none. */
export function preStopSeconds(c) {
  const h = c.lifecycle?.preStop;
  if (!h) return null;
  if (h.sleep) return h.sleep.seconds;
  const cmd = (h.exec?.command ?? []).join(" ");
  const m = cmd.match(/(?:^|\s)sleep\s+(\d+)(?:\s|$|;|&)/);
  return m ? Number(m[1]) : null;
}

test("replicas is 4, and requests and limits for cpu and memory are written", () => {
  const d = deployment();
  assert.equal(d.spec?.replicas, 4, "spec.replicas should stay 4: the rollout limits are about 4 Pods");
  const r = container(d).resources ?? {};
  for (const k of ["requests", "limits"]) for (const res of ["cpu", "memory"]) {
    assert.ok(r[k]?.[res] !== undefined, `resources.${k}.${res} is missing: every Pod sets requests and limits (chapter 7.2)`);
  }
});

test("the readiness probe asks /ready on 8080, and no liveness probe asks /ready", () => {
  const c = container(deployment());
  assert.ok(!(c.livenessProbe?.httpGet?.path === "/ready"), "the liveness probe asks /ready: new Pods restart while they warm up (chapter 6.2)");
  assert.ok(c.readinessProbe, "there is no readiness probe: new Pods get requests before they can serve (chapter 6.2)");
  assert.equal(c.readinessProbe.httpGet?.path, "/ready", "the readiness probe should ask the route that says the app can serve (chapter 6.2)");
  assert.equal(c.readinessProbe.httpGet?.port, 8080, "the readiness probe port should be the container port, not the Service port (chapter 6.2)");
});

test("the rollout limits keep 4 ready Pods and add at least 1", () => {
  const d = deployment();
  const s = d.spec?.strategy ?? {};
  assert.ok(s.type === undefined || s.type === "RollingUpdate", `strategy.type is ${s.type}: a rolling update is needed (chapter 6.3)`);
  const ru = s.rollingUpdate ?? {};
  assert.ok(ru.maxSurge !== undefined && ru.maxUnavailable !== undefined, "strategy.rollingUpdate.maxSurge and maxUnavailable are not written: with 4 replicas the default 25% still lets 1 Pod go (chapter 6.3)");
  const replicas = d.spec?.replicas ?? 1;
  assert.equal(resolveLimit(ru.maxUnavailable, replicas, false), 0, `maxUnavailable ${ru.maxUnavailable} lets a ready Pod go before a new one is ready (chapter 6.3)`);
  assert.ok(resolveLimit(ru.maxSurge, replicas, true) >= 1, `maxSurge ${ru.maxSurge} adds no Pod: with maxUnavailable 0 the rollout cannot move (chapter 6.3)`);
});

test("an old Pod waits in a preStop hook, inside a longer grace period", () => {
  const d = deployment();
  const wait = preStopSeconds(container(d));
  assert.ok(Number.isInteger(wait) && wait >= 3, "lifecycle.preStop should wait 3 s or more before SIGTERM: the endpoint removal and SIGTERM start together (chapter 6.4)");
  const grace = d.spec?.template?.spec?.terminationGracePeriodSeconds;
  assert.ok(Number.isInteger(grace), "terminationGracePeriodSeconds is not written (chapter 6.4)");
  assert.ok(grace > wait + 1, `terminationGracePeriodSeconds ${grace} leaves no time to drain after the ${wait} s wait (chapter 6.4)`);
});

test("a stuck rollout is reported within 120 seconds", () => {
  const d = deployment();
  const pd = d.spec?.progressDeadlineSeconds;
  assert.ok(Number.isInteger(pd), "progressDeadlineSeconds is not written: the default of 600 s reports a stuck release after ten minutes (chapter 6.3)");
  assert.ok(pd <= 120, `progressDeadlineSeconds ${pd} is above 120 (chapter 6.3)`);
  assert.ok(pd > (d.spec?.minReadySeconds ?? 0), "progressDeadlineSeconds must be greater than minReadySeconds (chapter 6.3)");
});

// ---------------------------------------------------------------------------
// From facts.json and the cluster

function fact(name) {
  const v = readFacts()[`${P}.${name}`];
  assert.ok(v !== undefined && v !== null, `${P}.${name} is missing: run node challenges/lab-22-2-a-rollout-that-drops-nothing/run.mjs`);
  return v;
}

test("live: three rollouts under load failed 0 requests (median), and no Pod restarted", live, () => {
  const trials = fact("failed_requests_trials");
  assert.ok(Array.isArray(trials) && trials.length === 3, `${P}.failed_requests_trials should hold 3 trials: run run.mjs to the end`);
  const failed = fact("failed_requests");
  assert.equal(failed, 0, `${P}.failed_requests is ${failed}, the goal is 0. Check the moment the failures came from: refused or reset at the back, timeouts at the front.`);
  const restarts = fact("restarts_count");
  assert.equal(restarts, 0, `${P}.restarts_count is ${restarts}, the goal is 0: look at the liveness probe`);
  const versions = fact("versions_seen_count");
  assert.ok(versions >= 2, `${P}.versions_seen_count is ${versions}: the load should see the old and the new version during a rollout`);
});

test("live: the bad release was reported by the deadline, never ready, and undone with 0 failed requests", live, () => {
  fact("deadline_exceeded_s");
  const ready = fact("bad_ready_pods_max");
  assert.equal(ready, 0, `${P}.bad_ready_pods_max is ${ready}: a Pod of the bad release got ready`);
  const failed = fact("bad_failed_requests");
  assert.equal(failed, 0, `${P}.bad_failed_requests is ${failed}, the goal is 0: check that maxUnavailable is 0`);
});

test("live: the cluster runs the good release, and the history shows 2.0.0 never ready", live, (t) => {
  guard(MODULE);
  const d = kubectlRun(["get", "deployment", "daftar-api", "-o", "json"]);
  if (d.code !== 0) {
    t.diagnostic("the cluster did not answer; the facts above were checked");
    return;
  }
  const env = JSON.parse(d.stdout).spec.template.spec.containers[0].env ?? [];
  assert.ok(!env.some((e) => e.name === "VERSION" && e.value === "2.0.0"), "the Deployment still runs VERSION=2.0.0: kubectl --context kind-kc-c22 rollout undo deployment/daftar-api");
  const h = kubectlRun(["rollout", "history", "deployment/daftar-api"]);
  assert.match(h.stdout, /2\.0\.0 never ready/, "kubectl rollout history shows no 2.0.0 never ready: run run.mjs to the bad release step");
});
