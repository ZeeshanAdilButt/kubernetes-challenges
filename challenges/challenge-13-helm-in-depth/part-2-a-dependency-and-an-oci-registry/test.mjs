// Challenge 13 part 2: the dependency, the lock, the renders and the facts of run.mjs.
//
//   node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs
//
// Chart.yaml and Chart.lock are read without Helm. The renders need Helm, and the built
// archive needs helm dependency build. The facts come from run.mjs; no cluster is needed here.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { readFacts } from "../../../toolkit/facts.js";
import { parse } from "../../../toolkit/yaml.js";
import { CHART, VALUES, docs, find, read, render } from "../lib.mjs";

const RUN = "node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs";
const BUILD = "run helm dependency build challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http";

function postgresDep() {
  const chart = parse(read("charts/daftar-api/Chart.yaml")) ?? {};
  const dep = (chart.dependencies ?? []).find((d) => d.name === "postgres");
  assert.ok(dep, "charts/daftar-api/Chart.yaml has no dependency named postgres: paste dependency-draft.yaml at its end");
  return dep;
}

describe("Chart.yaml and Chart.lock (no Helm needed)", () => {
  test("the dependency points at the registry, not at the chart", () => {
    const dep = postgresDep();
    assert.notEqual(dep.repository, "oci://localhost:5001/charts/postgres", "the repository must not hold the chart name: Helm adds postgres itself");
    assert.equal(dep.repository, "oci://localhost:5001/charts", "the repository should be oci://localhost:5001/charts");
  });

  test("the version is a range that accepts 0.1.0", () => {
    const dep = postgresDep();
    assert.ok(["~0.1.0", "^0.1.0", "0.1.x"].includes(String(dep.version)), `version ${dep.version} is not one of ~0.1.0, ^0.1.0 or 0.1.x`);
  });

  test("postgres.enabled turns the dependency off", () => {
    assert.equal(postgresDep().condition, "postgres.enabled", "without a condition, postgres.enabled: false changes nothing");
  });

  test("Chart.lock records postgres 0.1.x from the registry", () => {
    const text = read("charts/daftar-api/Chart.lock");
    assert.ok(text, `charts/daftar-api/Chart.lock is missing: run helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http`);
    const lock = parse(text);
    const dep = (lock.dependencies ?? []).find((d) => d.name === "postgres");
    assert.ok(dep, "Chart.lock has no postgres entry");
    assert.match(String(dep.version), /^0\.1\.\d+$/, "Chart.lock should lock postgres at a 0.1.x version");
    assert.equal(dep.repository, "oci://localhost:5001/charts", "Chart.lock should record oci://localhost:5001/charts");
  });
});

describe("the built chart (needs helm dependency build and Helm)", () => {
  test("the dependency archive is in charts/", () => {
    const dir = path.join(CHART, "charts");
    const found = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^postgres-0\.1\.\d+\.tgz$/.test(f)) : [];
    assert.ok(found.length > 0, BUILD);
  });

  test("dev renders Postgres and points the api at it", () => {
    const list = docs(render(["-f", path.join(VALUES, "dev.yaml")]));
    assert.ok(find(list, "StatefulSet", "daftar-api-postgres"), "dev renders no StatefulSet daftar-api-postgres");
    const env = find(list, "Deployment", "daftar-api").spec.template.spec.containers[0].env;
    assert.match(env.find((e) => e.name === "DB_URL")?.value ?? "", /@daftar-api-postgres:5432/, "DB_URL does not point at daftar-api-postgres:5432");
  });

  test("prod renders no Postgres", () => {
    const list = docs(render(["-f", path.join(VALUES, "prod.yaml")]));
    assert.equal(find(list, "StatefulSet"), null, "without a condition, postgres.enabled: false changes nothing");
  });
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN}`);
    return facts[key];
  };

  test("the charts went through the registry", () => {
    assert.equal(need("c13.p2.postgres_pushed"), true);
    assert.match(String(need("c13.p2.chart_digest")), /^sha256:[0-9a-f]{64}$/, "c13.p2.chart_digest is not a sha256 digest");
  });

  test("installs by version and by digest, and an unknown digest is refused", () => {
    assert.equal(need("c13.p2.install_by_version_ok"), true);
    assert.equal(need("c13.p2.install_by_digest_ok"), true);
    assert.equal(need("c13.p2.unknown_digest_refused"), true, "an install by a digest that does not exist was accepted");
  });

  test("the lock won, Postgres runs, prod has none", () => {
    assert.equal(need("c13.p2.build_keeps_locked_version"), true, "helm dependency build used another version than Chart.lock");
    assert.equal(need("c13.p2.postgres_ready_replicas"), 1, "daftar-api-postgres has no ready replica");
    assert.equal(need("c13.p2.prod_renders_postgres"), false, "prod still renders Postgres");
  });
});
