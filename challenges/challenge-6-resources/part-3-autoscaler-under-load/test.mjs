// test.mjs: challenge 6 part 3.
//   node --test challenges/challenge-6-resources/part-3-autoscaler-under-load/test.mjs
// "files" reads deployment.yaml, hpa.yaml and the metrics-server manifest and needs no cluster.
// "facts" reads facts.json, which run.mjs --record writes from your own cluster.
// c6.p3.scale_down_s is reported, not required: the documented scale-down window is 300 s,
// and a run whose wait ended first still passes.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { parseCpuMillis } from "../../../toolkit/kube.js";

const RUN = "node challenges/challenge-6-resources/part-3-autoscaler-under-load/run.mjs --record";

function find(file, kind, name) {
  const d = readYamlAll(new URL(file, import.meta.url)).find((x) => x?.kind === kind && x.metadata?.name === name);
  assert.ok(d, `${file} has no ${kind} named ${name}`);
  return d;
}

describe("files", () => {
  test("deployment.yaml: a CPU request from 50m to 500m and a CPU limit", () => {
    const d = find("./deployment.yaml", "Deployment", "daftar-api");
    const res = (d.spec?.template?.spec?.containers ?? []).find((c) => c.name === "daftar-api")?.resources ?? {};
    const req = res.requests?.cpu;
    assert.ok(req, "no CPU request: the HPA cannot compute a percentage of a request that does not exist");
    const m = parseCpuMillis(req);
    assert.ok(m >= 50 && m <= 500, `CPU request ${req}: use a value from 50m to 500m (the chapter uses 100m)`);
    assert.ok(res.limits?.cpu, "no CPU limit: every Pod sets requests and limits (the chapter uses 500m)");
    assert.ok(res.requests?.memory && res.limits?.memory, "keep the memory request and limit of 256Mi");
  });

  test("hpa.yaml: minReplicas 1, maxReplicas 5, averageUtilization 50", () => {
    const h = find("./hpa.yaml", "HorizontalPodAutoscaler", "daftar-api");
    assert.equal(h.spec?.minReplicas, 1, "hpa.yaml: keep minReplicas: 1");
    assert.equal(h.spec?.maxReplicas, 5, "hpa.yaml: keep maxReplicas: 5");
    const cpu = (h.spec?.metrics ?? []).find((m) => m.type === "Resource" && m.resource?.name === "cpu");
    assert.equal(cpu?.resource?.target?.averageUtilization, 50, "hpa.yaml: keep the cpu target averageUtilization: 50");
    assert.equal(h.spec?.behavior, undefined, "hpa.yaml: leave out behavior; the defaults are what this part measures");
  });

  test("metrics-server/components-v0.9.1.yaml: the v0.9.1 Deployment", () => {
    const d = find("./metrics-server/components-v0.9.1.yaml", "Deployment", "metrics-server");
    assert.equal(d.spec?.template?.spec?.containers?.[0]?.image, "registry.k8s.io/metrics-server/metrics-server:v0.9.1");
  });
});

describe("facts", () => {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };

  test("the CPU request was recorded", () => {
    const v = need("c6.p3.cpu_request_m");
    assert.ok(typeof v === "number" && v > 0, `c6.p3.cpu_request_m is ${v}: add the CPU request, apply, then run again`);
  });

  test("the HPA scaled above 1 and at most to 5", () => {
    const v = need("c6.p3.max_replicas");
    assert.ok(typeof v === "number" && v > 1, `c6.p3.max_replicas is ${v}: the HPA never went above 1 Pod; check the load Pod and hpa.yaml`);
    assert.ok(v <= 5, `c6.p3.max_replicas is ${v}, above maxReplicas 5`);
  });

  test("the first scale-up time is a number", () => {
    const v = need("c6.p3.first_scale_up_s");
    assert.equal(typeof v, "number", `c6.p3.first_scale_up_s is ${v}: no sample had more than 1 replica`);
  });
});
