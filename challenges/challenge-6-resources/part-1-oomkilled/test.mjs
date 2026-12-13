// test.mjs: challenge 6 part 1.
//   node --test challenges/challenge-6-resources/part-1-oomkilled/test.mjs
// "files" reads deployment.yaml and control.yaml and needs no cluster.
// "facts" reads facts.json, which run.mjs --record writes from your own cluster.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { parseMemBytes } from "../../../toolkit/kube.js";

const RUN = "node challenges/challenge-6-resources/part-1-oomkilled/run.mjs --record";
const Mi = 1024 ** 2;

function deployment(file, name) {
  const docs = readYamlAll(new URL(file, import.meta.url));
  const d = docs.find((x) => x?.kind === "Deployment" && x.metadata?.name === name);
  assert.ok(d, `${file} has no Deployment named ${name}`);
  const c = (d.spec?.template?.spec?.containers ?? []).find((x) => x.name === "daftar-api");
  assert.ok(c, `${file}: the Deployment has no container named daftar-api`);
  return { d, c, res: c.resources ?? {} };
}

describe("files", () => {
  test("deployment.yaml: a memory limit from 224Mi to 512Mi", () => {
    const { res } = deployment("./deployment.yaml", "daftar-api");
    const lim = res.limits?.memory;
    assert.ok(lim, "no memory limit: set one from 224Mi to 512Mi");
    const b = parseMemBytes(lim);
    assert.ok(b >= 224 * Mi, `memory limit is ${lim}; the export needs 160 MB plus the process itself`);
    assert.ok(b <= 512 * Mi, `memory limit is ${lim}; keep it at 512Mi or less, so a mistake cannot fill your laptop`);
  });

  test("deployment.yaml: a memory request equal to the limit", () => {
    const { res } = deployment("./deployment.yaml", "daftar-api");
    const req = res.requests?.memory;
    assert.ok(req, "no memory request");
    assert.equal(parseMemBytes(req), parseMemBytes(res.limits?.memory ?? "0"), `memory request ${req} is not equal to the memory limit ${res.limits?.memory}`);
  });

  test("deployment.yaml: the CPU request is kept", () => {
    const { res } = deployment("./deployment.yaml", "daftar-api");
    assert.ok(res.requests?.cpu, "no CPU request: keep cpu: 100m under requests");
  });

  test("control.yaml is the starter, unchanged", () => {
    const { res } = deployment("./control.yaml", "daftar-api-control");
    assert.equal(res.limits?.memory, "128Mi", "control.yaml must keep the memory limit 128Mi: it is the control");
    assert.equal(res.requests?.memory, undefined, "control.yaml must keep no memory request: it is the control");
  });
});

describe("facts", () => {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };

  test("the control was OOMKilled", () => {
    assert.equal(need("c6.p1.control_reason"), "OOMKilled", "c6.p1.control_reason should be OOMKilled: run part 1 again with the starter control.yaml");
  });

  test("the control's exit code is 137", () => {
    assert.equal(need("c6.p1.control_exit_code"), 137);
  });

  test("your api did not restart", () => {
    assert.equal(need("c6.p1.yours_restart_count"), 0, `c6.p1.yours_restart_count is ${facts["c6.p1.yours_restart_count"]}: raise the memory limit and request, apply, then run again`);
  });

  test("your memory limit is at least 224 MiB", () => {
    const v = need("c6.p1.yours_mem_limit_mb");
    assert.ok(typeof v === "number" && v >= 224, `c6.p1.yours_mem_limit_mb is ${v}: apply your fixed deployment.yaml, then run again`);
  });
});
