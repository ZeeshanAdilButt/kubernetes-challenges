// Lab 26.2, chapter 26.3: the shape of your self-score in MOCK.md. It reads no cluster.
//
//   node --test challenges/lab-26-2-design-proof/test-mock.mjs
//
// It checks the shape, not the levels: the mentor's score is the one that counts, and the mentor
// column may stay TODO. KC_LAB_DIR=<folder> reads MOCK.md from another folder (used to check the
// reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { labDir } from "./run.mjs";

export const LINES = ["Requirements and numbers", "Design and trade-offs", "Proof on a cluster", "Failure and recovery", "Communication"];

const text = () => fs.readFileSync(path.join(labDir(), "MOCK.md"), "utf8");

/** The table rows of MOCK.md as { line, level, evidence, mentor }. */
export function rows(md) {
  const out = {};
  for (const l of md.split("\n")) {
    const cells = l.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length >= 4 && LINES.includes(cells[0])) out[cells[0]] = { level: cells[1], evidence: cells[2], mentor: cells[3] };
  }
  return out;
}

test("five rubric rows with a level from 0 to 3", () => {
  const r = rows(text());
  for (const line of LINES) {
    assert.ok(r[line], `MOCK.md: the row ${line} is missing`);
    assert.match(r[line].level, /^[0-3]$/, `MOCK.md: the level of ${line} is not a number from 0 to 3; write only 0, 1, 2 or 3`);
  }
});

test("every row has evidence", () => {
  const r = rows(text());
  for (const line of LINES) assert.ok(r[line] && r[line].evidence && !/^TODO$/i.test(r[line].evidence), `MOCK.md: write the minute in the recording that shows ${line}`);
});

test("the recording line has a link or a reason", () => {
  const line = (text().match(/^Recording:[ \t]*(.*)$/m)?.[1] ?? "").trim();
  assert.ok(line && !/^TODO$/i.test(line), "MOCK.md: the recording line is empty: paste a link, or write not recorded and the reason");
  const ok = /^https?:\/\/\S+/.test(line) || /^not recorded\W+\w+/i.test(line);
  assert.ok(ok, "MOCK.md: the recording line needs a URL, or the words not recorded with a reason");
});

test("three changes are listed", () => {
  const i = text().indexOf("## Three things I will change");
  assert.ok(i !== -1, "MOCK.md: the heading ## Three things I will change is missing");
  const items = text().slice(i).split("\n").filter((l) => /^\s*\d+\.\s+\S/.test(l));
  assert.ok(items.length >= 3, `MOCK.md: list three numbered changes (found ${items.length})`);
});
