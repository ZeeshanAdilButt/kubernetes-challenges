// Challenge 10 part 1: the checks of your five case files, your notes and your facts.
//
//   node --test challenges/challenge-10-debugging/part-1-wont-run/test.mjs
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
const RUN = "node challenges/challenge-10-debugging/part-1-wont-run/run.mjs";
const caseFile = (name) => path.join(here, "cases", `${name}.yaml`);
const GI = 1024 ** 3;

function load(name) {
  return readCase(caseFile(name));
}

/** The fields every daftar-api case keeps, apart from its fault. */
function sharedShape(c, { image = "daftar-api:1.0.0", resources = true } = {}) {
  assert.equal(c.image, image, `${c.name}: the image changed; change only the one line of the fault`);
  assert.equal(c.imagePullPolicy, "IfNotPresent", `${c.name}: imagePullPolicy changed`);
  assert.deepEqual(c.ports, [{ containerPort: 8080 }], `${c.name}: the container port changed`);
  assert.deepEqual(c.readinessProbe, { httpGet: { path: "/ready", port: 8080 } }, `${c.name}: the readiness probe changed`);
  if (resources) {
    assert.deepEqual(c.resources, { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "250m", memory: "128Mi" } }, `${c.name}: the resources changed`);
  }
}

describe("case files", () => {
  test("cases/case-01.yaml", () => {
    const docs = load("case-01");
    const c = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    assert.ok(c, "case 01: the Deployment daftar-api is missing from case-01.yaml");
    assert.equal(c.image, "daftar-api:1.0.0", "case 01: the image tag is not one that was built and loaded into kc-c10");
  });

  test("cases/case-02.yaml", () => {
    const docs = load("case-02");
    const secret = findDoc(docs, "Secret", "daftar-db");
    assert.ok(secret, "case 02: the Secret daftar-db is missing from case-02.yaml");
    const c = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    const ref = (c?.env ?? []).find((e) => e.name === "DB_PASSWORD")?.valueFrom?.secretKeyRef;
    assert.ok(ref, "case 02: DB_PASSWORD no longer comes from the Secret");
    assert.equal(ref.name, "daftar-db", "case 02: the Pod asks a Secret that is not in the file");
    const keys = Object.keys({ ...(secret.stringData ?? {}), ...(secret.data ?? {}) });
    assert.ok(keys.includes(ref.key), "case 02: the Pod asks the Secret for a key it does not have");
  });

  test("cases/case-03.yaml", () => {
    const docs = load("case-03");
    const c = firstContainer(findDoc(docs, "Deployment", "report-builder"));
    assert.ok(c, "case 03: the Deployment report-builder is missing from case-03.yaml");
    const limit = c.resources?.limits?.memory;
    const request = c.resources?.requests?.memory;
    const msg = "case 03: the memory the Pod asks for is more than any laptop node offers";
    assert.ok(limit !== undefined, "case 03: the container has no memory limit");
    assert.ok(parseMemBytes(limit) <= GI, msg);
    if (request !== undefined) assert.ok(parseMemBytes(request) <= GI, msg);
  });

  test("cases/case-04.yaml", () => {
    const docs = load("case-04");
    const pvc = findDoc(docs, "PersistentVolumeClaim", "report-data");
    assert.ok(pvc, "case 04: the claim report-data is missing from case-04.yaml");
    const cls = pvc.spec?.storageClassName;
    assert.ok(cls === undefined || cls === "standard", "case 04: the claim names a StorageClass this cluster does not have");
  });

  test("cases/case-05.yaml", () => {
    const docs = load("case-05");
    const c = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    assert.ok(c, "case 05: the Deployment daftar-api is missing from case-05.yaml");
    assert.equal((c.command ?? [])[0], "node", "case 05: the first word of the command is not a program in the image");
  });

  test("every container still sets requests and limits", () => {
    for (const name of ["case-01", "case-02", "case-03", "case-04", "case-05"]) {
      for (const { container } of allContainers(load(name))) {
        const r = container.resources ?? {};
        assert.ok(r.limits?.memory, `${name}: container ${container.name} has no memory limit`);
        assert.ok(r.limits?.cpu, `${name}: container ${container.name} has no CPU limit`);
        assert.ok(r.requests?.cpu, `${name}: container ${container.name} has no CPU request`);
      }
    }
  });

  test("nothing but the one line of each fault changed", () => {
    const nsOk = (docs, n) => {
      const ns = findDoc(docs, "Namespace", `c10-${n}`);
      assert.ok(ns, `case ${n}: the Namespace c10-${n} is missing`);
      assert.equal(ns.metadata?.labels?.["kc.challenge"], "10", `case ${n}: the Namespace lost its kc.challenge label`);
    };
    let docs = load("case-01");
    nsOk(docs, "01");
    const c1 = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    sharedShape(c1, { image: c1.image });
    assert.equal(c1.command, undefined, "case 01: a command was added");

    docs = load("case-02");
    nsOk(docs, "02");
    const s2 = findDoc(docs, "Secret", "daftar-db");
    assert.deepEqual(s2.stringData, { password: "not-a-real-password" }, "case 02: the Secret changed; the fault is not in the Secret");
    const c2 = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    sharedShape(c2);
    assert.equal((c2.env ?? []).length, 1, "case 02: the env list changed");

    docs = load("case-03");
    nsOk(docs, "03");
    const c3 = firstContainer(findDoc(docs, "Deployment", "report-builder"));
    sharedShape(c3, { resources: false });
    assert.equal(c3.name, "report-builder", "case 03: the container name changed");
    assert.equal(c3.resources?.requests?.cpu, "50m", "case 03: the CPU request changed");
    assert.equal(c3.resources?.limits?.cpu, "250m", "case 03: the CPU limit changed");

    docs = load("case-04");
    nsOk(docs, "04");
    const pvc = findDoc(docs, "PersistentVolumeClaim", "report-data");
    assert.deepEqual(pvc.spec?.accessModes, ["ReadWriteOnce"], "case 04: the claim's access mode changed");
    assert.equal(pvc.spec?.resources?.requests?.storage, "100Mi", "case 04: the claim's size changed");
    const d4 = findDoc(docs, "Deployment", "report-writer");
    const c4 = firstContainer(d4);
    sharedShape(c4);
    assert.deepEqual(c4.volumeMounts, [{ name: "report-data", mountPath: "/data" }], "case 04: the volume mount changed");
    assert.deepEqual(d4.spec.template.spec.volumes, [{ name: "report-data", persistentVolumeClaim: { claimName: "report-data" } }], "case 04: the Pod's volumes changed");

    docs = load("case-05");
    nsOk(docs, "05");
    const c5 = firstContainer(findDoc(docs, "Deployment", "daftar-api"));
    sharedShape(c5);
    assert.equal((c5.command ?? []).length, 2, "case 05: the command has a different number of words");
    assert.equal(c5.command[1], "server.mjs", "case 05: the second word of the command changed");
  });
});

