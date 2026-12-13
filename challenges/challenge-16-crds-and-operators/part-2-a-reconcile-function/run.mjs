// run.mjs: challenge 16 part 2, a reconcile function.
// Stores Backup nightly, reads it back with its real uid, reads the Jobs in c16, and prints the
// plan your reconcileBackup makes. It creates, deletes and patches nothing for the plan.
// Writes the c16.p2 facts and results.md, and deletes nightly when it ends.
// Run: node challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function/run.mjs
import { guard, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

guard(16);

const NS = "c16";
const CRD = "backups.kapra.example";
const P2 = "challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function";
const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference run uses reference/).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
const nightlyYaml = path.join(here, "..", "part-1-a-crd-with-a-schema", "samples", "nightly.yaml");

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

if (k(["get", "crd", CRD, "-o", "name"]).code !== 0) stop("apply part 1's crd.yaml first: kubectl apply -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml");

let reconcileBackup;
try {
  ({ reconcileBackup } = await import(pathToFileURL(file("reconcile.mjs")).href));
} catch (e) {
  stop(`reconcile.mjs does not load: ${e.message}`);
}
if (typeof reconcileBackup !== "function") stop("reconcile.mjs does not export reconcileBackup: keep the word export in front of function reconcileBackup");

const describe = (plan) => {
  const create = plan.create.length ? plan.create.map((j) => `create ${j.metadata.name} (backoffLimit ${j.spec.backoffLimit}, owner ${ownerOf(j)})`).join(", ") : "create nothing";
  const del = plan.delete.length ? `delete ${plan.delete.join(", ")}` : "delete nothing";
  const status = plan.status ? `status ${plan.status.phase}` : "no status";
  return `${create}, ${del}, ${status}`;
};
function ownerOf(job) {
  const ref = (job.metadata.ownerReferences || [])[0];
  return ref ? `${ref.kind}/${ref.name}` : "none";
}

let facts;
try {
  // Store nightly from a clean start, so it is at generation 1 with a new uid.
  k(["delete", "backup.kapra.example", "nightly", "-n", NS, "--ignore-not-found", "--wait=true"]);
  const applied = k(["apply", "-n", NS, "-f", nightlyYaml]);
  if (applied.code !== 0) throw new Error(`kubectl apply of part 1's samples/nightly.yaml failed: ${applied.stderr.trim()}`);
  const got = k(["get", "backup.kapra.example", "nightly", "-n", NS, "-o", "json"]);
  if (got.code !== 0) throw new Error(`could not read Backup nightly: ${firstLine(got.stderr)}`);
  const backup = JSON.parse(got.stdout);
  const jobsRun = k(["get", "jobs", "-n", NS, "-o", "json"]);
  if (jobsRun.code !== 0) throw new Error(`could not list Jobs in c16: ${firstLine(jobsRun.stderr)}`);
  const jobs = JSON.parse(jobsRun.stdout).items;

  say(`Backup ${NS}/${backup.metadata.name} uid ${backup.metadata.uid} generation ${backup.metadata.generation}`);
  say(`Jobs in ${NS}: ${jobs.length ? jobs.map((j) => j.metadata.name).join(", ") : "none"}`);
  const plan = reconcileBackup(backup, jobs);
  if (!plan || !Array.isArray(plan.create) || !Array.isArray(plan.delete)) throw new Error(`reconcileBackup returned ${JSON.stringify(plan)}: run node --test ${P2}/test.mjs`);
  say(`plan: ${describe(plan)}`);

  // Feed the planned Jobs back as existing Jobs (no conditions yet): the plan should be empty.
  const fedBack = [...jobs, ...plan.create.map((j) => JSON.parse(JSON.stringify(j)))];
  const second = reconcileBackup(backup, fedBack);
  say(`fed back: ${describe(second)}`);
  say("nothing was changed in the cluster");

  const ref = plan.create.length ? (plan.create[0].metadata.ownerReferences || [])[0] : undefined;
  facts = {
    "c16.p2.dry_plan_create": plan.create.map((j) => j.metadata.name),
    "c16.p2.dry_plan_delete": [...plan.delete],
    "c16.p2.dry_plan_phase": plan.status ? plan.status.phase : null,
    "c16.p2.owner_uid_matches": Boolean(ref && ref.uid === backup.metadata.uid),
    "c16.p2.second_plan_empty": second.create.length === 0 && second.delete.length === 0,
  };
} finally {
  k(["delete", "backup.kapra.example", "nightly", "-n", NS, "--ignore-not-found", "--wait=false"]);
}

writeFacts(facts);

const md = [
  "# Challenge 16 part 2: results",
  "",
  `Written by run.mjs on ${new Date().toISOString()} against kind-kc-c16.`,
  "",
  "```text",
  `$ node ${P2}/run.mjs`,
  ...lines,
  "```",
  "",
].join("\n");
fs.writeFileSync(path.join(here, "results.md"), md);
console.log(`\nfacts written: node toolkit/facts.js c16.p2   results: ${P2}/results.md`);
