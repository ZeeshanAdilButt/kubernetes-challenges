// lib.mjs: challenge 20's helpers, shared by the run.mjs and test.mjs of its four parts.
// Pure functions, plus read-only git and file reads. Nothing here talks to a cluster.
// Unit tests: node --test challenges/challenge-20-platform-patterns/lib.test.mjs

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseAll } from "../../toolkit/yaml.js";

export const CHALLENGE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(CHALLENGE_DIR, "..", "..");
export const CHALLENGE_REL = "challenges/challenge-20-platform-patterns";

// ---------------------------------------------------------------------------
// Files: the gitops tree, and the reference build's KC_PART_DIR overlay

/**
 * Where a gitops folder lives for a test. A part's reference/ folder holds whole gitops folders
 * (reference/gitops/overlays/dev/ and so on): when partDir has that folder, it replaces the
 * starter's folder entirely, so a file the learner deletes is gone there too.
 */
export function gitopsDir(rel, partDir) {
  if (partDir) {
    const p = path.join(partDir, "gitops", rel);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) return p;
  }
  return path.join(CHALLENGE_DIR, "gitops", rel);
}

/** A gitops file (for example "overlays/dev/kustomization.yaml") with the folder rule above. */
export function gitopsFile(rel, partDir) {
  return path.join(gitopsDir(path.posix.dirname(rel), partDir), path.posix.basename(rel));
}

