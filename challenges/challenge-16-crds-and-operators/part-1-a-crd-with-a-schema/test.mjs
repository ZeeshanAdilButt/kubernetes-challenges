// test.mjs: challenge 16 part 1. Run: node --test challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c16" : false;

const P1 = "challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema";
const RUN = `run node ${P1}/run.mjs first`;

// crd.yaml as plain text, as the spec asks (no YAML parser): the three lines the fix adds.
function crdText() {
  const p = file("crd.yaml");
  assert.ok(fs.existsSync(p), `crd.yaml is missing in ${P1}: it is the file you fix in this part`);
  return fs.readFileSync(p, "utf8").split(/\r?\n/).map((l) => l.replace(/\s+#.*$/, "")).join("\n");
}

function fact(name) {
  const facts = readFacts();
  const key = `c16.p1.${name}`;
  assert.ok(key in facts, `${key} is missing: ${RUN}`);
  return facts[key];
}

test("files: crd.yaml requires spec.database", () => {
  const text = crdText();
  const inline = /required:\s*\[\s*["']?database["']?\s*[,\]]/.test(text);
  const block = /required:\s*\n\s*-\s*["']?database["']?\s*$/m.test(text);
  assert.ok(inline || block, "no-database was allowed: add required: [database] under spec in the schema, next to its properties");
});

test("files: crd.yaml caps retries at 5", () => {
  assert.match(crdText(), /^\s*maximum:\s*5\s*$/m, "too-many was allowed: add maximum: 5 to retries, next to minimum: 0 and default: 2");
});

test("files: crd.yaml has the status subresource", () => {
  assert.match(crdText(), /^\s*status:\s*\{\s*\}\s*$/m, "no status subresource: add subresources: with status: {} to the version, so status is written through /status and a status write does not raise the generation");
});

test("facts: the live CRD has the three fixes", { skip: needsRun }, () => {
  assert.equal(fact("crd_requires_database"), true, "no-database was allowed: add required: [database] under spec in the schema, then kubectl apply -f crd.yaml and run run.mjs again");
  assert.equal(fact("crd_retries_maximum"), 5, "too-many was allowed: add maximum: 5 to retries, then apply crd.yaml and run run.mjs again");
  assert.equal(fact("crd_status_subresource"), true, "no status subresource on the live CRD: add subresources: with status: {} to the version, apply crd.yaml and run run.mjs again");
});

test("facts: only nightly is allowed, the four others are refused", { skip: needsRun }, () => {
  const allowed = fact("allowed");
  const refused = fact("refused");
  assert.ok(Array.isArray(allowed) && Array.isArray(refused), `c16.p1.allowed and c16.p1.refused must be lists: ${RUN}`);
  if (allowed.includes("no-database")) assert.fail("no-database was allowed: add required: [database] under spec in the schema");
  if (allowed.includes("too-many")) assert.fail("too-many was allowed: add maximum: 5 to retries");
  if (allowed.includes("bad-name")) assert.fail("bad-name was allowed: keep pattern: \"^[a-z][a-z0-9-]{0,30}$\" on database");
  if (allowed.includes("typo")) assert.fail("typo was allowed: keep kubectl's strict default (no --validate=false) and no schedule field in the schema");
  assert.deepEqual(allowed, ["nightly"], "only nightly should get in: is the pattern on database and the default on retries as in chapter 16.2?");
  assert.deepEqual(refused, ["bad-name", "no-database", "too-many", "typo"], "bad-name, no-database, too-many and typo should be refused");
});

test("facts: with --validate=false the unknown field is pruned", { skip: needsRun }, () => {
  assert.equal(fact("pruned_without_validation"), true, "the --validate=false dry run of typo.yaml should keep spec.database and drop spec.schedule: is the schema of chapter 16.2 in place (no x-kubernetes-preserve-unknown-fields)?");
});

test("facts: the default fills in retries 2 at generation 1", { skip: needsRun }, () => {
  assert.equal(fact("default_retries"), 2, "nightly sets no retries, so the schema default 2 should be stored: keep default: 2 on retries");
});

test("facts: status goes through /status and leaves the generation alone", { skip: needsRun }, () => {
  assert.equal(fact("status_write_ok"), true, "kubectl patch --subresource=status failed: the server has no /status path. Add subresources: with status: {} to the version");
  assert.equal(fact("generation_after_status"), 1, "a status write must not raise the generation: add subresources: with status: {} to the version");
  assert.equal(fact("status_ignored_on_main"), true, "an apply with a status block changed status.phase: with the status subresource, the main endpoint ignores status");
  assert.equal(fact("generation_after_spec"), 2, "a spec change should raise the generation to 2");
});

test("facts: the database cannot change", { skip: needsRun }, () => {
  assert.equal(fact("database_change_refused"), true, "nightly-orders.yaml was not refused with database cannot change: keep the rule self == oldSelf on database");
});
