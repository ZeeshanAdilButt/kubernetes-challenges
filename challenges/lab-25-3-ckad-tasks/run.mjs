// Lab 25.3: timed CKAD style tasks. The clock, shared by start.mjs and finish.mjs.
//
//   node challenges/lab-25-3-ckad-tasks/run.mjs           shows the clock and the tasks passed so far
//   node challenges/lab-25-3-ckad-tasks/start.mjs         prepares the cluster and starts the clock
//   node challenges/lab-25-3-ckad-tasks/finish.mjs        runs the test, stops the clock, writes the facts
//
// Every script runs the context guard first (kind-kc-c25 only). The time limit is 40 minutes;
// it is recorded, never enforced. run.mjs on its own writes nothing.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard } from "../../toolkit/kube.js";

export const LAB = "25.3";
export const MODULE = 25;
export const TASKS = 6;
export const LIMIT_MINUTES = 40;
export const here = path.dirname(fileURLToPath(import.meta.url));
export const STARTED = path.join(here, ".started");

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** The start time in .started, or null. */
export function startedAt() {
  try {
    const t = Date.parse(fs.readFileSync(STARTED, "utf8").trim());
    return Number.isNaN(t) ? null : t;
  } catch {
    return null;
  }
}

/** Whole minutes, rounded up, from the start to `end`. */
export function minutesUp(start, end = Date.now()) {
  return Math.max(0, Math.ceil((end - start) / 60000));
}

/** The task numbers that passed, from node --test's TAP output: lines "ok N - task K: ...". */
export function passedTasks(tap) {
  const passed = new Set();
  for (const line of String(tap).split("\n")) {
    const m = line.match(/^ok \d+ - task (\d+):/);
    if (m && !/# SKIP/.test(line)) passed.add(Number(m[1]));
  }
  return [...passed].sort((a, b) => a - b);
}

/** Runs this lab's test.mjs against the live cluster and returns { passed, end, output }. */
export function runTests(file = path.join(here, "test.mjs")) {
  const env = { ...process.env };
  delete env.KC_STATIC_ONLY;
  delete env.KC_LAB_DIR;
  const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", file], { encoding: "utf8", env });
  return { passed: passedTasks(r.stdout), end: Date.now(), output: `${r.stdout}${r.stderr}` };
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
  const t = startedAt();
  if (t === null) {
    console.log("the clock has not started: node challenges/lab-25-3-ckad-tasks/start.mjs");
  } else {
    const { passed } = runTests();
    console.log(`${passed.length} of ${TASKS} tasks pass after ${minutesUp(t)} minutes (limit ${LIMIT_MINUTES}); finish.mjs records the time`);
  }
}
