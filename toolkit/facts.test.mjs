// Tests for toolkit/facts.js: merging, prefixes and the command line. No cluster needed.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, beforeEach, test } from "node:test";
import { factsWithPrefix, formatFacts, isFactName, mergeFacts, readFacts, writeFacts } from "./facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-facts-test-"));
const file = path.join(dir, "facts.json");
const saved = process.env.KC_FACTS_FILE;

beforeEach(() => {
  process.env.KC_FACTS_FILE = file;
  fs.rmSync(file, { force: true });
});

after(() => {
  if (saved === undefined) delete process.env.KC_FACTS_FILE;
  else process.env.KC_FACTS_FILE = saved;
  fs.rmSync(dir, { recursive: true, force: true });
});

test("readFacts is empty before the first write", () => {
  assert.deepEqual(readFacts(), {});
});

test("writeFacts merges and keeps every other fact", () => {
  writeFacts({ "c0.p1.node_major": 24, "c0.p1.failed_checks": 1 });
  writeFacts({ "c0.p1.failed_checks": 0, "c5.p1.failed_requests": 12 });
  assert.deepEqual(readFacts(), { "c0.p1.failed_checks": 0, "c0.p1.node_major": 24, "c5.p1.failed_requests": 12 });
  const text = fs.readFileSync(file, "utf8");
  assert.ok(text.endsWith("\n"));
  assert.ok(text.indexOf("c0.p1.failed_checks") < text.indexOf("c0.p1.node_major"), "sorted by name");
});

test("undefined removes a fact; arrays and strings survive", () => {
  writeFacts({ "c1.p2.recover_runs_s": [361, 358, 370], "c1.p2.stopped_node": "kc-c1-worker", "c1.p2.runs": 3 });
  writeFacts({ "c1.p2.runs": undefined });
  assert.deepEqual(readFacts(), { "c1.p2.recover_runs_s": [361, 358, 370], "c1.p2.stopped_node": "kc-c1-worker" });
});

test("bad names are refused, lab names are accepted", () => {
  assert.throws(() => writeFacts({ recover_s: 3 }), /not a fact name/);
  assert.throws(() => writeFacts({ "c5.failed": 3 }), /not a fact name/);
  assert.ok(isFactName("l23.2.denied_count"));
  assert.ok(isFactName("l22.3.measured.cpu_m"));
  assert.ok(isFactName("c14.p3.node.first_failure_s"));
});

test("a broken facts.json is reported, not overwritten", () => {
  fs.writeFileSync(file, "{ not json");
  assert.throws(() => readFacts(), /not valid JSON/);
  assert.throws(() => writeFacts({ "c0.p1.node_major": 24 }), /not valid JSON/);
  assert.equal(fs.readFileSync(file, "utf8"), "{ not json");
});

test("mergeFacts is pure", () => {
  const a = { "c1.p1.x": 1 };
  const m = mergeFacts(a, { "c1.p1.y": 2 });
  assert.deepEqual(a, { "c1.p1.x": 1 });
  assert.deepEqual(m, { "c1.p1.x": 1, "c1.p1.y": 2 });
});

test("prefixes match whole name segments", () => {
  const f = { "c1.p1.a": 1, "c1.p2.b": 2, "c10.p1.c": 3, "c15.p1.d": 4, "c15.p3.e": 5 };
  assert.deepEqual(Object.keys(factsWithPrefix(f, "c1")), ["c1.p1.a", "c1.p2.b"]);
  assert.deepEqual(Object.keys(factsWithPrefix(f, "c1.p1")), ["c1.p1.a"]);
  assert.deepEqual(Object.keys(factsWithPrefix(f, "c15")), ["c15.p1.d", "c15.p3.e"]);
  assert.deepEqual(Object.keys(factsWithPrefix(f, "c15.")), ["c15.p1.d", "c15.p3.e"]);
});

test("formatFacts prints one aligned line per fact", () => {
  assert.equal(formatFacts({ "c5.p1.failed_requests": 0, "c5.p1.versions": ["1.0.1"], "c5.p1.ok": true }), [
    "c5.p1.failed_requests = 0",
    'c5.p1.versions        = ["1.0.1"]',
    "c5.p1.ok              = true",
  ].join("\n"));
});

test("node toolkit/facts.js <prefix> prints the facts with that prefix", () => {
  writeFacts({ "c5.p1.failed_requests": 7, "c5.p2.failed_requests": 0, "c6.p1.oom": true });
  const run = (args) => spawnSync(process.execPath, [path.join(here, "facts.js"), ...args], { encoding: "utf8", env: { ...process.env, KC_FACTS_FILE: file } });
  const r = run(["c5.p1"]);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, "c5.p1.failed_requests = 7\n");
  const all = run([]);
  assert.equal(all.stdout.trim().split("\n").length, 3);
  const none = run(["c9"]);
  assert.equal(none.status, 1);
  assert.match(none.stdout, /no facts named c9/);
});
