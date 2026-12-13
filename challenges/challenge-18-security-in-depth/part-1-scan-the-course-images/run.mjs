// run.mjs: challenge 18 part 1. Scans both saved course images with the pinned Trivy,
// writes scans/summary.json, runs the CRITICAL gate and reads what the daftar-api Pod runs.
//
//   node challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/run.mjs
//
// Needs: images/daftar-api.tar and images/daftar-web.tar (docker save), and app.yaml applied.
// Writes the c18.p1 facts. Never pushes or pulls anything but the pinned scanner and its database.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, dockerRun, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { TRIVY, TRIVY_CACHE, trivyJson, trivyRunArgs, summarize } from "../lib.mjs";

guard(18);

const here = path.dirname(fileURLToPath(import.meta.url));
const IMAGES = [
  { name: "daftar-api:1.0.0", tar: path.join(here, "images", "daftar-api.tar"), key: "daftar_api" },
  { name: "daftar-web:1.0.0", tar: path.join(here, "images", "daftar-web.tar"), key: "daftar_web" },
];

function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}

// 1. Inputs: both tar files and an Available Deployment.
for (const img of IMAGES) {
  if (!fs.existsSync(img.tar)) stop("save both images to images/ first");
}
const dep = kubectlRun(["get", "deployment", "daftar-api", "-n", "c18", "-o", "json"]);
const available = dep.code === 0 && (JSON.parse(dep.stdout).status?.conditions ?? []).some((c) => c.type === "Available" && c.status === "True");
if (!available) stop("apply app.yaml first");

// 2. Scan both images and summarize.
const images = {};
for (const img of IMAGES) {
  console.log(`scanning ${img.name} (the first scan downloads the database into ${TRIVY_CACHE})`);
  images[img.name] = summarize(trivyJson(img.tar));
}
const version = dockerRun(["run", "--rm", "-v", `${TRIVY_CACHE}:/root/.cache`, TRIVY, "version", "--format", "json"]);
let dbUpdatedAt = null;
try {
  dbUpdatedAt = JSON.parse(version.stdout).VulnerabilityDB?.UpdatedAt ?? null;
} catch {
  dbUpdatedAt = null;
}
const summary = { scanned_at: new Date().toISOString(), trivy: TRIVY, db_updated_at: dbUpdatedAt, images };
fs.mkdirSync(path.join(here, "scans"), { recursive: true });
fs.writeFileSync(path.join(here, "scans", "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);

// 3. The pipeline gate: exit 1 when a CRITICAL finding has a fix.
const gate = dockerRun(trivyRunArgs(IMAGES[0].tar, (input) => ["image", "--input", input, "--severity", "CRITICAL", "--ignore-unfixed", "--exit-code", "1", "--quiet"]));
if (gate.code !== 0 && gate.code !== 1) stop(`the gate scan failed (exit ${gate.code}): ${(gate.stderr || gate.stdout).trim().split("\n").slice(-3).join(" ")}`);

// 4. What the Pod asked for and what it got.
const pods = kubectlJson(["get", "pods", "-n", "c18", "-l", "app=daftar-api"]).items
  .filter((p) => p.status?.containerStatuses?.[0]?.imageID);
if (pods.length === 0) stop("no daftar-api Pod in c18 reports an imageID yet: wait until it runs, then try again");
const asked = pods[0].spec.containers[0].image;
const imageId = pods[0].status.containerStatuses[0].imageID;

// 5. The table.
const yesNo = (b) => (b ? "yes" : "no");
console.log(`scanner:     ${TRIVY}`);
for (const img of IMAGES) {
  const s = images[img.name];
  console.log(`${`${img.name.split(":")[0]}:`.padEnd(12)} critical ${s.critical}  high ${s.high}  fixable ${s.fixable}  end of life ${yesNo(s.eosl)}`);
}
console.log(`gate (CRITICAL, ignore unfixed, exit code 1): exit ${gate.code}`);
console.log(`running Pod: asked ${asked}   got ${imageId}`);
console.log(`summary:     ${path.relative(process.cwd(), path.join(here, "scans", "summary.json"))} (db updated ${dbUpdatedAt ?? "unknown"})`);

// 6. Facts.
const facts = {
  "c18.p1.trivy_ref": TRIVY,
  "c18.p1.gate_exit_code": gate.code,
  "c18.p1.image_asked": asked,
  "c18.p1.image_id": imageId,
};
for (const img of IMAGES) {
  const s = images[img.name];
  facts[`c18.p1.${img.key}_critical`] = s.critical;
  facts[`c18.p1.${img.key}_high`] = s.high;
  facts[`c18.p1.${img.key}_fixable`] = s.fixable;
  facts[`c18.p1.${img.key}_eosl`] = s.eosl;
}
writeFacts(facts);
console.log("facts: c18.p1 written (node toolkit/facts.js c18.p1). Now fill in triage.md and .trivyignore.");
