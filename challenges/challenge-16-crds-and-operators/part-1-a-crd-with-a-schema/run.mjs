// run.mjs: challenge 16 part 1, a CRD with a schema.
// Applies crd.yaml again and times Established, reads the live CRD back, dry-runs the five
// create samples, then stores nightly and tries the default, the status rules, the generation
// and the CEL rule. Writes the c16.p1 facts and results.md.
// Run: node challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/run.mjs
import { guard, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

guard(16);

const NS = "c16";
const CRD = "backups.kapra.example";
const P1 = "challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema";
const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference run uses reference/).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
const sample = (name) => path.join(here, "samples", `${name}.yaml`);

const k = (args, opts = {}) => kubectlRun(args, { allowFail: true, ...opts });
const firstLine = (s) => String(s || "").trim().split("\n")[0] || "";
function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}
const lines = [];
function say(line) {
  console.log(line);
  lines.push(line);
}
function backupJson() {
  const r = k(["get", "backup.kapra.example", "nightly", "-n", NS, "-o", "json"]);
  if (r.code !== 0) throw new Error(`could not read Backup nightly: ${firstLine(r.stderr)}`);
  return JSON.parse(r.stdout);
}

// 1. The CRD must be there already: the learner applies it by hand first.
if (k(["get", "crd", CRD, "-o", "name"]).code !== 0) stop(`apply crd.yaml first: kubectl apply -f ${P1}/crd.yaml`);

// 2. Apply it again and time Established (one apply and one read when it is already established).
const t0 = performance.now();
const applied = k(["apply", "-f", file("crd.yaml")]);
if (applied.code !== 0) stop(`kubectl apply -f crd.yaml failed: ${applied.stderr.trim()}`);
let establishedMs = null;
while (performance.now() - t0 < 60000) {
  const r = k(["get", "crd", CRD, "-o", "jsonpath={.status.conditions[?(@.type==\"Established\")].status}"]);
  if (r.code === 0 && r.stdout.trim() === "True") {
    establishedMs = Math.round(performance.now() - t0);
    break;
  }
  await sleep(100);
}
if (establishedMs === null) stop(`${CRD} was not Established within 60 s: kubectl describe crd ${CRD}`);

// 3. The live CRD as the API server holds it.
const crd = JSON.parse(k(["get", "crd", CRD, "-o", "json"]).stdout);
const version = (crd.spec.versions || []).find((v) => v.name === "v1") || crd.spec.versions[0];
const specSchema = ((((version.schema || {}).openAPIV3Schema || {}).properties || {}).spec) || {};
const retries = (specSchema.properties || {}).retries || {};
const facts = {
  "c16.p1.established_ms": establishedMs,
  "c16.p1.crd_requires_database": (specSchema.required || []).includes("database"),
  "c16.p1.crd_retries_maximum": typeof retries.maximum === "number" ? retries.maximum : null,
  "c16.p1.crd_status_subresource": Boolean(version.subresources && version.subresources.status),
  "c16.p1.crd_scope": crd.spec.scope,
};