function globToRegExp(glob) {
  let re = "";
  for (const c of glob) {
    if (c === "*") re += "[^/]*";
    else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** The simple patterns of a .gitignore (name globs and folder/ entries; no negation). */
export function readIgnore(dir) {
  const f = path.join(dir, ".gitignore");
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("!"))
    .map((l) => ({ dirOnly: l.endsWith("/"), re: globToRegExp(l.replace(/^\//, "").replace(/\/$/, "")) }));
}

const SKIP_DIRS = new Set([".git", "node_modules", "reference"]);

/**
 * Every file below root as a posix path relative to root, sorted. Skips .git, node_modules,
 * reference/ folders (unless keepReference) and whatever a .gitignore on the way names.
 */
export function walk(root, opts = {}) {
  const out = [];
  const visit = (dir, rel, ignores) => {
    const here = [...ignores, ...readIgnore(dir)];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const isDir = ent.isDirectory();
      if (isDir && SKIP_DIRS.has(ent.name) && !(opts.keepReference && ent.name === "reference")) continue;
      if (here.some((p) => p.re.test(ent.name) && (!p.dirOnly || isDir))) continue;
      const r = rel ? `${rel}/${ent.name}` : ent.name;
      if (isDir) visit(path.join(dir, ent.name), r, here);
      else if (ent.isFile()) out.push(r);
    }
  };
  visit(root, "", []);
  return out.sort();
}

/**
 * The challenge's files as the learner would have them, as a Map of path relative to the
 * challenge folder to the file on disk. With partDir (a part's reference/ folder), its files
 * replace the starter's: its gitops folders replace whole folders, its other files replace the
 * part folder's files of the same name.
 */
export function effectiveFiles(partFolder, partDir) {
  const files = new Map(walk(CHALLENGE_DIR).map((r) => [r, path.join(CHALLENGE_DIR, r)]));
  const partHome = path.join(CHALLENGE_DIR, partFolder);
  if (!partDir || path.resolve(partDir) === path.resolve(partHome)) return files;
  const over = walk(partDir, { keepReference: true });
  const replaced = new Set(over.filter((r) => r.startsWith("gitops/")).map((r) => path.posix.dirname(r)));
  for (const k of [...files.keys()]) if (replaced.has(path.posix.dirname(k))) files.delete(k);
  for (const r of over) files.set(r.startsWith("gitops/") ? r : `${partFolder}/${r}`, path.join(partDir, r));
  return files;
}

// ---------------------------------------------------------------------------
// git (read-only)

function git(args, cwd) {
  const r = spawnSync(process.env.KC_GIT || "git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) return { code: 127, stdout: "", stderr: String(r.error.message) };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/**
 * Runs a local tool that needs no cluster (helm lint/template/unittest, ct, kubeseal --version, sops)
 * and returns { code, stdout, stderr, ms }; 127 when it is not installed. KC_<NAME> replaces the binary.
 * Anything that talks to the cluster goes through toolkit/kube.js after the guard instead.
 */
export function runTool(name, args, opts = {}) {
  const started = Date.now();
  const r = spawnSync(process.env[`KC_${name.toUpperCase()}`] || name, args, {
    cwd: opts.cwd, input: opts.input, env: opts.env ?? process.env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: opts.timeoutMs,
  });
  const ms = Date.now() - started;
  if (r.error) return { code: r.error.code === "ENOENT" ? 127 : 1, stdout: r.stdout ?? "", stderr: r.error.code === "ENOENT" ? `${name}: command not found` : String(r.error.message), ms };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "", ms };
}

/** True when a tool answers on the PATH (for example hasTool("helm", ["version"])). */
export function hasTool(name, args = ["version"]) {
  return runTool(name, args, { timeoutMs: 20000 }).code !== 127;
}

/** True when git is installed and dir is inside a work tree. */
export function inGitRepo(dir = CHALLENGE_DIR) {
  const r = git(["rev-parse", "--is-inside-work-tree"], dir);
  return r.code === 0 && r.stdout.trim() === "true";
}

/** The tracked files below dir, relative to dir, or null without git or a repository. */
export function gitLsFiles(dir) {
  if (!inGitRepo(dir)) return null;
  const r = git(["ls-files", "-z"], dir);
  if (r.code !== 0) return null;
  return r.stdout.split("\0").filter(Boolean);
}

/** The top of the work tree, or null. */
export function gitTop(dir = CHALLENGE_DIR) {
  const r = git(["rev-parse", "--show-toplevel"], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** The short hash of the last commit that touched file, or "" when it was never committed; null without git. */
export function lastCommitOf(file) {
  const dir = path.dirname(file);
  if (!inGitRepo(dir)) return null;
  const r = git(["log", "-1", "--format=%h", "--", path.basename(file)], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}

/** git remote get-url origin, or null. */
export function originUrl(dir = CHALLENGE_DIR) {
  const r = git(["remote", "get-url", "origin"], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}

// ---------------------------------------------------------------------------
// Part 1: repository addresses

/**
 * A GitHub remote in the https form Argo CD uses: https://github.com/<owner>/<repo>.git.
 * Accepts https (with or without .git, a user name or a trailing slash), git@github.com:owner/repo
 * and ssh://git@github.com/owner/repo. Returns null for anything that is not a GitHub repository.
 */
export function normalizeGitHubUrl(url) {
  if (typeof url !== "string") return null;
  const s = url.trim();
  const m = s.match(/^(?:https?:\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com(?::\d+)?\/)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i);
  if (!m) return null;
  return `https://github.com/${m[1]}/${m[2]}.git`;
}

// ---------------------------------------------------------------------------
// Part 2: plain Secrets, age keys, SOPS files

/** A document that is a Secret in clear: kind Secret and no sops block (a SOPS file keeps kind in clear). */
export function isPlainSecretDoc(doc) {
  return Boolean(doc) && typeof doc === "object" && doc.kind === "Secret" && !doc.sops;
}

/** True when a YAML text holds a plain Secret document. Text that is not YAML (a template) is read by line. */
export function holdsPlainSecret(text) {
  try {
    return parseAll(text).some(isPlainSecretDoc);
  } catch {
    return /^kind:\s*["']?Secret["']?\s*$/m.test(text) && !/^sops:\s*$/m.test(text);
  }
}

// An age private key: the prefix, the bech32 separator 1, then 58 upper-case bech32 characters.
// The pattern is written so that this source line does not match it.
export const AGE_KEY_RE = /AGE-SECRET-KEY-1[02-9AC-HJ-NP-Z]{58}/;

/** True when a text holds an age private key. */
export function holdsAgeKey(text) {
  return AGE_KEY_RE.test(text);
}

const YAML_FILE = /\.ya?ml$/i;

/**
 * Scans files (a Map or a list of [rel, abs]) and returns { plainSecrets: [rel], ageKeys: [rel] }.
 * Files over 2 MB and files with a NUL byte (binary) are skipped.
 */
export function scanFiles(entries) {
  const plainSecrets = [];
  const ageKeys = [];
  for (const [rel, abs] of entries) {
    let buf;
    try {
      const st = fs.statSync(abs);
      if (!st.isFile() || st.size > 2 * 1024 * 1024) continue;
      buf = fs.readFileSync(abs);
    } catch {
      continue;
    }
    if (buf.includes(0)) continue;
    const text = buf.toString("utf8");
    if (YAML_FILE.test(rel) && holdsPlainSecret(text)) plainSecrets.push(rel);
    if (holdsAgeKey(text)) ageKeys.push(rel);
  }
  return { plainSecrets, ageKeys };
}

/** An age public key: age1 and 58 bech32 characters. */
export function isAgeRecipient(s) {
  return typeof s === "string" && /^age1[02-9ac-hj-np-z]{58}$/.test(s);
}

/** The age recipients of a parsed .sops.yaml (every creation rule; a rule may list several, comma separated). */
export function sopsRecipients(sopsConfig) {
  const out = [];
  for (const rule of sopsConfig?.creation_rules ?? []) {
    const age = rule?.age;
    const list = Array.isArray(age) ? age : typeof age === "string" ? age.split(",") : [];
    for (const r of list) if (String(r).trim()) out.push(String(r).trim());
  }
  return out;
}

/**
 * What a SOPS-encrypted Secret shows in clear. Never returns a value, only key names.
 * { hasSops, name, nameReadable, keys, valuesEncrypted, recipients, recipientMatches }
 */
export function sopsReport(doc, expectedRecipients = []) {
  const name = doc?.metadata?.name;
  const keys = [];
  const values = [];
  for (const field of ["data", "stringData"]) {
    const m = doc?.[field];
    if (m && typeof m === "object") for (const [k, v] of Object.entries(m)) { keys.push(k); values.push(v); }
  }
  const recipients = (doc?.sops?.age ?? []).map((a) => a?.recipient).filter(Boolean);
  return {
    hasSops: Boolean(doc?.sops && typeof doc.sops === "object"),
    name,
    nameReadable: typeof name === "string" && !name.startsWith("ENC["),
    keys: keys.sort(),
    valuesEncrypted: values.length > 0 && values.every((v) => typeof v === "string" && v.startsWith("ENC[")),
    recipients,
    recipientMatches: expectedRecipients.length > 0 && expectedRecipients.every((r) => recipients.includes(r)),
  };
}

// ---------------------------------------------------------------------------
// Part 3: requests and limits

/** True when every container and init container sets CPU and memory requests and limits. */
export function allContainersSized(podSpec) {
  const all = [...(podSpec?.containers ?? []), ...(podSpec?.initContainers ?? [])];
  return all.length > 0 && all.every((c) => {
    const r = c?.resources ?? {};
    return Boolean(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory);
  });
}

// ---------------------------------------------------------------------------
// Part 4: helm-unittest output and a small JSON Schema check

const ANSI = /\u001b\[[0-9;]*m/g;

/**
 * Reads helm-unittest's summary lines ("Test Suites: 1 failed, 1 passed, 2 total" and "Tests: ...").
 * Returns { suites: {passed, failed, total}, tests: {passed, failed, total} }; a missing line gives nulls.
 */
export function parseUnittest(text) {
  const clean = String(text).replace(ANSI, "");
  const line = (label) => {
    const m = clean.match(new RegExp(`^\\s*${label}:\\s*(.+)$`, "m"));
    if (!m) return { passed: null, failed: null, total: null };
    const n = (word) => {
      const x = m[1].match(new RegExp(`(\\d+)\\s+${word}`));
      return x ? Number(x[1]) : 0;
    };
    return { passed: n("passed"), failed: n("failed"), total: n("total") };
  };
  return { suites: line("Test Suites"), tests: line("Tests") };
}

function typeOk(type, v) {
  switch (type) {
    case "object": return v !== null && typeof v === "object" && !Array.isArray(v);
    case "array": return Array.isArray(v);
    case "string": return typeof v === "string";
    case "integer": return Number.isInteger(v);
    case "number": return typeof v === "number";
    case "boolean": return typeof v === "boolean";
    case "null": return v === null;
    default: return true;
  }
}

/**
 * Checks a value against the part of JSON Schema that values.schema.json files here use:
 * type, required, properties, additionalProperties: false, minimum, maximum, enum, const, not.
 * Returns a list of errors in Helm's shape ("at '/replicaCount': minimum: got 0, want 1"); empty means valid.
 * It is a files-only stand-in for Helm's check, not a full validator.
 */
export function validateSchema(schema, value, at = "") {
  const errs = [];
  if (!schema || typeof schema !== "object") return errs;
  const where = `at '${at || "/"}'`;
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => typeOk(t, value))) return [`${where}: got ${Array.isArray(value) ? "array" : value === null ? "null" : typeof value}, want ${types.join(" or ")}`];
  }
  if (Object.hasOwn(schema, "const") && JSON.stringify(schema.const) !== JSON.stringify(value)) errs.push(`${where}: value must be ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.some((e) => JSON.stringify(e) === JSON.stringify(value))) errs.push(`${where}: value must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(", ")}`);
  if (typeof value === "number") {
    if (typeof schema.minimum === "number" && value < schema.minimum) errs.push(`${where}: minimum: got ${value}, want ${schema.minimum}`);
    if (typeof schema.maximum === "number" && value > schema.maximum) errs.push(`${where}: maximum: got ${value}, want ${schema.maximum}`);
  }
  if (schema.not && validateSchema(schema.not, value, at).length === 0) errs.push(`${where}: 'not' failed`);
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const k of schema.required ?? []) if (!Object.hasOwn(value, k)) errs.push(`${where}: missing property '${k}'`);
    for (const [k, sub] of Object.entries(schema.properties ?? {})) {
      if (Object.hasOwn(value, k)) errs.push(...validateSchema(sub, value[k], `${at}/${k}`));
    }
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) if (!Object.hasOwn(schema.properties ?? {}, k)) errs.push(`${where}: additional property '${k}' not allowed`);
    }
  }
  return errs;
}

/** A deep copy of obj with a dotted path set, the way --set image.tag=latest does. */
export function withSet(obj, dotted, value) {
  const copy = structuredClone(obj ?? {});
  const keys = dotted.split(".");
  let cur = copy;
  for (const k of keys.slice(0, -1)) {
    if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k];
  }
  cur[keys.at(-1)] = value;
  return copy;
}

/**
 * The text under each "## Heading" of a Markdown file, HTML comments removed and trimmed.
 * Returns a Map heading -> text.
 */
export function sections(markdown) {
  const out = new Map();
  let current = null;
  const text = String(markdown).replace(/<!--[\s\S]*?-->/g, "");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) { current = m[1]; out.set(current, ""); continue; }
    if (current) out.set(current, `${out.get(current)}${line}\n`);
  }
  for (const [k, v] of out) out.set(k, v.trim());
  return out;
}

// ---------------------------------------------------------------------------
// results.md

/** The results.md a run writes: the printed lines in a code block, then the facts. */
export function resultsMarkdown(title, lines, facts, when = new Date()) {
  const factLines = Object.entries(facts).map(([k, v]) => `${k} = ${typeof v === "string" ? JSON.stringify(v) : String(v)}`);
  return [
    `# ${title}`,
    "",
    `Recorded by run.mjs on ${when.toISOString()}.`,
    "",
    "```text",
    ...lines,
    "```",
    "",
    "Facts written to facts.json:",
    "",
    "```text",
    ...factLines,
    "```",
    "",
  ].join("\n");
}

/** A printer that also keeps every line for results.md. */
export function recorder() {
  const lines = [];
  const say = (s = "") => {
    console.log(s);
    lines.push(String(s));
  };
  return { say, lines };
}

/** The tag of an image reference ("quay.io/argoproj/argocd:v3.6.1" -> "v3.6.1"), without a digest. */
export function imageTag(ref) {
  if (typeof ref !== "string" || !ref) return null;
  const noDigest = ref.split("@")[0];
  const slash = noDigest.lastIndexOf("/");
  const colon = noDigest.lastIndexOf(":");
  return colon > slash ? noDigest.slice(colon + 1) : null;
}

/** Reads one key of a prediction.json. Returns { exists, value }. */
export function readPrediction(file, key) {
  if (!fs.existsSync(file)) return { exists: false, value: undefined };
  const obj = JSON.parse(fs.readFileSync(file, "utf8"));
  return { exists: true, value: obj?.[key] };
}
