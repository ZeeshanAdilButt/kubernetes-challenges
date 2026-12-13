// Challenge 11 part 1: your guess, your fixed Deployment, your budget, and the facts of both drains.
//   node --test challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/test.mjs
// Reads only files and facts.json, so it passes after the cluster is deleted.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const file = (name) => new URL(`./${name}`, import.meta.url);
const RUN = "node challenges/challenge-11-operations/part-1-drain-with-and-without-a-pdb/run.mjs";

/** Resolves an int or a percentage of `replicas`, rounded up as the budget task page says. */
function resolveCount(v, replicas) {
  if (typeof v === "number") return v;
  const m = String(v).match(/^(\d+)%$/);
  if (!m) return NaN;
  return Math.ceil((Number(m[1]) * replicas) / 100);
}

/** The budget rules of this part, for 3 replicas. Returns a problem or null. */
export function budgetProblem(pdb, replicas = 3) {
  if (!pdb) return "write pdb.yaml: a PodDisruptionBudget for app: daftar-api";
  if (pdb.apiVersion !== "policy/v1") return `pdb.yaml has apiVersion ${pdb.apiVersion}: use policy/v1`;
  if (pdb.kind !== "PodDisruptionBudget") return `pdb.yaml is a ${pdb.kind}, not a PodDisruptionBudget`;
  const spec = pdb.spec ?? {};
  if (spec.selector?.matchLabels?.app !== "daftar-api") return "the budget must select app: daftar-api under spec.selector.matchLabels";
  const hasMin = spec.minAvailable !== undefined;
  const hasMax = spec.maxUnavailable !== undefined;
  if (hasMin === hasMax) return "set exactly one of minAvailable and maxUnavailable";
  if (hasMax && resolveCount(spec.maxUnavailable, replicas) !== 1) return `maxUnavailable ${spec.maxUnavailable} does not resolve to 1 of ${replicas}: the budget must keep 2 and allow 1`;
  if (hasMin && resolveCount(spec.minAvailable, replicas) !== 2) return `minAvailable ${spec.minAvailable} does not resolve to 2 of ${replicas}: the budget must keep 2 and allow 1`;
  if (spec.unhealthyPodEvictionPolicy !== "AlwaysAllow") return "set unhealthyPodEvictionPolicy: AlwaysAllow, so a Pod that never became Ready cannot block the drain";
  return null;
}

function fact(name, writer = RUN) {
  const facts = readFacts();
  assert.ok(name in facts, `${name} is missing: run ${writer}`);
  return facts[name];
}

test("prediction.json holds your guess", () => {
  const p = JSON.parse(fs.readFileSync(file("prediction.json"), "utf8"));
  assert.ok(Number.isInteger(p.failed_requests_guess) && p.failed_requests_guess >= 0,
    "write your guess in prediction.json as a whole number, for example { \"failed_requests_guess\": 30 }, and commit it before the first drain");
});

test("deployment.yaml has a readiness probe, a preStop sleep and a grace period", () => {
  const d = readYaml(file("deployment.yaml"));
  assert.equal(d.spec?.replicas, 3, "keep replicas: 3");
  const pod = d.spec.template.spec;
  const c = pod.containers[0];
  const r = c.readinessProbe?.httpGet;
  assert.ok(r, "the container has no readinessProbe: add httpGet on /ready, port 8080");
  assert.equal(r.path, "/ready", "the readiness probe must ask /ready");
  assert.equal(Number(r.port), 8080, "the readiness probe must use port 8080");
  const pre = c.lifecycle?.preStop;
  assert.ok(pre, "the container has no lifecycle.preStop hook: add a sleep of 5 seconds");
  let seconds = pre.sleep?.seconds;
  if (seconds === undefined && Array.isArray(pre.exec?.command)) {
    const m = pre.exec.command.join(" ").match(/\bsleep\s+(\d+)\b/);
    if (m) seconds = Number(m[1]);
  }
  assert.ok(Number.isInteger(seconds) && seconds >= 3, "the preStop hook must sleep 3 seconds or more (lifecycle.preStop.sleep.seconds)");
  const grace = pod.terminationGracePeriodSeconds;
  assert.ok(Number.isInteger(grace) && grace > seconds + 1, `terminationGracePeriodSeconds must be more than the preStop sleep plus 1 (${seconds + 1}): it is ${grace ?? "not set"}`);
  for (const k of ["requests", "limits"]) {
    for (const r2 of ["cpu", "memory"]) assert.ok(c.resources?.[k]?.[r2], `the container needs resources.${k}.${r2}`);
  }
});

test("pdb.yaml keeps 2 of 3 Pods and allows 1", () => {
  const pdb = fs.existsSync(file("pdb.yaml")) ? readYaml(file("pdb.yaml")) : null;
  const problem = budgetProblem(pdb);
  assert.equal(problem, null, problem ?? "");
});

test("the naive drain ran and the node came back", () => {
  assert.ok(fact("c11.p1.naive_total_requests", `${RUN} naive first`) > 0, "c11.p1.naive_total_requests is 0: run node run.mjs naive first");
  assert.equal(fact("c11.p1.naive_uncordoned", `${RUN} naive first`), true, "the naive trial did not see the node back: run node run.mjs naive first, then restart and uncordon the node it names");
});

test("the safe drain failed no request", () => {
  const n = fact("c11.p1.safe_failed_requests", `${RUN} safe`);
  assert.equal(n, 0, `c11.p1.safe_failed_requests is ${n}, the goal is 0. Check the readiness probe, the preStop sleep and the budget, then run the safe trial again.`);
});

test("the budget held at least 2 Pods Ready and made the drain wait", () => {
  const ready = fact("c11.p1.safe_ready_pods_min", `${RUN} safe`);
  assert.ok(ready >= 2, `c11.p1.safe_ready_pods_min is ${ready}: the budget should keep at least 2 Pods Ready`);
  const allowed = fact("c11.p1.safe_pdb_allowed_min", `${RUN} safe`);
  assert.equal(allowed, 0, `c11.p1.safe_pdb_allowed_min is ${allowed}: at 0 the budget refused an eviction once, which proves it made the drain wait`);
});

test("after the safe drain the node was patched and uncordoned", () => {
  assert.equal(fact("c11.p1.safe_node_restarted", `${RUN} safe`), true, `restart the drained node with docker restart <node> before you uncordon it, then run ${RUN} safe again`);
  assert.equal(fact("c11.p1.safe_uncordoned", `${RUN} safe`), true, "uncordon the drained node when it is Ready again: kubectl uncordon <node> --context kind-kc-c11");
});