try {
  // 4. Server dry runs of the five create samples: every check runs, nothing is stored.
  const allowed = [];
  const refused = [];
  const reasons = {};
  for (const name of ["nightly", "too-many", "no-database", "bad-name", "typo"]) {
    const r = k(["apply", "--dry-run=server", "-n", NS, "-f", sample(name)]);
    if (r.code === 0) {
      allowed.push(name);
      console.log(`dry run ${name}: ${firstLine(r.stdout)}`);
    } else {
      refused.push(name);
      reasons[name] = firstLine(r.stderr);
      console.log(`dry run ${name}: ${reasons[name]}`);
    }
  }
  allowed.sort();
  refused.sort();
  facts["c16.p1.allowed"] = allowed;
  facts["c16.p1.refused"] = refused;
  facts["c16.p1.refusal_reasons"] = reasons;

  // 5. The strict check off: the unknown field is pruned, not refused.
  const loose = k(["create", "--dry-run=server", "--validate=false", "-n", NS, "-f", sample("typo"), "-o", "json"]);
  let pruned = false;
  if (loose.code === 0) {
    const spec = JSON.parse(loose.stdout).spec || {};
    pruned = !("schedule" in spec) && "database" in spec;
  } else {
    console.log(`--validate=false dry run of typo failed: ${firstLine(loose.stderr)}`);
  }
  facts["c16.p1.pruned_without_validation"] = pruned;

  // 6. Store nightly for real, from a clean start.
  k(["delete", "backup.kapra.example", "nightly", "-n", NS, "--ignore-not-found", "--wait=true"]);
  const created = k(["apply", "-n", NS, "-f", sample("nightly")]);
  if (created.code !== 0) throw new Error(`kubectl apply of samples/nightly.yaml failed: ${created.stderr.trim()}`);
  let b = backupJson();
  facts["c16.p1.default_retries"] = b.spec.retries ?? null;
  facts["c16.p1.generation_at_create"] = b.metadata.generation;

  // 7. A status write through /status.
  const statusPatch = k(["patch", "backup.kapra.example", "nightly", "-n", NS, "--subresource=status", "--type=merge", "-p", "{\"status\":{\"phase\":\"Running\"}}"]);
  facts["c16.p1.status_write_ok"] = statusPatch.code === 0;
  if (statusPatch.code !== 0) console.log(`status patch failed: ${firstLine(statusPatch.stderr)}`);
  facts["c16.p1.generation_after_status"] = statusPatch.code === 0 ? backupJson().metadata.generation : null;

  // 8. The same file again with a status block: the main endpoint should ignore it.
  const withStatus = readYaml(sample("nightly"));
  withStatus.status = { phase: "Succeeded" };
  const reapplied = k(["apply", "-n", NS, "-f", "-"], { input: JSON.stringify(withStatus) });
  if (reapplied.code !== 0) console.log(`apply with a status block failed: ${firstLine(reapplied.stderr)}`);
  b = backupJson();
  facts["c16.p1.status_ignored_on_main"] = ((b.status || {}).phase) === "Running";

  // 9. A spec change raises the generation.
  const specPatch = k(["patch", "backup.kapra.example", "nightly", "-n", NS, "--type=merge", "-p", "{\"spec\":{\"retries\":3}}"]);
  if (specPatch.code !== 0) console.log(`spec patch failed: ${firstLine(specPatch.stderr)}`);
  facts["c16.p1.generation_after_spec"] = backupJson().metadata.generation;

  // 10. The CEL rule: database cannot change.
  const orders = k(["apply", "-n", NS, "-f", sample("nightly-orders")]);
  facts["c16.p1.database_change_refused"] = orders.code !== 0 && orders.stderr.includes("database cannot change");
  console.log(`apply nightly-orders: ${orders.code === 0 ? firstLine(orders.stdout) : firstLine(orders.stderr)}`);
} finally {
  // 11. Leave no Backup behind.
  k(["delete", "backup.kapra.example", "nightly", "-n", NS, "--ignore-not-found", "--wait=false"]);
}

writeFacts(facts);

const f = (name) => facts[`c16.p1.${name}`];
const yes = (v) => (v ? "yes" : "no");
console.log("");
say(`established:          yes, in ${f("established_ms")} ms`);
say(`allowed:              ${f("allowed").join(", ") || "none"}`);
say(`refused:              ${f("refused").join(", ") || "none"}`);
say(`pruned without check: ${f("pruned_without_validation") ? "yes (spec.schedule dropped)" : "no"}`);
say(`default retries:      ${f("default_retries")}`);
const afterStatus = f("status_write_ok") ? `${f("generation_after_status")} after a status write` : "status write failed (no /status)";
say(`generation:           ${f("generation_at_create")} at create, ${afterStatus}, ${f("generation_after_spec")} after a spec change`);
say(`status on main path:  ${f("status_ignored_on_main") ? "ignored" : "not ignored"}`);
say(`database change:      ${f("database_change_refused") ? "refused (database cannot change; create a new Backup)" : "not refused"}`);
say(`schema:               requires database ${yes(f("crd_requires_database"))}, retries maximum ${f("crd_retries_maximum")}, status subresource ${yes(f("crd_status_subresource"))}, scope ${f("crd_scope")}`);
for (const [name, reason] of Object.entries(f("refusal_reasons"))) say(`refused ${name}: ${reason}`);

const md = [
  "# Challenge 16 part 1: results",
  "",
  `Written by run.mjs on ${new Date().toISOString()} against kind-kc-c16.`,
  "",
  "```text",
  `$ node ${P1}/run.mjs`,
  ...lines,
  "```",
  "",
].join("\n");
fs.writeFileSync(path.join(here, "results.md"), md);
console.log(`\nfacts written: node toolkit/facts.js c16.p1   results: ${P1}/results.md`);
