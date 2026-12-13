// template.test.mjs: renders the daftar-api chart with helm template and checks what it makes.
// Needs Helm 4 and no cluster, so it still passes after the cluster is deleted.
//
//   node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs
//
// The rendered text is read with the toolkit's YAML reader. On the starter the first render
// fails (a YAML parse error), and each test says "helm template failed: fix helm lint first".

import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { VALUES, containers, docs, find, render, renderFails } from "../lib.mjs";

const labelsOf = (d) => d?.metadata?.labels ?? {};
const SELECTOR = { "app.kubernetes.io/name": "daftar-api", "app.kubernetes.io/instance": "daftar-api" };
const envValue = (deploy, name) => deploy.spec.template.spec.containers[0].env.find((e) => e.name === name)?.value;

describe("the daftar-api chart, rendered", () => {
  test("the Service selects the Pods", () => {
    const list = docs(render());
    const svc = find(list, "Service", "daftar-api");
    const deploy = find(list, "Deployment", "daftar-api");
    assert.ok(svc && deploy, "the render has no Service or Deployment named daftar-api");
    const selector = svc.spec?.selector ?? {};
    assert.ok(!("app" in selector), "the Service selects app: daftar-api, which no Pod has; use the selector helper in both places");
    assert.deepEqual(deploy.spec.selector.matchLabels, SELECTOR, "matchLabels must be exactly app.kubernetes.io/name and app.kubernetes.io/instance, from the selector helper");
    assert.deepEqual(selector, deploy.spec.selector.matchLabels, "the Service selector and the Deployment's matchLabels differ; use the selector helper in both places");
    const podLabels = labelsOf(deploy.spec.template);
    for (const [k, v] of Object.entries(SELECTOR)) assert.equal(podLabels[k], v, `the Pod template has no ${k}: ${v}`);
  });

  test("the selector holds nothing that changes", () => {
    const deploy = find(docs(render()), "Deployment", "daftar-api");
    const m = deploy.spec.selector.matchLabels;
    assert.ok(!("app.kubernetes.io/version" in m), "matchLabels holds app.kubernetes.io/version, which changes on every release");
    assert.ok(!("helm.sh/chart" in m), "matchLabels holds helm.sh/chart, which changes with every chart version");
  });

  test("every object has the full labels", () => {
    const list = docs(render());
    const objs = [find(list, "Deployment", "daftar-api"), find(list, "Service", "daftar-api"), find(list, "Pod", "daftar-api-test-ready")];
    for (const o of objs) {
      assert.ok(o, "the render lacks the Deployment, the Service or the test Pod daftar-api-test-ready");
      const l = labelsOf(o);
      assert.equal(l["helm.sh/chart"], "daftar-api-0.2.0", `${o.kind} ${o.metadata.name} has no helm.sh/chart: daftar-api-0.2.0`);
      assert.equal(l["app.kubernetes.io/managed-by"], "Helm", `${o.kind} ${o.metadata.name} has no app.kubernetes.io/managed-by: Helm`);
      assert.equal(l["kc.challenge"], "13", `${o.kind} ${o.metadata.name} has no kc.challenge: "13"`);
    }
  });

  test("an empty db.host stops the render when postgres is off", () => {
    const r = renderFails(["--set", "postgres.enabled=false"]);
    if (r.code === 0) assert.fail("the render passed and DB_URL points at localhost; use required, not default");
    assert.match(r.stderr, /db\.host is required when postgres\.enabled is false/, `the render failed, but not with the required message: ${r.stderr.trim().split("\n")[0]}`);
  });

  test("prod values render", () => {
    const list = docs(render(["-f", path.join(VALUES, "prod.yaml")]));
    const deploy = find(list, "Deployment", "daftar-api");
    assert.equal(deploy.spec.replicas, 3, "prod should render replicas: 3");
    assert.match(envValue(deploy, "DB_URL") ?? "", /@kapra-db\.prod\.internal:5432\/kapra$/, "prod's DB_URL should name kapra-db.prod.internal:5432/kapra");
    const r = deploy.spec.template.spec.containers[0].resources;
    assert.equal(r.limits.memory, "256Mi", "prod should raise limits.memory to 256Mi");
    assert.equal(r.requests.memory, "128Mi", "prod should keep requests.memory at 128Mi: values maps merge");
    assert.equal(find(list, "StatefulSet"), null, "prod renders a StatefulSet; postgres.enabled is false there");
  });

  test("env values are strings", () => {
    const deploy = find(docs(render()), "Deployment", "daftar-api");
    const v = envValue(deploy, "WARMUP_MS");
    assert.equal(typeof v, "string", "WARMUP_MS renders as a number; pipe it to quote");
    assert.equal(v, "0");
    for (const e of deploy.spec.template.spec.containers[0].env) {
      if ("value" in e) assert.equal(typeof e.value, "string", `${e.name} renders as a ${typeof e.value}; pipe it to quote`);
    }
  });

  test("dev values render", () => {
    const list = docs(render(["-f", path.join(VALUES, "dev.yaml")]));
    const deploy = find(list, "Deployment", "daftar-api");
    assert.equal(envValue(deploy, "LOG_LEVEL"), "debug", "dev should render LOG_LEVEL debug");
    assert.equal(deploy.spec.replicas, 2, "dev should keep replicas: 2");
    for (const { doc, c } of containers(list)) {
      assert.ok(c.resources?.requests?.cpu && c.resources?.requests?.memory && c.resources?.limits?.cpu && c.resources?.limits?.memory, `${doc.kind} ${doc.metadata.name}: container ${c.name} has no requests or limits`);
    }
  });
});
