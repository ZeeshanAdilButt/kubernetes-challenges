// Challenge 10 part 2: the checks of your five case files, your notes and your facts.
//
//   node --test challenges/challenge-10-debugging/part-2-runs-but-wrong/test.mjs
//
// The file checks and the notes check need no cluster. The facts come from run.mjs, so the
// test still passes after the cluster is deleted. A failing message names the symptom, never
// the fix.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseMemBytes } from "../../../toolkit/kube.js";
import { readFacts } from "../../../toolkit/facts.js";
import { allContainers, checkNotes, findDoc, firstContainer, readCase } from "../common.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-10-debugging/part-2-runs-but-wrong/run.mjs";
const load = (name) => readCase(path.join(here, "cases", `${name}.yaml`));
const MI = 1024 ** 2;
const API_RESOURCES = { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "250m", memory: "128Mi" } };
const READY = { httpGet: { path: "/ready", port: 8080 } };

describe("case files", () => {
  test("cases/case-06.yaml", () => {
    const c = firstContainer(findDoc(load("case-06"), "Deployment", "cache-warmer"));
    assert.ok(c, "case 06: the Deployment cache-warmer is missing from case-06.yaml");
    const limit = c.resources?.limits?.memory;
    assert.ok(limit !== undefined, "case 06: the container has no memory limit");
    const b = parseMemBytes(limit);
    assert.ok(b >= 160 * MI && b <= 512 * MI, "case 06: the limit is below what the process holds once its cache is loaded");
  });

  test("cases/case-07.yaml", () => {
    const c = firstContainer(findDoc(load("case-07"), "Deployment", "daftar-api"));
    assert.ok(c?.livenessProbe?.httpGet, "case 07: the liveness probe is missing; it is not the fault, keep it");
    const port = c.ports?.[0]?.containerPort;
    assert.equal(port, 8080, "case 07: the container port changed");
    assert.equal(c.livenessProbe.httpGet.port, port, "case 07: the liveness probe asks a port the app does not listen on");
  });

  test("cases/case-08.yaml", () => {
    const c = firstContainer(findDoc(load("case-08"), "Deployment", "daftar-api"));
    assert.ok(c?.readinessProbe?.httpGet, "case 08: the readiness probe is missing; it is not the fault, keep it");
    assert.equal(c.readinessProbe.httpGet.path, "/ready", "case 08: the readiness probe asks a path the app does not serve");
  });

  test("cases/case-09.yaml", () => {
    const docs = load("case-09");
    const svc = findDoc(docs, "Service", "daftar-api");
    const deploy = findDoc(docs, "Deployment", "daftar-api");
    assert.ok(svc && deploy, "case 09: the Service or the Deployment daftar-api is missing from case-09.yaml");
    const labels = deploy.spec?.template?.metadata?.labels ?? {};
    const selector = svc.spec?.selector ?? {};
    assert.ok(Object.keys(selector).length > 0, "case 09: the Service has no selector");
    for (const [k, v] of Object.entries(selector)) {
      assert.equal(labels[k], v, "case 09: the Service selects a label value no Pod has");
    }
  });

  test("cases/case-10.yaml", () => {
    const docs = load("case-10");
    const deny = findDoc(docs, "NetworkPolicy", "default-deny-egress");
    assert.ok(deny, "case 10: the default deny is gone; removing a protection is not a fix");
    assert.deepEqual(deny.spec, { podSelector: {}, policyTypes: ["Egress"] }, "case 10: the default deny was changed or weakened; removing a protection is not a fix");
    const allow = findDoc(docs, "NetworkPolicy", "allow-dns");
    assert.ok(allow, "case 10: the DNS allow rule is missing");
    const rule = allow.spec?.egress?.[0];
    const value = rule?.to?.[0]?.namespaceSelector?.matchLabels?.["kubernetes.io/metadata.name"];
    assert.equal(value, "kube-system", "case 10: the DNS allow rule points at a namespace that does not exist");
    const ports = (rule?.ports ?? []).map((p) => `${p.protocol ?? "TCP"}/${p.port}`).sort();
    assert.deepEqual(ports, ["TCP/53", "UDP/53"], "case 10: the DNS allow rule must keep both port 53 entries, UDP and TCP");
  });

  test("every container still sets requests and limits", () => {
    for (const name of ["case-06", "case-07", "case-08", "case-09", "case-10"]) {
      for (const { container } of allContainers(load(name))) {
        const r = container.resources ?? {};
        assert.ok(r.limits?.memory, `${name}: container ${container.name} has no memory limit`);
        assert.ok(r.limits?.cpu, `${name}: container ${container.name} has no CPU limit`);
        assert.ok(r.requests?.cpu && r.requests?.memory, `${name}: container ${container.name} has no CPU or memory request`);
      }
    }
  });

  test("nothing but the one line of each fault changed", () => {
    const nsOk = (docs, n) => {
      const ns = findDoc(docs, "Namespace", `c10-${n}`);
      assert.ok(ns, `case ${n}: the Namespace c10-${n} is missing`);
      assert.equal(ns.metadata?.labels?.["kc.challenge"], "10", `case ${n}: the Namespace lost its kc.challenge label`);
    };
    let docs = load("case-06");
    nsOk(docs, "06");
    const c6 = firstContainer(findDoc(docs, "Deployment", "cache-warmer"));
    assert.equal(c6.image, "daftar-api:1.0.0", "case 06: the image changed");
    assert.deepEqual(c6.command?.slice(0, 2), ["node", "-e"], "case 06: the command changed");
    assert.match(c6.command?.[2] ?? "", /Buffer\.alloc\(96 \* 1024 \* 1024, 1\)/, "case 06: the size of the cache changed; the ticket says 96 MB");
    assert.deepEqual(c6.resources?.requests, { cpu: "50m", memory: "64Mi" }, "case 06: the requests changed");
    assert.equal(c6.resources?.limits?.cpu, "250m", "case 06: the CPU limit changed");

    docs = load("case-07");
    nsOk(docs, "07");
    const c7 = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    assert.deepEqual(c7.readinessProbe, READY, "case 07: the readiness probe changed");
    assert.equal(c7.livenessProbe?.httpGet?.path, "/health", "case 07: the liveness path changed");
    assert.deepEqual(c7.resources, API_RESOURCES, "case 07: the resources changed");

    docs = load("case-08");
    nsOk(docs, "08");
    const c8 = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    assert.equal(c8.readinessProbe?.httpGet?.port, 8080, "case 08: the readiness port changed");
    assert.equal(c8.livenessProbe, undefined, "case 08: a liveness probe was added");
    assert.deepEqual(c8.resources, API_RESOURCES, "case 08: the resources changed");
    assert.deepEqual(findDoc(docs, "Service", "daftar-api")?.spec?.selector, { app: "daftar-api" }, "case 08: the Service selector changed");

    docs = load("case-09");
    nsOk(docs, "09");
    const d9 = findDoc(docs, "Deployment", "daftar-api");
    assert.equal(d9.spec?.replicas, 2, "case 09: the replica count changed");
    assert.deepEqual(d9.spec?.template?.metadata?.labels, { app: "daftar-api", "kc.challenge": "10" }, "case 09: the Pod labels changed; the fault is not in the Deployment");
    assert.deepEqual(firstContainer(d9).readinessProbe, READY, "case 09: the readiness probe changed");
    assert.deepEqual(findDoc(docs, "Service", "daftar-api")?.spec?.ports, [{ port: 8080, targetPort: 8080 }], "case 09: the Service ports changed");

    docs = load("case-10");
    nsOk(docs, "10");
    const c10 = firstContainer(findDoc(docs, "Deployment", "stock-sync"));
    assert.equal(c10.image, "busybox:1.37.0", "case 10: the image changed");
    assert.deepEqual(c10.command, ["sh", "-c", "while true; do nslookup kubernetes.default.svc.cluster.local; sleep 5; done"], "case 10: the command changed");
    assert.deepEqual(c10.resources, { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "100m", memory: "32Mi" } }, "case 10: the resources changed");
    const allow = findDoc(docs, "NetworkPolicy", "allow-dns");
    assert.deepEqual(allow.spec?.podSelector, {}, "case 10: allow-dns no longer selects every Pod");
    assert.deepEqual(allow.spec?.policyTypes, ["Egress"], "case 10: the policy types of allow-dns changed");
  });
});

