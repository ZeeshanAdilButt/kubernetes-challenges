// Challenge 0, part 1: checks the c0.p1 facts that toolkit/check-setup.mjs writes.
// Reads facts.json only, so it needs no cluster and no guard.
//
//   node --test challenges/challenge-0-setup/part-1-check-your-tools/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFacts } from "../../../toolkit/facts.js";

const NAMES = [
  "c0.p1.node_major",
  "c0.p1.docker_engine_version",
  "c0.p1.cgroup_version",
  "c0.p1.kind_version",
  "c0.p1.kubectl_client_version",
  "c0.p1.docker_mem_total_mb",
  "c0.p1.disk_free_gb",
  "c0.p1.failed_checks",
];
const NEXT = "run node toolkit/check-setup.mjs";
const facts = readFacts();

test("the setup check wrote its eight c0.p1 facts", () => {
  const missing = NAMES.filter((n) => !(n in facts));
  assert.deepEqual(missing, [], `facts.json has no ${missing.join(", ")}: ${NEXT}`);
});

test("no check said FAIL", () => {
  const n = facts["c0.p1.failed_checks"];
  assert.equal(typeof n, "number", `c0.p1.failed_checks is missing: ${NEXT}`);
  assert.equal(n, 0, `${n} check${n === 1 ? "" : "s"} said FAIL: fix the FAIL lines, then ${NEXT}`);
});

test("kind is v0.33.0", () => {
  const v = facts["c0.p1.kind_version"];
  assert.equal(v, "v0.33.0", v ? `kind is ${v}: install v0.33.0 (chapter 2.3), then ${NEXT}` : `no kind version recorded: install kind v0.33.0, then ${NEXT}`);
});

test("kubectl is 1.36, 1.37 or 1.38", () => {
  const v = facts["c0.p1.kubectl_client_version"];
  const m = typeof v === "string" ? v.match(/^v?1\.(\d+)\./) : null;
  const minor = m ? Number(m[1]) : null;
  assert.ok(minor !== null && minor >= 36 && minor <= 38, v ? `kubectl is ${v}: install v1.37.2 (chapter 2.3), then ${NEXT}` : `no kubectl version recorded: install kubectl v1.37.2, then ${NEXT}`);
});

test("Docker uses cgroup version 2", () => {
  const v = facts["c0.p1.cgroup_version"];
  assert.equal(v, 2, v === undefined ? `no cgroup version recorded: ${NEXT}` : `Docker reports cgroup version ${v}: take the Codespace path, then ${NEXT}`);
});
