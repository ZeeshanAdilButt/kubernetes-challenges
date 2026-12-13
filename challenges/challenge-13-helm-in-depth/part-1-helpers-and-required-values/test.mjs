// Challenge 13 part 1: the part's grade.
//
//   node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs
//
// It runs the seven template tests, helm lint --strict, a few checks of the chart files that
// need no Helm, your guess, and the facts run.mjs recorded. Helm is needed; a cluster is not.

import "./template.test.mjs";
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { CHART, helmLocal, needHelm, prediction, read } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs";

describe("the chart files (no Helm needed)", () => {
  test("_helpers.tpl has a selector helper that the labels helper includes", () => {
    const t = read("charts/daftar-api/templates/_helpers.tpl");
    assert.match(t, /define\s+"daftar-api\.selectorLabels"/, "the Service selects app: daftar-api, which no Pod has; use the selector helper in both places (define daftar-api.selectorLabels in _helpers.tpl)");
    const labels = t.slice(t.indexOf('define "daftar-api.labels"'));
    assert.match(labels.slice(0, labels.indexOf("{{- end }}")), /include\s+"daftar-api\.selectorLabels"/, "daftar-api.labels should include daftar-api.selectorLabels instead of listing name and instance itself");
  });

  test("_helpers.tpl requires db.host when postgres is off", () => {
    const t = read("charts/daftar-api/templates/_helpers.tpl");
    assert.ok(!/default\s+"localhost"/.test(t), "the render passed and DB_URL points at localhost; use required, not default");
    assert.match(t, /required\s+"db\.host is required when postgres\.enabled is false"\s+\.Values\.db\.host/, "daftar-api.dbHost should use required with the message db.host is required when postgres.enabled is false");
  });

  test("deployment.yaml and service.yaml use the helpers", () => {
    const d = read("charts/daftar-api/templates/deployment.yaml");
    assert.ok(!/^\s+\{\{ include "daftar-api\.labels" \. \| indent/m.test(d), "deployment.yaml has an include with indent after spaces: a YAML parse error; use {{- include ... | nindent 4 }}");
    assert.match(d, /matchLabels:\s*\n\s*\{\{- include "daftar-api\.selectorLabels" \. \| nindent 6 \}\}/, "matchLabels should come from {{- include \"daftar-api.selectorLabels\" . | nindent 6 }}");
    assert.match(d, /value: \{\{ \.Values\.env\.WARMUP_MS \| quote \}\}/, "WARMUP_MS renders as a number; pipe it to quote");
    const s = read("charts/daftar-api/templates/service.yaml");
    assert.match(s, /selector:\s*\n\s*\{\{- include "daftar-api\.selectorLabels" \. \| nindent 4 \}\}/, "the Service selects app: daftar-api, which no Pod has; use the selector helper in both places");
  });

  test("prediction.json holds your guess", () => {
    const v = prediction(here, "lint_catches_missing_db_host");
    assert.equal(typeof v, "boolean", "write your guess in prediction.json and commit it before you run helm lint");
  });
});

test("helm lint --strict passes", () => {
  needHelm();
  const r = helmLocal(["lint", CHART, "--strict"]);
  const err = `${r.stdout}\n${r.stderr}`.split("\n").find((l) => l.includes("[ERROR]")) ?? r.stderr.trim().split("\n")[0];
  assert.equal(r.code, 0, `helm lint --strict fails: ${err}`);
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN}`);
    return facts[key];
  };

  test("the release installed and the Service has both Pods", () => {
    assert.equal(need("c13.p1.install_ok"), true, "the install with --wait did not succeed");
    assert.equal(need("c13.p1.service_ready_endpoints"), 2, "the Service does not have 2 ready endpoints");
  });

  test("lint passed and template stopped without db.host", () => {
    assert.equal(need("c13.p1.lint_without_db_host_exit_code"), 0, "helm lint with postgres off failed; lint should pass, because it does not stop on required");
    assert.notEqual(need("c13.p1.template_without_db_host_exit_code"), 0, "helm template with postgres off and no db.host passed; use required");
    assert.equal(need("c13.p1.required_message_seen"), true, "the required message was not in the template error");
  });

  test("helm test passed", () => {
    assert.equal(need("c13.p1.helm_test_phase"), "Succeeded");
  });
});