const NOTE_WORDS = {
  "case-06": ["OOMKilled", "137"],
  "case-07": ["Liveness probe failed", "failed liveness probe"],
  "case-08": ["404"],
  "case-09": ["<unset>", "daftar-ap"],
  "case-10": ["connection timed out", "kube-dns"],
};

test("notes.md has three lines of evidence for each case", () => {
  const text = fs.readFileSync(path.join(here, "notes.md"), "utf8");
  const problems = checkNotes(text, NOTE_WORDS);
  assert.deepEqual(problems, [], problems.join("\n"));
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key, how = RUN) => {
    assert.ok(key in facts, `${key} is missing: run ${how}`);
    return facts[key];
  };

  test("the first status of every case was recorded before the fix", () => {
    for (const n of ["06", "07", "08", "09", "10"]) need(`c10.p2.c${n}_first_status`, `${RUN} on the starter file (git restore it and apply it first)`);
  });

  test("the memory and liveness cases no longer restart", () => {
    for (const n of ["06", "07"]) {
      const v = need(`c10.p2.c${n}_new_restarts`);
      assert.equal(v, 0, `c10.p2.c${n}_new_restarts is ${v}, the goal is 0`);
    }
  });

  test("the Service in c10-09 has both Pods as endpoints", () => {
    const v = need("c10.p2.c09_endpoints_count");
    assert.equal(v, 2, `c10.p2.c09_endpoints_count is ${v}, the goal is 2`);
  });

  test("the stock worker in c10-10 finds names", () => {
    const v = need("c10.p2.c10_dns_ok");
    assert.equal(v, true, "c10.p2.c10_dns_ok is false: the lookup from stock-sync still fails");
  });

  test("no node debug Pod is left", () => {
    const v = need("c10.p2.debug_pods_left");
    assert.equal(v, 0, `c10.p2.debug_pods_left is ${v}: delete the Pod whose name starts with node-debugger- in the default namespace, then run ${RUN} --record`);
  });

  test("all five are fixed", () => {
    const v = need("c10.p2.fixed_count", `${RUN} --record`);
    assert.equal(v, 5, `c10.p2.fixed_count is ${v}, the goal is 5`);
  });
});
