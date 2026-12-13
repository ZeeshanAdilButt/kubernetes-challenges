// tools/make-starter.mjs: builds the learner template from the reference tree.
// Node 24 ESM, no dependencies.
//
//   node tools/make-starter.mjs [destination]
//
// Copies this repository (the folder above tools/) to the destination, default ../challenges
// next to it, leaving out:
//   - every folder named reference/ (the fixed files),
//   - facts.json at the root (the reference run's numbers),
//   - NOTES.md at the root (the build notes of the reference tree),
//   - .git and node_modules.
// The destination is replaced. To be safe it must be empty, missing, or an earlier starter
// (a folder with toolkit/kube.js and no reference/ folder anywhere), and it must not be
// inside this tree.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SOURCE = path.resolve(here, "..");

const SKIP_DIRS = new Set(["reference", ".git", "node_modules"]);
const SKIP_ROOT_FILES = new Set(["facts.json", "NOTES.md"]);

/** True when a path (relative to the source root) is left out of the starter. */
export function skipped(rel, isDir) {
  const parts = rel.split(path.sep);
  if (parts.some((p, i) => SKIP_DIRS.has(p) && (isDir || i < parts.length - 1))) return true;
  if (!isDir && parts.length === 1 && SKIP_ROOT_FILES.has(parts[0])) return true;
  // Build notes of each challenge (what the reference run checked) stay in the reference repository.
  if (!isDir && parts.at(-1) === "CHECKS.md") return true;
  return false;
}

function hasReferenceFolder(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name === ".git" || e.name === "node_modules") continue;
    if (e.name === "reference") return true;
    if (hasReferenceFolder(path.join(dir, e.name))) return true;
  }
  return false;
}

/** Throws unless dest may be replaced. */
export function checkDestination(source, dest) {
  const rel = path.relative(source, dest);
  if (rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))) throw new Error(`the destination ${dest} is inside the reference tree`);
  if (!fs.existsSync(dest)) return "new";
  const entries = fs.readdirSync(dest);
  if (entries.length === 0) return "empty";
  if (fs.existsSync(path.join(dest, "toolkit", "kube.js")) && !hasReferenceFolder(dest)) return "earlier starter";
  throw new Error(`${dest} is not empty and does not look like an earlier starter; refusing to replace it`);
}

/** Copies source to dest without the skipped paths. Returns the number of files copied. */
export function copyTree(source, dest) {
  let files = 0;
  const walk = (rel) => {
    const from = path.join(source, rel);
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const childRel = rel ? path.join(rel, e.name) : e.name;
      if (skipped(childRel, e.isDirectory())) continue;
      const to = path.join(dest, childRel);
      if (e.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        walk(childRel);
      } else if (e.isFile()) {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(path.join(source, childRel), to);
        fs.chmodSync(to, fs.statSync(path.join(source, childRel)).mode);
        files += 1;
      }
    }
  };
  fs.mkdirSync(dest, { recursive: true });
  walk("");
  return files;
}

/**
 * Challenge 10's rule: every case file in a cases/ folder of challenge-10-... differs from its
 * fixed copy in reference/cases/ in exactly one line. (Other cases/ folders, such as lab 23.3's,
 * may have faults of several lines and are not checked.) Returns the problems found.
 */
export function checkOneLineCases(source) {
  const problems = [];
  const walkDirs = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name === ".git" || e.name === "node_modules") continue;
      const p = path.join(dir, e.name);
      const inChallenge10 = path.relative(source, dir).split(path.sep).some((x) => x.startsWith("challenge-10-"));
      if (e.name === "cases" && inChallenge10 && fs.existsSync(path.join(dir, "reference", "cases"))) {
        for (const f of fs.readdirSync(p).filter((x) => x.endsWith(".yaml")).sort()) {
          const relName = path.relative(source, path.join(p, f));
          const fixed = path.join(dir, "reference", "cases", f);
          if (!fs.existsSync(fixed)) {
            problems.push(`${relName}: no reference/cases/${f}`);
            continue;
          }
          const a = fs.readFileSync(path.join(p, f), "utf8").split(/\r?\n/);
          const b = fs.readFileSync(fixed, "utf8").split(/\r?\n/);
          const changed = a.length === b.length ? a.filter((l, i) => l !== b[i]).length : -1;
          if (changed !== 1) problems.push(`${relName}: differs from reference/cases/${f} in ${changed === -1 ? "its number of lines" : `${changed} lines`}, not exactly one`);
        }
      } else if (e.name !== "reference") {
        walkDirs(p);
      }
    }
  };
  walkDirs(source);
  return problems;
}

export function makeStarter(source = SOURCE, dest = path.resolve(SOURCE, "..", "challenges")) {
  const oneLine = checkOneLineCases(source);
  if (oneLine.length) throw new Error(`a case file is not one line away from its fix:\n  ${oneLine.join("\n  ")}`);
  const kind = checkDestination(source, dest);
  if (kind === "earlier starter") fs.rmSync(dest, { recursive: true, force: true });
  return { files: copyTree(source, dest), replaced: kind === "earlier starter" };
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  const dest = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(SOURCE, "..", "challenges");
  try {
    const { files, replaced } = makeStarter(SOURCE, dest);
    console.log(`make-starter: ${replaced ? "replaced" : "wrote"} ${dest} (${files} files, no reference/ folders, no facts.json)`);
  } catch (err) {
    console.error(`make-starter: ${err.message}`);
    process.exitCode = 1;
  }
}
