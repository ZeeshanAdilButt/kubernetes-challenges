// Challenge 13 part 3: the hook, the items test, ct and the facts of run.mjs.
//
//   node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs
//
// The chart's copies of the three templates are read as text first (no Helm needed), then
// rendered with the dev values (Helm needed). The facts come from run.mjs.

import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { VALUES, containers, docs, find, prediction, read, render } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs";
const COPY = "cp -R challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/templates/. challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/";
const T = "charts/daftar-api/templates";
const K1 = "pre-install runs before the release creates Postgres; use post-install for the install";
const K2 = "the SQL ConfigMap must come first: give it a lower weight than the Job";
const T1 = "write the items test: copy test-ready.yaml and call /items";

const ann = (text, key) => (text.match(new RegExp(`"${key.replace(/\./g, "\\.")}":\\s*"?([^"\\n]*)"?`)) ?? [])[1]?.trim();

function templates() {
  const sql = read(`${T}/migrate-sql.yaml`);
  const job = read(`${T}/migrate-job.yaml`);
  const items = read(`${T}/tests/test-items.yaml`);
  assert.ok(sql && job && items, `the chart lacks migrate-sql.yaml, migrate-job.yaml or tests/test-items.yaml: ${COPY}`);
  return { sql, job, items };
}

describe("the chart's templates, as written (no Helm needed)", () => {
  test("both hooks run after install and before upgrade", () => {
    const { sql, job } = templates();
    for (const [name, text] of [["migrate-sql.yaml", sql], ["migrate-job.yaml", job]]) {
      const hook = String(ann(text, "helm.sh/hook") ?? "").split(",").map((s) => s.trim());
      assert.ok(!hook.includes("pre-install"), `${name}: ${K1}`);
      assert.ok(hook.includes("post-install") && hook.includes("pre-upgrade"), `${name}: the hook should be post-install,pre-upgrade`);
    }
  });

  test("the SQL comes before the Job", () => {
    const { sql, job } = templates();
    assert.ok(Number(ann(sql, "helm.sh/hook-weight")) < Number(ann(job, "helm.sh/hook-weight")), K2);
  });

  test("the Job is removed when it succeeds and replaced on the next run", () => {
    const policy = String(ann(templates().job, "helm.sh/hook-delete-policy") ?? "").split(",").map((s) => s.trim());
    assert.ok(policy.includes("hook-succeeded") && policy.includes("before-hook-creation"), "the Job's hook-delete-policy should hold before-hook-creation and hook-succeeded");
  });

  test("the items test exists and calls /items", () => {
    const { items } = templates();
    assert.match(items, /"helm\.sh\/hook":\s*test/, T1);
    assert.match(items, /\/items/, T1);
    assert.match(items, /-test-items/, "name the items test {{ .Release.Name }}-test-items");
    assert.match(items, /requests:[\s\S]*limits:/, "the items test container needs requests and limits");
  });

  test("the SQL makes the products table and is safe to run twice", () => {
    const { sql } = templates();
    assert.match(sql, /CREATE TABLE IF NOT EXISTS products/, "migrate.sql should create the table products with IF NOT EXISTS");
    assert.match(sql, /ON CONFLICT \(sku\) DO NOTHING/, "migrate.sql should end its INSERT with ON CONFLICT (sku) DO NOTHING");
  });

  test("prediction.json holds your guess", () => {
    assert.equal(typeof prediction(here, "pre_install_migration_finds_db"), "boolean", "write your guess in prediction.json and commit it first");
  });
});

describe("the chart, rendered with the dev values (Helm needed)", () => {
  const list = () => docs(render(["-f", path.join(VALUES, "dev.yaml")]));

  test("the rendered hooks", () => {
    const l = list();
    const sql = find(l, "ConfigMap", "daftar-api-migrate-sql");
    const job = find(l, "Job", "daftar-api-migrate");
    assert.ok(sql && job, `the render has no ConfigMap daftar-api-migrate-sql or Job daftar-api-migrate: ${COPY}`);
    for (const o of [sql, job]) {
      const hook = String(o.metadata.annotations?.["helm.sh/hook"] ?? "").split(",");
      assert.ok(!hook.includes("pre-install"), K1);
      assert.ok(hook.includes("post-install") && hook.includes("pre-upgrade"), `${o.kind} ${o.metadata.name}: the hook should be post-install,pre-upgrade`);
    }
    assert.ok(Number(sql.metadata.annotations["helm.sh/hook-weight"]) < Number(job.metadata.annotations["helm.sh/hook-weight"]), K2);
    const policy = String(job.metadata.annotations["helm.sh/hook-delete-policy"] ?? "").split(",");
    assert.ok(policy.includes("hook-succeeded") && policy.includes("before-hook-creation"), "the Job's hook-delete-policy should hold before-hook-creation and hook-succeeded");
  });

  test("a rendered test Pod calls /items", () => {
    const pods = list().filter((d) => d.kind === "Pod" && d.metadata.annotations?.["helm.sh/hook"] === "test");
    assert.ok(pods.some((p) => JSON.stringify(p.spec).includes("/items")), T1);
  });

  test("every container has requests and limits", () => {
    for (const { doc, c } of containers(list())) {
      const r = c.resources ?? {};
      assert.ok(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory, `${doc.kind} ${doc.metadata.name}: container ${c.name} has no requests or limits`);
    }
  });
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN}`);
    return facts[key];
  };

  test("the upgrade ran the hooks", () => {
    assert.equal(need("c13.p3.upgrade_ok"), true);
    const hooks = need("c13.p3.hooks");
    assert.ok(Array.isArray(hooks) && hooks.length > 0, "c13.p3.hooks is empty");
    for (const h of hooks.filter((x) => !String(x.events).includes("test"))) assert.equal(h.phase, "Succeeded", `hook ${h.name} last ran ${h.phase || "never"}`);
    assert.equal(need("c13.p3.migrate_job_left"), false, "the migrate Job is still there: hook-succeeded should remove it");
    assert.equal(need("c13.p3.sql_configmap_left"), true, "the SQL ConfigMap is gone: only the Job has hook-succeeded");
  });

  test("both chart tests passed and the items test counted rows", () => {
    const phases = need("c13.p3.helm_test_phases");
    assert.ok(phases && Object.keys(phases).length >= 2, "c13.p3.helm_test_phases should hold both tests");
    for (const [n, p] of Object.entries(phases)) assert.equal(p, "Succeeded", `chart test ${n}: ${p}`);
    assert.ok(need("c13.p3.items_count") >= 1, "the items test counted no rows: the migration did not fill products");
  });

  test("ct lint and ct install passed", () => {
    assert.equal(need("c13.p3.ct_lint_ok"), true);
    assert.equal(need("c13.p3.ct_install_ok"), true);
  });
});
