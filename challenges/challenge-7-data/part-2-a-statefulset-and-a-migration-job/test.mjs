// Challenge 7 part 2: the test.
//
//   node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs
//
// "files" reads your statefulset.yaml and migration-sql.yaml and checks the fixed files are
// unchanged (no cluster needed). "facts" reads the numbers run.mjs wrote to facts.json.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const file = (name) => new URL(`./${name}`, import.meta.url);
const RUN = "node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record";
const RWO = (modes = []) => modes.includes("ReadWriteOnce") || modes.includes("ReadWriteOncePod");

describe("files", () => {
  test("statefulset.yaml: postgres-0 gets a claim of its own", () => {
    const s = readYaml(file("statefulset.yaml"));
    assert.equal(s?.kind, "StatefulSet", "statefulset.yaml must hold a StatefulSet");
    assert.equal(s.metadata?.name, "postgres", "the StatefulSet must be named postgres");
    assert.equal(s.spec?.serviceName, "postgres", "serviceName must be postgres, the headless Service in service.yaml");
    const pod = s.spec?.template?.spec ?? {};
    const problems = [];
    const podData = (pod.volumes ?? []).find((v) => v.name === "data");
    if (podData) problems.push(podData.emptyDir !== undefined ? "data is an emptyDir, which is deleted with the Pod" : "the Pod template has its own volume named data; remove it so the claim template is used");
    const tpl = (s.spec?.volumeClaimTemplates ?? []).find((t) => t.metadata?.name === "data");
    if (!tpl) problems.push("no volumeClaimTemplates: the StatefulSet gives postgres-0 no claim of its own");
    else {
      if (!RWO(tpl.spec?.accessModes)) problems.push("the claim template data needs accessModes ReadWriteOnce (or ReadWriteOncePod)");
      if (!tpl.spec?.resources?.requests?.storage) problems.push("the claim template data needs resources.requests.storage, for example 1Gi");
    }
    const c = (pod.containers ?? []).find((x) => x.name === "postgres") ?? (pod.containers ?? [])[0];
    const mount = (c?.volumeMounts ?? []).find((m) => m.name === "data");
    if (!mount || mount.mountPath !== "/var/lib/postgresql") problems.push("the postgres container must mount data at /var/lib/postgresql");
    for (const k of ["requests", "limits"]) {
      if (!c?.resources?.[k]?.cpu || !c?.resources?.[k]?.memory) problems.push(`the postgres container must set ${k} for cpu and memory`);
    }
    assert.deepEqual(problems, [], problems.join("\n"));
  });

  test("service.yaml: still headless", () => {
    const svc = readYaml(file("service.yaml"));
    assert.equal(svc?.spec?.clusterIP, "None", "service.yaml must keep clusterIP: None, so postgres-0.postgres resolves to the Pod");
  });

  test("migration-sql.yaml: safe to run twice", () => {
    const cm = readYaml(file("migration-sql.yaml"));
    assert.equal(cm?.metadata?.name, "migration-sql", "the ConfigMap must be named migration-sql (the Job mounts it)");
    const sql = cm.data?.["001-create-products.sql"];
    assert.ok(typeof sql === "string" && sql.trim(), "the ConfigMap needs the key 001-create-products.sql");
    const problems = [];
    if (!/create\s+table\s+if\s+not\s+exists\s+products\b/i.test(sql)) problems.push("CREATE TABLE without IF NOT EXISTS fails on the second run");
    const insert = sql.match(/insert\s+into[\s\S]*?(;|$)/i)?.[0] ?? "";
    if (!/on\s+conflict/i.test(insert)) problems.push("INSERT without ON CONFLICT adds duplicates or fails on the second run");
    assert.deepEqual(problems, [], problems.join("\n"));
  });

  test("migrate-job.yaml: unchanged", () => {
    const j = readYaml(file("migrate-job.yaml"));
    assert.equal(j?.kind, "Job", "migrate-job.yaml must hold the Job migrate");
    assert.equal(j.spec?.backoffLimit, 2, "keep backoffLimit: 2 in migrate-job.yaml; fix the SQL, not the Job");
    assert.equal(j.spec?.activeDeadlineSeconds, 120, "keep activeDeadlineSeconds: 120 in migrate-job.yaml");
    assert.equal(j.spec?.template?.spec?.restartPolicy, "Never", "keep restartPolicy: Never in migrate-job.yaml");
  });
});

describe("facts", () => {
  const facts = readFacts();
  const need = (name) => {
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };

  test("the control's second run failed", () => {
    assert.equal(need("c7.p2.control_run2_status"), "Failed", "c7.p2.control_run2_status should be Failed: the starter SQL cannot run twice");
  });

  test("your migration runs twice and adds nothing the second time", () => {
    assert.equal(need("c7.p2.yours_run2_status"), "Complete", "c7.p2.yours_run2_status is not Complete: read kubectl logs job/migrate after a second run");
    const r1 = need("c7.p2.yours_rows_after_run1");
    assert.ok(r1 >= 1, "c7.p2.yours_rows_after_run1 is 0: the migration added no products");
    assert.equal(need("c7.p2.yours_rows_after_run2"), r1, "the second run changed the number of products");
  });

  test("the rows stay with postgres-0", () => {
    const r2 = need("c7.p2.yours_rows_after_run2");
    assert.equal(need("c7.p2.rows_after_pod_delete"), r2, "c7.p2.rows_after_pod_delete differs from the count before the delete");
    assert.equal(need("c7.p2.same_name_after_delete"), true, "c7.p2.same_name_after_delete is not true: the new Pod should be postgres-0 again");
    assert.equal(need("c7.p2.claim_kept_at_zero"), true, "c7.p2.claim_kept_at_zero is not true: data-postgres-0 should stay Bound at zero replicas");
    assert.equal(need("c7.p2.rows_after_scale_back"), r2, "c7.p2.rows_after_scale_back differs from the count before scaling to zero");
  });

  test("you found the node and the size", () => {
    assert.equal(typeof need("c7.p2.volume_node"), "string", "c7.p2.volume_node should name the node that holds the volume");
    assert.equal(typeof need("c7.p2.volume_dir_mb"), "number", "c7.p2.volume_dir_mb should be the size of the folder in MB");
  });
});