const NOTE_WORDS = {
  "case-01": ["ErrImagePull", "ImagePullBackOff"],
  "case-02": ["couldn't find key", "CreateContainerConfigError"],
  "case-03": ["Insufficient memory"],
  "case-04": ["unbound immediate", "not found"],
  "case-05": ["executable file not found", "StartError", "RunContainerError"],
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
    for (const n of ["01", "02", "03", "04", "05"]) {
      const v = need(`c10.p1.c${n}_first_status`, `${RUN} on the starter file (git restore it and apply it first)`);
      assert.notEqual(v, "Running 1/1", `c10.p1.c${n}_first_status is Running 1/1: the first run saw case ${n} already fixed; git restore the case file, apply it, delete the fact, run run.mjs, then fix it again`);
    }
  });

  test("every case runs now", () => {
    for (const n of ["01", "02", "03", "04", "05"]) {
      const v = need(`c10.p1.c${n}_status`);
      assert.equal(v, "Running 1/1", `case ${n} is ${v}, the goal is Running 1/1`);
    }
  });

  test("the claim of case 04 is bound", () => {
    const v = need("c10.p1.c04_pvc_phase");
    assert.equal(v, "Bound", `the claim report-data in c10-04 is ${v}, the goal is Bound`);
  });

  test("all five are fixed", () => {
    const v = need("c10.p1.fixed_count", `${RUN} --record`);
    assert.equal(v, 5, `c10.p1.fixed_count is ${v}, the goal is 5`);
  });
});
