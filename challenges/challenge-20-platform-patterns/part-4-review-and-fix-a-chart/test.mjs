// test.mjs: challenge 20 part 4. Run: node --test challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse, parseAll, readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { hasTool, parseUnittest, runTool, sections, validateSchema, withSet } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c20" : false;

const RUN = "node challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart/run.mjs";
// The chart is one folder: with KC_PART_DIR, reference/chart/stock-api replaces it whole.
const chartDir = fs.existsSync(path.join(partDir, "chart", "stock-api")) ? path.join(partDir, "chart", "stock-api") : path.join(here, "chart", "stock-api");
const chartFile = (name) => path.join(chartDir, name);
const chartYaml = () => readYaml(chartFile("Chart.yaml"));
const values = () => readYaml(chartFile("values.yaml"));
const templates = () => fs.readdirSync(chartFile("templates")).filter((f) => /\.ya?ml$/.test(f));

// helm runs no cluster here (lint, template, unittest), so these run in files-only mode too, when helm is installed.
const helmMissing = hasTool("helm", ["version", "--short"]) ? false : "helm is not on the PATH: install Helm v4.3.2 to run the chart checks (they need no cluster)";
const unittestMissing = helmMissing || (/unittest/.test(runTool("helm", ["plugin", "list"]).stdout) ? false : "the helm-unittest plugin is not installed: helm plugin install https://github.com/helm-unittest/helm-unittest.git --version v1.2.1 --verify=false");
const helm = (args) => runTool("helm", args, { timeoutMs: 120000 });

test("files: Chart.yaml appVersion is the string 1.0.0", () => {
  const v = chartYaml()?.appVersion;
  assert.equal(typeof v, "string", `Chart.yaml: appVersion should be of type string but it's of type ${typeof v === "number" ? "float64" : typeof v}: quote it as "1.0.0" (this is the error helm lint --strict stops on)`);
  assert.equal(v, "1.0.0", `Chart.yaml: appVersion is ${JSON.stringify(v)}, want "1.0.0", the image version`);
});

test("files: Chart.yaml version 0.2.0 with an artifacthub.io/changes list", () => {
  const c = chartYaml();
  assert.equal(c?.version, "0.2.0", `Chart.yaml: version is ${JSON.stringify(c?.version)}: the templates changed, so raise it to 0.2.0`);
  const raw = c?.annotations?.["artifacthub.io/changes"];
  assert.equal(typeof raw, "string", "Chart.yaml: add the annotation artifacthub.io/changes (a YAML list in a | block)");
  let list;
  assert.doesNotThrow(() => { list = parse(raw); }, "Chart.yaml: artifacthub.io/changes does not parse as YAML");
  assert.ok(Array.isArray(list) && list.length > 0, "Chart.yaml: artifacthub.io/changes must parse as a list of { kind, description }");
  const kinds = list.map((e) => e?.kind);
  assert.ok(kinds.includes("added"), "artifacthub.io/changes: at least one entry of kind added (the schema)");
  assert.ok(kinds.includes("fixed"), "artifacthub.io/changes: at least one entry of kind fixed (the Namespace, the labels)");
  assert.ok(list.every((e) => typeof e?.description === "string" && e.description.trim()), "artifacthub.io/changes: every entry needs a description");
});

test("files: CHANGELOG.md has a ## 0.2.0 section", () => {
  const text = fs.readFileSync(chartFile("CHANGELOG.md"), "utf8");
  const s = sections(text);
  assert.ok(s.has("0.2.0"), "CHANGELOG.md: add a ## 0.2.0 section with one line per fix");
  assert.ok(s.get("0.2.0").length > 0, "CHANGELOG.md: the ## 0.2.0 section is empty");
});

test("files: no template writes namespace: in its metadata", () => {
  const found = [];
  for (const t of templates()) {
    fs.readFileSync(chartFile(`templates/${t}`), "utf8").split(/\r?\n/).forEach((l, i) => {
      if (/^\s*namespace:/.test(l)) found.push(`templates/${t}:${i + 1}`);
    });
  }
  assert.deepEqual(found, [], `${found.join(", ")}: a hard-coded namespace puts the objects there whatever -n says, and helm lint has no rule for it. Delete these lines`);
});

