// Challenge 7 part 1: the test.
//
//   node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs
//
// "files" reads your pvc.yaml and postgres.yaml (no cluster needed). "facts" reads the numbers
// run.mjs wrote to facts.json, so it passes only after your own run.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { parseMemBytes } from "../../../toolkit/kube.js";

const file = (name) => new URL(`./${name}`, import.meta.url);
const RUN = "node challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/run.mjs --record";

describe("files", () => {
  test("pvc.yaml: a claim kind can provision", () => {
    const pvc = readYaml(file("pvc.yaml"));
    assert.equal(pvc?.kind, "PersistentVolumeClaim", "pvc.yaml must hold a PersistentVolumeClaim");
    assert.equal(pvc.metadata?.name, "postgres-data", "the claim must be named postgres-data (postgres.yaml uses that name)");
    const modes = pvc.spec?.accessModes ?? [];
    assert.ok(modes.includes("ReadWriteOnce") || modes.includes("ReadWriteOncePod"), "accessModes must include ReadWriteOnce (or ReadWriteOncePod): kind's local-path volumes are on one node");
    const storage = pvc.spec?.resources?.requests?.storage;
    assert.ok(storage, "the claim needs resources.requests.storage, for example 1Gi");
    assert.ok(parseMemBytes(storage) <= parseMemBytes("5Gi"), `the claim asks for ${storage}; 5Gi or less is enough for this challenge`);
    const cls = pvc.spec?.storageClassName;
    assert.ok(cls === undefined || cls === null || cls === "standard", `storageClassName "${cls}" does not exist on kind; leave the line out to use the default class, or name standard`);
  });

  test("postgres.yaml: one Postgres with the claim at the Postgres 18 path", () => {
    const d = readYaml(file("postgres.yaml"));
    assert.equal(d?.kind, "Deployment", "postgres.yaml must hold a Deployment");
    assert.equal(d.metadata?.name, "postgres", "the Deployment must be named postgres");
    assert.equal(d.spec?.replicas, 1, "replicas must be 1: two Postgres servers must never share one data folder");
    assert.equal(d.spec?.strategy?.type, "Recreate", "strategy.type must be Recreate, so the old Pod lets go of the claim before the new one starts");
    const pod = d.spec?.template?.spec ?? {};
    const vol = (pod.volumes ?? []).find((v) => v.persistentVolumeClaim?.claimName === "postgres-data");
    assert.ok(vol, "no volume comes from the claim postgres-data");
    const c = (pod.containers ?? []).find((x) => x.name === "postgres") ?? (pod.containers ?? [])[0];
    assert.ok(c, "no container in the Pod template");
    const mount = (c.volumeMounts ?? []).find((m) => m.name === vol.name);
    assert.ok(mount, `the container does not mount the volume ${vol.name}`);
    assert.equal(
      mount.mountPath,
      "/var/lib/postgresql",
      mount.mountPath === "/var/lib/postgresql/data"
        ? "the claim is mounted at /var/lib/postgresql/data; Postgres 18 images keep their data under /var/lib/postgresql"
        : `the claim is mounted at ${mount.mountPath}; mount it at /var/lib/postgresql`,
    );
    const pw = (c.env ?? []).find((e) => e.name === "POSTGRES_PASSWORD");
    assert.equal(pw?.valueFrom?.secretKeyRef?.name, "postgres-auth", "POSTGRES_PASSWORD must come from secretKeyRef postgres-auth, not a value in the file");
    for (const k of ["requests", "limits"]) {
      assert.ok(c.resources?.[k]?.cpu && c.resources?.[k]?.memory, `the postgres container must set ${k} for cpu and memory`);
    }
  });
});

describe("facts", () => {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };

  test("the control lost its table with its Pod", () => {
    assert.equal(need("c7.p1.control_rows_after"), 0, "c7.p1.control_rows_after should be 0: the Postgres with no claim starts empty");
  });

  test("your claim is Bound", () => {
    assert.equal(need("c7.p1.yours_claim_phase"), "Bound", "c7.p1.yours_claim_phase is not Bound: read kubectl describe pvc postgres-data");
  });

  test("your rows survived a new Pod", () => {
    const before = need("c7.p1.yours_rows_before");
    const after = need("c7.p1.yours_rows_after");
    assert.ok(before >= 1, "c7.p1.yours_rows_before is 0: run.mjs found no rows to keep");
    assert.equal(after, before, `c7.p1.yours_rows_after is ${after}, but ${before} rows were there before the delete`);
    assert.equal(need("c7.p1.yours_pod_replaced"), true, "c7.p1.yours_pod_replaced is not true: the count must come from a new Pod");
  });
});
