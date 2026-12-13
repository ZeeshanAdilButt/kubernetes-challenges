// Challenge 4, part 3: the repository scan for the values in the two db.env files.
// It reports counts only and never prints a value.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const MAX = 1024 * 1024 * 1024;

export function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: MAX });
  if (r.error && r.error.code === "ENOENT") throw new Error("git is not on the PATH");
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** The root of the Git repository that holds `dir`. */
export function repoRoot(dir) {
  const r = git(dir, ["rev-parse", "--show-toplevel"]);
  if (r.code !== 0) throw new Error(`${dir} is not inside a Git repository: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

/**
 * Reads a db.env file: { exists, lines, value, hasCR }. `lines` are the non-empty lines,
 * `value` the text after DB_PASSWORD= on the one DB_PASSWORD line (or null).
 */
export function readDbEnv(file) {
  if (!fs.existsSync(file)) return { exists: false, lines: [], value: null, hasCR: false };
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const pw = lines.filter((l) => l.startsWith("DB_PASSWORD="));
  return { exists: true, lines, value: pw.length === 1 ? pw[0].slice("DB_PASSWORD=".length).replace(/\r$/, "") : null, hasCR: text.includes("\r") };
}

function count(haystack, needle) {
  if (!needle) return 0;
  let n = 0;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + needle.length)) n += 1;
  return n;
}

/**
 * Counts the occurrences of each value and of its base64 form in every text file Git tracks
 * and in `git log --all -p`. Returns { tracked, history, total }.
 */
export function scanRepository(root, values) {
  const needles = values.filter(Boolean).flatMap((v) => [v, Buffer.from(v, "utf8").toString("base64")]);
  let tracked = 0;
  const ls = git(root, ["ls-files", "-z"]);
  if (ls.code !== 0) throw new Error(`git ls-files failed: ${ls.stderr.trim()}`);
  for (const rel of ls.stdout.split("\0").filter(Boolean)) {
    let buf;
    try {
      buf = fs.readFileSync(path.join(root, rel));
    } catch {
      continue; // deleted in the working tree
    }
    if (buf.includes(0)) continue; // not a text file
    const text = buf.toString("utf8");
    for (const n of needles) tracked += count(text, n);
  }
  let history = 0;
  const log = git(root, ["log", "--all", "-p", "--no-color", "--no-ext-diff"]);
  if (log.code === 0) for (const n of needles) history += count(log.stdout, n);
  return { tracked, history, total: tracked + history };
}

/** Tracked YAML files under `dir` (relative to the root) with a line `kind: Secret`. */
export function trackedSecretManifests(root, dir) {
  const ls = git(root, ["ls-files", "-z", "--", dir]);
  const files = ls.stdout.split("\0").filter((f) => /\.ya?ml$/.test(f));
  const line = new RegExp("^\\s*kind:\\s*Secret\\s*$", "m");
  return files.filter((rel) => {
    try {
      return line.test(fs.readFileSync(path.join(root, rel), "utf8"));
    } catch {
      return false;
    }
  });
}
