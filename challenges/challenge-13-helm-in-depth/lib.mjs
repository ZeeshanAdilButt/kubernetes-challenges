// challenges/challenge-13-helm-in-depth/lib.mjs: what the tests and scripts of the four parts share.
// Node 24 ESM, no dependencies. No cluster access: helm template and helm lint run locally.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAll } from "../../toolkit/yaml.js";

export const CHALLENGE = path.dirname(fileURLToPath(import.meta.url));
export const CHART = path.join(CHALLENGE, "charts", "daftar-api");
export const POSTGRES_CHART = path.join(CHALLENGE, "charts", "postgres");
export const VALUES = path.join(CHALLENGE, "values");
export const REL = "challenges/challenge-13-helm-in-depth";

const HELM = () => process.env.KC_HELM || "helm";

/** Runs a local helm command (template, lint, package, dependency). Returns { code, stdout, stderr }. */
export function helmLocal(args) {
  const r = spawnSync(HELM(), args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error && r.error.code === "ENOENT") return { code: 127, stdout: "", stderr: "helm: command not found", missing: true };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** Fails the current test with a clear message when helm is not installed. */
export function needHelm() {
  const r = helmLocal(["version", "--short"]);
  if (r.missing) assert.fail("helm is not installed or not on the PATH: install Helm v4.3.2 (chapter 10.6) and check it with helm version");
  return r.stdout.trim();
}

/** The first error line of a failed helm call. */
export function firstError(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.find((l) => /error/i.test(l)) ?? lines[0] ?? "(no error text)";
}

/** helm template daftar-api <chart> -n daftar <args>, as text. A failed render fails the test. */
export function render(args = []) {
  needHelm();
  const r = helmLocal(["template", "daftar-api", CHART, "-n", "daftar", ...args]);
  if (r.code !== 0) assert.fail(`helm template failed: fix helm lint first\n${firstError(r.stderr)}`);
  return r.stdout;
}

/** The same render, returning { code, stderr } instead of failing. */
export function renderFails(args = []) {
  needHelm();
  const r = helmLocal(["template", "daftar-api", CHART, "-n", "daftar", ...args]);
  return { code: r.code, stderr: r.stderr, stdout: r.stdout };
}

/** Every document of a render, parsed (Helm's # Source comments are ignored by the reader). */
export function docs(text) {
  return parseAll(String(text).replace(/\r\n/g, "\n")).filter((d) => d && typeof d === "object");
}

/** The first document of a kind (and name, when given). */
export function find(list, kind, name) {
  return list.find((d) => d.kind === kind && (name === undefined || d.metadata?.name === name)) ?? null;
}

/** Every container of every Pod template or Pod in a list of documents, init containers included. */
export function containers(list) {
  const out = [];
  for (const d of list) {
    const spec = d.kind === "Pod" ? d.spec : d.spec?.template?.spec;
    if (!spec) continue;
    for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) out.push({ doc: d, c });
  }
  return out;
}

/** A file of the challenge, as text ("" when missing). */
export function read(rel) {
  try { return fs.readFileSync(path.join(CHALLENGE, rel), "utf8"); } catch { return ""; }
}

/** The value of a key in prediction.json, or undefined. */
export function prediction(partDir, key) {
  try { return JSON.parse(fs.readFileSync(path.join(partDir, "prediction.json"), "utf8"))[key]; } catch { return undefined; }
}

/** Writes results.md in the replay shape (command, output, note). */
export function writeResults(file, { title, command, lines, note }) {
  const out = [
    `# ${title}`,
    "",
    `Recorded on ${new Date().toISOString()}, context kind-kc-c13.`,
    "",
    `command: ${command}`,
    "output: |",
    ...lines.map((l) => `  ${l}`),
    `note: "${String(note).replace(/"/g, "'")}"`,
    "",
  ];
  fs.writeFileSync(file, out.join("\n"));
}

/** Collects printed lines for results.md. */
export function printer() {
  const lines = [];
  return { lines, say: (l = "") => { console.log(l); lines.push(l); } };
}

/** Seconds since a start time, one decimal. */
export const secondsSince = (t) => Math.round((Date.now() - t) / 100) / 10;