test("files: the helpers give the recommended labels, and the selector uses only name and instance", () => {
  const helpers = fs.readFileSync(chartFile("templates/_helpers.tpl"), "utf8");
  assert.match(helpers, /define\s+"stock-api\.selectorLabels"/, "templates/_helpers.tpl: define stock-api.selectorLabels (app.kubernetes.io/name and app.kubernetes.io/instance)");
  assert.match(helpers, /define\s+"stock-api\.labels"/, "templates/_helpers.tpl: define stock-api.labels (the selector labels plus version, managed-by and helm.sh/chart)");
  for (const l of ["app.kubernetes.io/version", "app.kubernetes.io/managed-by", "helm.sh/chart"]) assert.ok(helpers.includes(l), `templates/_helpers.tpl: stock-api.labels needs ${l}`);
  const dep = fs.readFileSync(chartFile("templates/deployment.yaml"), "utf8");
  const selector = dep.slice(dep.indexOf("matchLabels:"), dep.indexOf("template:"));
  assert.match(selector, /include\s+"stock-api\.selectorLabels"/, "templates/deployment.yaml: matchLabels must include stock-api.selectorLabels");
  assert.doesNotMatch(selector, /version/, "templates/deployment.yaml: remove version from the selector; a selector cannot change after creation");
  const svc = fs.readFileSync(chartFile("templates/service.yaml"), "utf8");
  assert.match(svc.slice(svc.indexOf("selector:")), /include\s+"stock-api\.selectorLabels"/, "templates/service.yaml: the Service selector must include stock-api.selectorLabels");
});

test("files: values.yaml pins the tag, sets requests and limits, and documents each value", () => {
  const v = values();
  assert.equal(v?.image?.tag, "1.0.0", `values.yaml: image.tag is ${JSON.stringify(v?.image?.tag)}: pin "1.0.0", never latest`);
  assert.deepEqual(v?.resources, { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "128Mi" } },
    "values.yaml: resources must set requests cpu 50m, memory 64Mi and limits cpu 200m, memory 128Mi (part 3's policy refuses resources: {})");
  const lines = fs.readFileSync(chartFile("values.yaml"), "utf8").split(/\r?\n/);
  const missing = [];
  lines.forEach((l, i) => {
    const m = l.match(/^([A-Za-z][A-Za-z0-9]*):/);
    if (!m) return;
    const above = (lines[i - 1] ?? "").trim();
    if (!new RegExp(`^#\\s*${m[1]}\\b`).test(above)) missing.push(m[1]);
  });
  assert.deepEqual(missing, [], `values.yaml: write a comment that starts with the value's name above ${missing.join(", ")}`);
});

test("files: values.schema.json refuses replicaCount 0 and image.tag latest, and accepts the defaults", () => {
  const f = chartFile("values.schema.json");
  assert.ok(fs.existsSync(f), "values.schema.json is missing: add the chapter 20.6 schema to the chart folder");
  const schema = JSON.parse(fs.readFileSync(f, "utf8"));
  assert.equal(schema.properties?.replicaCount?.type, "integer", "values.schema.json: replicaCount is an integer");
  assert.equal(schema.properties?.replicaCount?.minimum, 1, "values.schema.json: replicaCount minimum 1");
  assert.deepEqual(schema.properties?.image?.properties?.tag?.not, { const: "latest" }, "values.schema.json: image.tag must not be latest");
  assert.deepEqual(validateSchema(schema, values()), [], "values.schema.json refuses the defaults in values.yaml");
  assert.notDeepEqual(validateSchema(schema, withSet(values(), "replicaCount", 0)), [], "values.schema.json accepts replicaCount 0");
  assert.notDeepEqual(validateSchema(schema, withSet(values(), "image.tag", "latest")), [], "values.schema.json accepts image.tag latest");
  assert.notDeepEqual(validateSchema(schema, withSet(values(), "resources", {})), [], "values.schema.json accepts resources without requests and limits");
});

test("files: the unit tests are there, with two failedTemplate tests in tests/values_test.yaml", () => {
  assert.ok(fs.existsSync(chartFile("tests/labels_test.yaml")), "tests/labels_test.yaml is gone: it is the given test, keep it");
  const f = chartFile("tests/values_test.yaml");
  assert.ok(fs.existsSync(f), "tests/values_test.yaml is missing: write two failedTemplate tests, replicaCount: 0 and image.tag: latest");
  const suite = readYaml(f);
  const failing = (suite?.tests ?? []).filter((t) => (t?.asserts ?? []).some((a) => a && Object.hasOwn(a, "failedTemplate")));
  assert.equal(failing.length, 2, `tests/values_test.yaml: want two tests with a failedTemplate assertion, found ${failing.length}`);
  const sets = failing.map((t) => t.set ?? {});
  assert.ok(sets.some((s) => s.replicaCount === 0), "tests/values_test.yaml: one test sets replicaCount: 0");
  assert.ok(sets.some((s) => s["image.tag"] === "latest" || s.image?.tag === "latest"), "tests/values_test.yaml: one test sets image.tag: latest");
  const ignore = fs.readFileSync(chartFile(".helmignore"), "utf8");
  assert.match(ignore, /^tests\/$/m, ".helmignore: keep tests/ out of the package");
});

