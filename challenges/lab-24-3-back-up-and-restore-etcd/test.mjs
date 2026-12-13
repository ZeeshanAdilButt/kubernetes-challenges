// Lab 24.3: the checks.
//
//   node --test challenges/lab-24-3-back-up-and-restore-etcd/test.mjs
//
// File checks: findings.md, and no snapshot tracked by Git. Fact checks: what run.mjs wrote after
// your restore. It needs no cluster once the facts exist.
//
// KC_STATIC_ONLY=1 skips the fact checks. KC_LAB_DIR=<folder> reads the files from another
// folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { readFacts } from "../../toolkit/facts.js";
import { LAB, labDir, trackedSnapshots } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "needs a run of run.mjs after the restore on kc-c24 (KC_STATIC_ONLY=1)" } : {};
const P = `l${LAB}`;

function findingLine(text, n) {
  return (text.match(new RegExp(`^${n}\\.\\s.*?:\\s*(.*)$`, "m"))?.[1] ?? "").trim();
}

test("findings.md: five answers, with your numbers and both flags", () => {
  const text = fs.readFileSync(path.join(labDir(), "findings.md"), "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
  assert.match(findingLine(text, 2), /\d/, "findings.md line 2: write your snapshot's revision and number of keys");
  const four = findingLine(text, 4);
  assert.ok(/bump-revision/.test(four) && /mark-compacted/.test(four), "findings.md line 4: say what --bump-revision and --mark-compacted each do");
});

test("no snapshot is tracked by Git", () => {
  const tracked = trackedSnapshots(labDir());
  assert.ok(tracked === null || tracked.length === 0, `a snapshot is tracked by Git: remove it with git rm --cached, it holds every Secret (${(tracked ?? []).join(", ")})`);
});

test("facts: the restore brought kapra back, and the backup is kept safely", live, () => {
  const f = readFacts();
  const wrong = [];
  const need = (name) => {
    const v = f[`${P}.${name}`];
    if (v === undefined) wrong.push(`${P}.${name} is missing: run node challenges/lab-24-3-back-up-and-restore-etcd/run.mjs`);
    return v;
  };
  if (need("namespace_uid_match") === false) wrong.push("kapra was made again, not restored: its UID is new");
  for (const name of ["cleanup_ran", "objects_uid_match", "app_ready", "after_snapshot_gone", "swap_by_hand", "offsite_copy_ok"]) {
    const v = need(name);
    if (v !== undefined && v !== true) wrong.push(`${P}.${name} is ${JSON.stringify(v)}, the goal is true`);
  }
  const digits = need("rv_after_restore_digits");
  if (digits !== undefined && !(digits >= 10)) wrong.push(`${P}.rv_after_restore_digits is ${digits}: restore with --bump-revision 1000000000`);
  const inGit = need("snapshot_in_git");
  if (inGit !== undefined && inGit !== false) wrong.push(`${P}.snapshot_in_git is true: remove the snapshot with git rm --cached`);
  const mode = f[`${P}.offsite_mode`];
  if (!(mode === "600" || mode === null)) wrong.push(`${P}.offsite_mode is ${JSON.stringify(mode)}: chmod 600 ~/kc-c24-backup/kc-c24-before.db`);
  const m = need("minutes");
  if (m !== undefined && !(m > 0)) wrong.push(`${P}.minutes is ${m}: run setup.mjs at the start`);
  assert.deepEqual(wrong, [], wrong.join("\n"));
});
