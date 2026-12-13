// Lab 22.4: the checks.
//
//   node --test challenges/lab-22-4-data-that-survives/test.mjs
//
// It reads your files and facts.json only, so it still passes after you delete the cluster.
// The file checks fail on the starter. The fact checks need a run of run.mjs.
//
// KC_STATIC_ONLY=1 skips the fact checks (no run needed). KC_LAB_DIR=<folder> reads the files
// from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { parseMemBytes } from "../../toolkit/kube.js";
import { readFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, labDir } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs on kc-c22 (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;

function doc(file, kind) {
  const d = parseAll(fs.readFileSync(path.join(labDir(), file), "utf8")).find((x) => x?.kind === kind);
  assert.ok(d, `${file} holds no ${kind}`);
  return d;
}

test("statefulset.yaml: the data lives on a claim template, mounted at /var/lib/postgresql", () => {
  const s = doc("statefulset.yaml", "StatefulSet");
  const pod = s.spec?.template?.spec ?? {};
  assert.ok(!(pod.volumes ?? []).some((v) => v.emptyDir !== undefined), "statefulset.yaml: the volume data is an emptyDir, which goes with the Pod (chapter 8.2)");
  const t = (s.spec?.volumeClaimTemplates ?? []).find((x) => x.metadata?.name === "data");
  assert.ok(t, "statefulset.yaml: no volumeClaimTemplates entry named data (chapter 8.4)");
  const modes = t.spec?.accessModes ?? [];
  assert.ok(modes.length > 0 && modes.every((m) => m === "ReadWriteOnce" || m === "ReadWriteOncePod"), "statefulset.yaml: the claim template's accessModes should be ReadWriteOnce (chapter 8.3)");
  const size = parseMemBytes(t.spec?.resources?.requests?.storage);
  assert.ok(size > 0 && size <= 5 * 1024 ** 3, "statefulset.yaml: the claim template asks for no storage, or more than 5Gi (chapter 8.3)");
  const cls = t.spec?.storageClassName;
  assert.ok(cls === undefined || cls === "standard", `statefulset.yaml: storageClassName ${cls} does not exist on kind; leave it out to get standard (chapter 8.3)`);
  const c = (pod.containers ?? []).find((x) => x.name === "postgres") ?? {};
  const mount = (c.volumeMounts ?? []).find((m) => m.name === "data");
  assert.equal(mount?.mountPath, "/var/lib/postgresql", "statefulset.yaml: Postgres 18 keeps its data under /var/lib/postgresql; the old path stops it with Error: in 18+ (chapter 8.5)");
  const pw = (c.env ?? []).find((e) => e.name === "POSTGRES_PASSWORD")?.valueFrom?.secretKeyRef;
  assert.equal(pw?.name, "postgres-auth", "statefulset.yaml: POSTGRES_PASSWORD should come from the Secret postgres-auth (chapter 5.3)");
});

test("service.yaml: a headless Service for app=postgres on 5432", () => {
  const s = doc("service.yaml", "Service");
  assert.equal(s.spec?.clusterIP, "None", "service.yaml: without clusterIP: None, postgres-0.postgres does not resolve (chapter 8.4)");
  assert.deepEqual(s.spec?.selector, { app: "postgres" }, "service.yaml: the selector should be app: postgres");
  assert.ok((s.spec?.ports ?? []).some((p) => p.port === 5432), "service.yaml: the port should be 5432");
});

test("migration-sql.yaml: the migration is safe to run twice", () => {
  const cm = doc("migration-sql.yaml", "ConfigMap");
  const sql = cm.data?.["001-create-products.sql"] ?? "";
  assert.match(sql, /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+products/i, "migration-sql.yaml: a second run fails with relation \"products\" already exists (chapter 8.6)");
  assert.match(sql, /ON\s+CONFLICT\s*\(\s*sku\s*\)\s+DO\s+NOTHING/i, "migration-sql.yaml: the INSERT adds the rows again on a second run; end it so a known sku is skipped (chapter 8.6)");
});

test("migrate-job.yaml: the Job fails fast and does not retry forever", () => {
  const j = doc("migrate-job.yaml", "Job");
  assert.equal(j.spec?.template?.spec?.restartPolicy, "Never", "migrate-job.yaml: restartPolicy should be Never, so each try is a new Pod you can read (chapter 8.6)");
  assert.equal(j.spec?.backoffLimit, 2, "migrate-job.yaml: backoffLimit should be 2, not the default 6 (chapter 8.6)");
  assert.equal(j.spec?.activeDeadlineSeconds, 120, "migrate-job.yaml: activeDeadlineSeconds should be 120, so a stuck migration ends (chapter 8.6)");
});

function fact(name) {
  const v = readFacts()[`${P}.${name}`];
  assert.ok(v !== undefined && v !== null, `${P}.${name} is missing: node challenges/lab-22-4-data-that-survives/run.mjs`);
  return v;
}

test("facts: the claim is Bound, and the migration ran twice with 3 products", live, () => {
  assert.equal(fact("claim_phase"), "Bound", `${P}.claim_phase is not Bound`);
  assert.equal(fact("migrate_run1_status"), "Complete", `${P}.migrate_run1_status is ${readFacts()[`${P}.migrate_run1_status`]}`);
  assert.equal(fact("migrate_run2_status"), "Complete", `${P}.migrate_run2_status is ${readFacts()[`${P}.migrate_run2_status`]}: the SQL is not safe to run twice`);
  assert.equal(fact("products_count"), 3, `${P}.products_count is ${readFacts()[`${P}.products_count`]}, expected 3`);
});

test("facts: the rows survived a Pod delete", live, () => {
  const before = fact("rows_before");
  assert.ok(before >= 1, `${P}.rows_before is ${before}: add orders first`);
  assert.equal(fact("pod_replaced"), true, `${P}.pod_replaced is false: the Pod was not replaced`);
  assert.equal(fact("rows_after_delete"), before, `${P}.rows_after_delete is ${readFacts()[`${P}.rows_after_delete`]}, expected ${before}: the data was not on the claim`);
});

test("facts: the Pod waited for the node of its volume, and the rows survived", live, () => {
  assert.equal(fact("pending_on_cordon"), true, `${P}.pending_on_cordon is false: the new Pod did not wait while the node was cordoned`);
  assert.match(String(fact("pending_reason")), /node affinity/i, `${P}.pending_reason does not name the volume's node affinity`);
  assert.equal(fact("rows_after_node"), fact("rows_before"), `${P}.rows_after_node differs from ${P}.rows_before`);
});
