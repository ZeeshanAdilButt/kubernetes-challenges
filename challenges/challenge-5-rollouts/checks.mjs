// checks.mjs: the file checks the four test.mjs files of challenge 5 share. Needs Node only.

import assert from "node:assert/strict";
import { readYamlAll } from "../../toolkit/yaml.js";
import { readFacts } from "../../toolkit/facts.js";

/** The Deployment daftar-api of a part's deployment.yaml and its container. */
export function readDeployment(url) {
  const docs = readYamlAll(url);
  const d = docs.find((x) => x?.kind === "Deployment" && x.metadata?.name === "daftar-api");
  assert.ok(d, "deployment.yaml has no Deployment named daftar-api");
  const c = (d.spec?.template?.spec?.containers ?? []).find((x) => x.name === "daftar-api");
  assert.ok(c, "deployment.yaml: the Deployment has no container named daftar-api");
  return { d, c, pod: d.spec.template.spec };
}

/**
 * Resolves maxSurge or maxUnavailable for a replica count, as the Deployment controller does:
 * a percentage rounds up for maxSurge and down for maxUnavailable.
 */
export function resolveLimit(value, replicas, roundUp) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  const m = String(value ?? "").trim().match(/^(\d+)%$/);
  if (!m) return null;
  const x = (replicas * Number(m[1])) / 100;
  return roundUp ? Math.ceil(x) : Math.floor(x);
}

/** Asserts the readiness probe of part 2: httpGet /ready on port 8080. */
export function assertReadiness(c) {
  const g = c.readinessProbe?.httpGet;
  assert.ok(g && g.path === "/ready" && (g.port === 8080 || g.port === "8080"), "no readinessProbe with httpGet on path /ready, port 8080: the cluster cannot tell when a new Pod is ready");
}

/**
 * The preStop wait in seconds: lifecycle.preStop.sleep.seconds, or an exec hook that runs
 * sleep N (["sleep", "5"] or ["sh", "-c", "sleep 5"]). null when there is none.
 */
export function preStopSeconds(c) {
  const pre = c.lifecycle?.preStop;
  if (!pre) return null;
  if (pre.sleep) return pre.sleep.seconds;
  const cmd = pre.exec?.command;
  if (Array.isArray(cmd)) {
    const m = cmd.join(" ").match(/(?:^|\s)sleep\s+(\d+)(?:\s|$)/);
    if (m) return Number(m[1]);
  }
  return null;
}

/** Asserts the preStop and grace period of part 3. */
export function assertPreStopAndGrace(c, pod) {
  const s = preStopSeconds(c);
  assert.ok(s !== null, "no lifecycle.preStop on the container: add a preStop sleep, for example seconds: 8, so the old Pod waits before SIGTERM");
  assert.ok(Number.isInteger(s) && s >= 3, `the preStop sleep is ${s} s: use a whole number of 3 seconds or more`);
  const g = pod.terminationGracePeriodSeconds;
  assert.ok(g !== undefined && g !== null, "terminationGracePeriodSeconds is not written: set it under the Pod spec, for example 20");
  assert.ok(Number.isInteger(g) && g > s + 1, `terminationGracePeriodSeconds is ${g}: it must be greater than the preStop sleep (${s} s) plus 1 s for the drain`);
}

/** The facts, and a reader that fails with the command that writes a missing fact. */
export function factsReader(command) {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts && facts[name] !== null, `${name} is missing: run ${command}`);
    return facts[name];
  };
  return { facts, need };
}
