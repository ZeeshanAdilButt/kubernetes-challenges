// test.mjs: challenge 18 part 1. Run: node --test challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { TRIVY, summarize } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c18" : false;


const RUN = "node challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/run.mjs";
const IMAGES = [
  { name: "daftar-api:1.0.0", key: "daftar_api" },
  { name: "daftar-web:1.0.0", key: "daftar_web" },
];
const DECISIONS = ["fix now", "plan", "accept"];
const NONE_LINE = "No HIGH or CRITICAL findings.";
const IGNORE_MSG = "every accepted finding needs a reason comment and an exp: date";
const DAY_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Pure readers of the learner's files (unit tested below)

function cells(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** triage.md -> { blanks, imageId, sections: { "<image>": { none, rows: [{ id, pkg, severity, decision, reason }] } } } */
export function parseTriage(text) {
  const lines = text.replace(/<!--[\s\S]*?-->/g, "").split("\n");
  const sections = {};
  let current = null;
  let imageId = null;
  for (const raw of lines) {
    const line = raw.trim();
    const heading = line.match(/^##\s+(\S+)\s*$/);
    if (heading) {
      current = { none: false, rows: [] };
      sections[heading[1]] = current;
      continue;
    }
    const id = line.match(/^Running imageID:\s*(.*)$/);
    if (id) {
      imageId = id[1].trim();
      current = null;
      continue;
    }
    if (!current) continue;
    if (line === NONE_LINE) current.none = true;
    if (line.startsWith("|")) {
      const c = cells(line);
      if (c.every((x) => /^:?-+:?$/.test(x))) continue;
      if (c[0].toLowerCase() === "finding") continue;
      current.rows.push({ id: c[0] ?? "", pkg: c[1] ?? "", severity: c[2] ?? "", decision: (c[3] ?? "").toLowerCase(), reason: c[4] ?? "" });
    }
  }
  return { blanks: text.includes("____"), imageId, sections };
}

/** .trivyignore -> { entries: [{ id, exp }], bad: [line] } */
export function parseIgnore(text) {
  const lines = text.split("\n").map((l) => l.trim());
  const entries = [];
  const bad = [];
  lines.forEach((line, i) => {
    if (line === "" || line.startsWith("#")) return;
    const m = line.match(/^(\S+)\s+exp:(\d{4}-\d{2}-\d{2})$/);
    const above = i > 0 ? lines[i - 1] : "";
    if (!m || !above.startsWith("#") || above.replace(/^#+/, "").trim() === "" || Number.isNaN(Date.parse(m[2]))) {
      bad.push(line);
      return;
    }
    entries.push({ id: m[1], exp: m[2] });
  });
  return { entries, bad };
}

/** Problems of one triage section, without the scan (files only). */
export function sectionProblems(name, section) {
  if (!section) return [`triage.md has no section "## ${name}"`];
  if (section.none && section.rows.length === 0) return [];
  if (section.rows.length === 0) return [`${name}: write a table row for each finding, or the line: ${NONE_LINE}`];
  const out = [];
  for (const r of section.rows) {
    if (!DECISIONS.includes(r.decision)) out.push(`${name}: ${r.id || "a row"} has decision "${r.decision}": use fix now, plan or accept`);
    if (!r.reason || r.reason === "____") out.push(`${name}: ${r.id || "a row"} has no reason`);
  }
  return out;
}

/** Problems of one triage section against its summary (needs scans/summary.json). */
export function sectionVsSummary(name, section, summary) {
  const ids = [...new Set((summary?.findings ?? []).map((f) => f.id))];
  if (ids.length === 0) return section?.none ? [] : [`${name}: the scan has no HIGH or CRITICAL finding, so write the line: ${NONE_LINE}`];
  const rows = new Set((section?.rows ?? []).map((r) => r.id));
  return ids.filter((id) => !rows.has(id)).map((id) => `${name}: ${id} is in scans/summary.json but not in your table`);
}

function read(name) {
  return fs.readFileSync(file(name), "utf8");
}

function fact(facts, name, type) {
  assert.ok(name in facts, `${name} is missing: run ${RUN}`);
  assert.equal(typeof facts[name], type, `${name} should be a ${type}, got ${JSON.stringify(facts[name])}: run ${RUN} again`);
  return facts[name];
}

function loadSummary() {
  const p = file("scans/summary.json");
  assert.ok(fs.existsSync(p), `scans/summary.json is missing: run ${RUN}`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

// ---------------------------------------------------------------------------
// Files

test("files: triage.md has no blanks left", () => {
  assert.ok(fs.existsSync(file("triage.md")), "triage.md is missing: it is the file you fill in");
  assert.ok(!read("triage.md").includes("____"), "triage.md still has blanks (____): fill in every one from scans/summary.json");
});

test("files: triage.md decides every finding of both images", () => {
  const t = parseTriage(read("triage.md"));
  const problems = IMAGES.flatMap((img) => sectionProblems(img.name, t.sections[img.name]));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("files: triage.md names the running imageID", () => {
  const t = parseTriage(read("triage.md"));
  assert.ok(t.imageId && !t.imageId.includes("____"), "triage.md: copy the GOT column of kubectl get pods into the line Running imageID:");
});

test("files: .trivyignore gives every accepted finding a reason comment and an exp: date", () => {
  assert.ok(fs.existsSync(file(".trivyignore")), ".trivyignore is missing");
  const { bad } = parseIgnore(read(".trivyignore"));
  assert.deepEqual(bad, [], `${IGNORE_MSG} (fix: ${bad.join(", ")})`);
});

test("files: every finding you accept in triage.md is in .trivyignore", () => {
  const t = parseTriage(read("triage.md"));
  const ignored = new Set(parseIgnore(read(".trivyignore")).entries.map((e) => e.id));
  const accepted = Object.values(t.sections).flatMap((s) => s.rows).filter((r) => r.decision === "accept").map((r) => r.id);
  const missing = accepted.filter((id) => !ignored.has(id));
  assert.deepEqual(missing, [], `${IGNORE_MSG}: add ${missing.join(", ")} to .trivyignore`);
});

test("files: .gitignore keeps the saved images out of git", () => {
  const lines = fs.readFileSync(path.join(here, ".gitignore"), "utf8").split("\n").map((l) => l.trim());
  assert.ok(lines.includes("images/"), ".gitignore must list images/: the tar files are large and never committed");
});

test("files: the scanner is pinned by digest, not by tag alone", () => {
  assert.match(TRIVY, /^ghcr\.io\/aquasecurity\/trivy:0\.76\.2@sha256:[0-9a-f]{64}$/);
});

// Unit tests of the pure helpers (made-up reports and ids, no scan)

const fakeReport = {
  Metadata: { OS: { Family: "alpine", Name: "3.22.0", EOSL: false } },
  Results: [
    { Target: "os", Vulnerabilities: [
      { VulnerabilityID: "CVE-0000-00001", PkgName: "libfake", InstalledVersion: "1.0", FixedVersion: "1.1", Severity: "HIGH" },
      { VulnerabilityID: "CVE-0000-00002", PkgName: "libfake", InstalledVersion: "1.0", FixedVersion: "", Severity: "CRITICAL" },
      { VulnerabilityID: "CVE-0000-00003", PkgName: "libother", InstalledVersion: "2.0", Severity: "MEDIUM" },
    ] },
    { Target: "node-pkg", Vulnerabilities: [
      { VulnerabilityID: "CVE-0000-00001", PkgName: "libfake", InstalledVersion: "1.0", FixedVersion: "1.1", Severity: "HIGH" },
      { VulnerabilityID: "GHSA-fake-0000-0000", PkgName: "fake-js", InstalledVersion: "0.1.0", FixedVersion: "0.2.0", Severity: "CRITICAL" },
    ] },
    { Target: "empty" },
  ],
};

test("files: summarize() counts HIGH and CRITICAL, fixable and end of life", () => {
  const s = summarize(fakeReport);
  assert.equal(s.eosl, false);
  assert.equal(s.critical, 2);
  assert.equal(s.high, 1);
  assert.equal(s.fixable, 2);
  assert.deepEqual(s.findings.map((f) => f.id), ["CVE-0000-00002", "GHSA-fake-0000-0000", "CVE-0000-00001"]);
  assert.deepEqual(s.findings[2], { id: "CVE-0000-00001", pkg: "libfake", severity: "HIGH", installed: "1.0", fixed: "1.1" });
});

test("files: summarize() reads EOSL only when it is true, and an empty report", () => {
  assert.equal(summarize({ Metadata: { OS: { EOSL: true } } }).eosl, true);
  assert.equal(summarize({ Metadata: { OS: { EOSL: "true" } } }).eosl, false);
  assert.deepEqual(summarize({}), { eosl: false, critical: 0, high: 0, fixable: 0, findings: [] });
});

test("files: the triage and ignore readers", () => {
  const triage = [
    "## daftar-api:1.0.0", "", "| Finding | Package | Severity | Decision (fix now, plan, accept) | Reason |", "|---|---|---|---|---|",
    "| CVE-0000-00001 | libfake | HIGH | Plan | fix in next rebuild |", "| CVE-0000-00002 | libfake | CRITICAL | accept | no fix yet |",
    "", "## daftar-web:1.0.0", "", NONE_LINE, "", "Running imageID: sha256:made-up",
  ].join("\n");
  const t = parseTriage(triage);
  assert.equal(t.imageId, "sha256:made-up");
  assert.equal(t.sections["daftar-api:1.0.0"].rows[0].decision, "plan");
  assert.deepEqual(sectionProblems("daftar-api:1.0.0", t.sections["daftar-api:1.0.0"]), []);
  assert.deepEqual(sectionProblems("daftar-web:1.0.0", t.sections["daftar-web:1.0.0"]), []);
  assert.deepEqual(sectionVsSummary("daftar-api:1.0.0", t.sections["daftar-api:1.0.0"], summarize(fakeReport)), ["daftar-api:1.0.0: GHSA-fake-0000-0000 is in scans/summary.json but not in your table"]);
  assert.deepEqual(sectionVsSummary("daftar-web:1.0.0", t.sections["daftar-web:1.0.0"], { findings: [] }), []);
  assert.deepEqual(sectionProblems("x", { none: false, rows: [{ id: "a", decision: "later", reason: "" }] }).length, 2);
  assert.deepEqual(parseIgnore("CVE-0000-00000\n").bad, ["CVE-0000-00000"]);
  assert.deepEqual(parseIgnore("CVE-0000-00002 exp:2027-01-01\n").bad, ["CVE-0000-00002 exp:2027-01-01"]);
  assert.deepEqual(parseIgnore("# no fix yet\nCVE-0000-00002 exp:2027-01-01\n"), { entries: [{ id: "CVE-0000-00002", exp: "2027-01-01" }], bad: [] });
});

// ---------------------------------------------------------------------------
// Facts (and scans/summary.json, which run.mjs writes with them)

test("facts: the c18.p1 facts exist with the right types", { skip: needsRun }, () => {
  const facts = readFacts();
  fact(facts, "c18.p1.trivy_ref", "string");
  for (const img of IMAGES) {
    for (const n of ["critical", "high", "fixable"]) fact(facts, `c18.p1.${img.key}_${n}`, "number");
    fact(facts, `c18.p1.${img.key}_eosl`, "boolean");
  }
  const gate = fact(facts, "c18.p1.gate_exit_code", "number");
  assert.ok(gate === 0 || gate === 1, `c18.p1.gate_exit_code is ${gate}: it should be 0 or 1, run ${RUN} again`);
  assert.equal(fact(facts, "c18.p1.image_asked", "string"), "daftar-api:1.0.0", "c18.p1.image_asked should be daftar-api:1.0.0: apply app.yaml as given");
  assert.ok(fact(facts, "c18.p1.image_id", "string").length > 0, `c18.p1.image_id is empty: run ${RUN} once the Pod runs`);
});

test("facts: c18.p1.trivy_ref is the pinned scanner", { skip: needsRun }, () => {
  assert.equal(fact(readFacts(), "c18.p1.trivy_ref", "string"), TRIVY, "rerun run.mjs: the scan used another scanner");
});

test("facts: scans/summary.json matches the facts", { skip: needsRun }, () => {
  const facts = readFacts();
  const summary = loadSummary();
  assert.equal(summary.trivy, TRIVY, "rerun run.mjs: the scan used another scanner");
  assert.ok(!Number.isNaN(Date.parse(summary.scanned_at)), `scans/summary.json has no scanned_at date: run ${RUN} again`);
  for (const img of IMAGES) {
    const s = summary.images?.[img.name];
    assert.ok(s, `scans/summary.json has no entry for ${img.name}: run ${RUN} again`);
    for (const n of ["critical", "high", "fixable", "eosl"]) {
      assert.equal(s[n], facts[`c18.p1.${img.key}_${n}`], `scans/summary.json ${img.name} ${n} is ${s[n]} but c18.p1.${img.key}_${n} is ${facts[`c18.p1.${img.key}_${n}`]}: run ${RUN} again and commit both`);
    }
  }
});

test("facts: triage.md has a row for every finding in the summary", { skip: needsRun }, () => {
  const summary = loadSummary();
  const t = parseTriage(read("triage.md"));
  const problems = IMAGES.flatMap((img) => sectionVsSummary(img.name, t.sections[img.name], summary.images?.[img.name]));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("facts: Running imageID in triage.md is c18.p1.image_id", { skip: needsRun }, () => {
  const want = fact(readFacts(), "c18.p1.image_id", "string");
  assert.equal(parseTriage(read("triage.md")).imageId, want, "triage.md: Running imageID: must be the GOT value, the same as c18.p1.image_id");
});

test("facts: .trivyignore lists only scanned ids, each expiring within 90 days of the scan", { skip: needsRun }, () => {
  const summary = loadSummary();
  const ids = new Set(Object.values(summary.images ?? {}).flatMap((s) => (s.findings ?? []).map((f) => f.id)));
  const scannedDay = Date.parse(String(summary.scanned_at).slice(0, 10));
  for (const e of parseIgnore(read(".trivyignore")).entries) {
    assert.ok(ids.has(e.id), `${e.id} is not in your scan: remove it`);
    const exp = Date.parse(e.exp);
    assert.ok(exp >= scannedDay, `${e.id} exp:${e.exp} is before the scan (${summary.scanned_at.slice(0, 10)}): ${IGNORE_MSG} in the future`);
    assert.ok(exp <= scannedDay + 90 * DAY_MS, `${e.id} exp:${e.exp} is more than 90 days after the scan: choose an earlier date`);
  }
});
