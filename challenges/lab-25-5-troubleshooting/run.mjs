// Lab 25.5: troubleshooting under time. The clocks of both parts, shared by their scripts.
//
//   node challenges/lab-25-5-troubleshooting/run.mjs     shows both clocks and what passes so far
//
// Part 1 (five faults, 30 minutes) and part 2 (a broken scheduler, 15 minutes) each have
// break.mjs (starts the clock), test.mjs and finish.mjs (records the time). Every script runs the
// context guard first (kind-kc-c25 only). Times are recorded, never enforced. run.mjs on its own
// writes nothing.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard } from "../../toolkit/kube.js";

export const LAB = "25.5";
export const MODULE = 25;
export const here = path.dirname(fileURLToPath(import.meta.url));
export const PART1 = path.join(here, "part-1-five-faults");
export const PART2 = path.join(here, "part-2-a-broken-scheduler");
export const LIMITS = { 1: 30, 2: 15 };
export const NODE = "kc-c25-control-plane";

/**
 * The folder with the learner's files for one part: the part folder, or KC_LAB_DIR (the part
 * folder of a copy, used to check the reference). Part 2 reads part 1's evidence.md beside it.
 */
export function partDir(part) {
  if (process.env.KC_LAB_DIR) return path.resolve(process.env.KC_LAB_DIR);
  return part === 1 ? PART1 : PART2;
}

/** The evidence file of part 1, seen from a part folder. */
export function evidenceFile(part) {
  const dir = partDir(part);
  return part === 1 ? path.join(dir, "evidence.md") : path.join(dir, "..", "part-1-five-faults", "evidence.md");
}

/** The text after "fault N:" in evidence.md, or "". */
export function evidenceLine(text, n) {
  return (String(text).match(new RegExp(`^fault ${n}:[ \\t]*(.*)$`, "m"))?.[1] ?? "").trim();
}

/** The start time in a part's .started, or null. */
export function startedAt(dir) {
  try {
    const t = Date.parse(fs.readFileSync(path.join(dir, ".started"), "utf8").trim());
    return Number.isNaN(t) ? null : t;
  } catch {
    return null;
  }
}

export function startClock(dir) {
  const now = new Date().toISOString();
  fs.writeFileSync(path.join(dir, ".started"), `${now}\n`);
  return now;
}

/** Whole minutes, rounded up, from the start to `end`. */
export function minutesUp(start, end = Date.now()) {
  return Math.max(0, Math.ceil((end - start) / 60000));
}

/** The numbers that passed, from node --test's TAP output: lines "ok N - <word> K: ...", skips left out. */
export function passedNumbers(tap, word) {
  const passed = new Set();
  for (const line of String(tap).split("\n")) {
    const m = line.match(new RegExp(`^ok \\d+ - ${word} (\\d+):`));
    if (m && !/# SKIP/.test(line)) passed.add(Number(m[1]));
  }
  return [...passed].sort((a, b) => a - b);
}

/** Runs a part's test.mjs against the live cluster. Returns { tap, code, end }. */
export function runTests(dir) {
  const env = { ...process.env };
  delete env.KC_STATIC_ONLY;
  delete env.KC_LAB_DIR;
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", path.join(dir, "test.mjs")], { encoding: "utf8", env });
  return { tap: `${r.stdout}${r.stderr}`, code: r.status ?? 1, end: Date.now() };
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  guard(MODULE);
  for (const [part, dir] of [[1, PART1], [2, PART2]]) {
    const t = startedAt(dir);
    if (t === null) {
      console.log(`part ${part}: not started (node challenges/lab-25-5-troubleshooting/${path.basename(dir)}/break.mjs)`);
      continue;
    }
    const r = runTests(dir);
    const what = part === 1 ? `${passedNumbers(r.tap, "fault").length} of 5 faults fixed` : `scheduler ${r.code === 0 ? "fixed" : "not fixed yet"}`;
    console.log(`part ${part}: ${what} after ${minutesUp(t)} minutes (limit ${LIMITS[part]})`);
  }
}