test("files: review.md has text under all six headings", () => {
  const f = file("review.md");
  assert.ok(fs.existsSync(f), "review.md is missing");
  const s = sections(fs.readFileSync(f, "utf8"));
  for (const h of ["Lint", "Namespaces", "Labels and selector", "Defaults", "Values schema", "Version and changelog"]) {
    assert.ok(s.has(h), `review.md: keep the heading ## ${h}`);
    assert.ok(s.get(h).length > 0, `review.md: write what you found under ## ${h}`);
  }
});

test("helm: helm lint --strict passes", { skip: helmMissing }, () => {
  const r = helm(["lint", chartDir, "--strict"]);
  assert.equal(r.code, 0, `helm lint --strict failed:\n${(r.stdout + r.stderr).trim()}`);
});

test("helm: a render into another Namespace puts no namespace on any object and sets the recommended labels", { skip: helmMissing }, () => {
  const r = helm(["template", "stock", chartDir, "-n", "kc-c20-render"]);
  assert.equal(r.code, 0, `helm template failed:\n${r.stderr.trim()}`);
  const docs = parseAll(r.stdout).filter(Boolean);
  assert.ok(docs.length >= 2, "helm template rendered fewer than two objects");
  for (const d of docs) {
    assert.equal(d.metadata?.namespace, undefined, `${d.kind} ${d.metadata?.name}: metadata.namespace is ${d.metadata?.namespace}; leave it to Helm`);
    for (const l of ["app.kubernetes.io/name", "app.kubernetes.io/instance", "app.kubernetes.io/version", "app.kubernetes.io/managed-by", "helm.sh/chart"]) {
      assert.ok(d.metadata?.labels?.[l], `${d.kind} ${d.metadata?.name}: the label ${l} is missing`);
    }
  }
});

test("helm: the schema refuses replicaCount=0 and image.tag=latest in a render", { skip: helmMissing }, () => {
  for (const set of ["replicaCount=0", "image.tag=latest"]) {
    const r = helm(["template", "stock", chartDir, "--set", set]);
    assert.notEqual(r.code, 0, `helm template --set ${set} rendered: values.schema.json must refuse it`);
    assert.match(r.stderr, /schema/, `helm template --set ${set} failed, but not on the schema: ${r.stderr.trim()}`);
  }
});

test("helm: helm unittest passes with at least 5 tests", { skip: unittestMissing }, () => {
  const r = helm(["unittest", chartDir]);
  const sum = parseUnittest(r.stdout + r.stderr);
  assert.equal(r.code, 0, `helm unittest failed (${sum.tests.failed ?? "?"} failed):\n${(r.stdout + r.stderr).trim()}`);
  assert.ok((sum.tests.passed ?? 0) >= 5, `helm unittest passed ${sum.tests.passed} tests, want at least 5 (the three given and your two)`);
});

const FACTS = {
  lint_ok: true,
  ct_lint_ok: true,
  chart_version: "0.2.0",
  app_version: "1.0.0",
  changelog_has_version: true,
  objects_in_release_namespace: true,
  recommended_labels: true,
  zero_replicas_refused: true,
  latest_tag_refused: true,
  install_ok: true,
  ready_replicas: 2,
};

test("facts: the fourteen c20.p4 facts exist with the expected values", { skip: needsRun }, () => {
  const facts = readFacts();
  for (const f of [...Object.keys(FACTS), "unittest_tests_passed", "chart_digest", "install_s"]) {
    assert.ok(Object.hasOwn(facts, `c20.p4.${f}`), `c20.p4.${f} is missing: run ${RUN}`);
  }
  for (const [f, want] of Object.entries(FACTS)) {
    assert.equal(facts[`c20.p4.${f}`], want, `c20.p4.${f} is ${JSON.stringify(facts[`c20.p4.${f}`])}, want ${JSON.stringify(want)}`);
  }
  assert.ok(facts["c20.p4.unittest_tests_passed"] >= 5, `c20.p4.unittest_tests_passed is ${facts["c20.p4.unittest_tests_passed"]}, want at least 5`);
  assert.match(String(facts["c20.p4.chart_digest"]), /^sha256:[0-9a-f]{64}$/, "c20.p4.chart_digest should be the sha256:... digest helm push printed");
  assert.ok(typeof facts["c20.p4.install_s"] === "number" && facts["c20.p4.install_s"] > 0, "c20.p4.install_s should be a measured number of seconds");
});

