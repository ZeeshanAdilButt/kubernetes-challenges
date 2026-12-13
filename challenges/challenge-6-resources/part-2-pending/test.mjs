// test.mjs: challenge 6 part 2.
//   node --test challenges/challenge-6-resources/part-2-pending/test.mjs
// "files" reads big-request.yaml and spread.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs --record writes from your own three-node cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { parseMemBytes } from "../../../toolkit/kube.js";

const RUN = "node challenges/challenge-6-resources/part-2-pending/run.mjs --record";
const Mi = 1024 ** 2;

function find(file, kind, name) {
  const d = readYamlAll(new URL(file, import.meta.url)).find((x) => x?.kind === kind && x.metadata?.name === name);
  assert.ok(d, `${file} has no ${kind} named ${name}`);
  return d;
}

describe("files", () => {
  test("big-request.yaml: a memory request of at most 1024Mi, and a limit", () => {
    const pod = find("./big-request.yaml", "Pod", "report-job");
    const res = pod.spec?.containers?.[0]?.resources ?? {};
    const req = res.requests?.memory;
    assert.ok(req, "no memory request: set requests and limits of 256Mi");
    assert.ok(parseMemBytes(req) <= 1024 * Mi, `memory request ${req} is larger than any node offers`);
    assert.ok(res.limits?.memory, "no memory limit: every Pod sets requests and limits");
  });

  test("spread.yaml: nodeTaintsPolicy Honor with maxSkew 1 and DoNotSchedule", () => {
    const d = find("./spread.yaml", "Deployment", "daftar-api");
    const items = d.spec?.template?.spec?.topologySpreadConstraints ?? [];
    assert.ok(items.length > 0, "spread.yaml has no topologySpreadConstraints: keep the spread rule and fix it");
    const host = items.filter((c) => c.topologyKey === "kubernetes.io/hostname");
    assert.ok(host.length > 0, "keep the constraint with topologyKey kubernetes.io/hostname");
    assert.ok(host.some((c) => c.nodeTaintsPolicy !== undefined), "nodeTaintsPolicy is not set, so the tainted control-plane node counts as a group with 0 Pods");
    const good = host.find((c) => c.nodeTaintsPolicy === "Honor" && c.maxSkew === 1 && (c.whenUnsatisfiable ?? "DoNotSchedule") === "DoNotSchedule");
    assert.ok(good, "put nodeTaintsPolicy: Honor in the same constraint item, and keep maxSkew: 1 and whenUnsatisfiable: DoNotSchedule");
  });

  test("spread.yaml: requests and limits are set", () => {
    const d = find("./spread.yaml", "Deployment", "daftar-api");
    const res = d.spec?.template?.spec?.containers?.[0]?.resources ?? {};
    assert.ok(res.requests?.cpu && res.requests?.memory && res.limits?.cpu && res.limits?.memory, "keep the requests and limits of cpu and memory");
  });
});

describe("facts", () => {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };

  test("the run used three nodes", () => {
    assert.equal(need("c6.p2.node_count"), 3, "c6.p2.node_count should be 3: node toolkit/cluster.mjs create kc-c6 --nodes 3");
  });

  test("the 256Gi control was Pending", () => {
    assert.equal(need("c6.p2.control_big_status"), "Pending");
  });

  test("your report-job runs", () => {
    assert.equal(need("c6.p2.yours_report_status"), "Running", `c6.p2.yours_report_status is ${facts["c6.p2.yours_report_status"]}: delete report-job, apply your fixed file, then run again`);
  });

  test("your report-job runs on a worker", () => {
    const node = need("c6.p2.yours_report_node");
    assert.ok(typeof node === "string" && node !== "" && !node.endsWith("control-plane"), `c6.p2.yours_report_node is ${JSON.stringify(node)}: it should be a worker`);
  });

  test("none of your spread replicas is Pending", () => {
    assert.equal(need("c6.p2.yours_spread_pending_count"), 0, `c6.p2.yours_spread_pending_count is ${facts["c6.p2.yours_spread_pending_count"]}: add nodeTaintsPolicy: Honor, apply, wait for the rollout, then run again`);
  });
});
