// Challenge 13 part 4: your diagnosis, your guess and the facts of run.mjs.
//
//   node --test challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/test.mjs
//
// It reads diagnosis.md, prediction.json and facts.json only; no Helm and no cluster needed.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { prediction } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/run.mjs";
const HEADINGS = ["What Helm said", "What the cluster said", "The cause", "The fix and the proof"];

test("diagnosis.md is written from your own commands", () => {
  const text = fs.readFileSync(path.join(here, "diagnosis.md"), "utf8");
  const msg = "finish diagnosis.md from your own commands";
  assert.ok(!/\bTODO\b/.test(text), `${msg}: a section still says TODO`);
  const parts = text.split(/^## /m).slice(1);
  for (const h of HEADINGS) {
    const sec = parts.find((p) => p.startsWith(h));
    assert.ok(sec, `${msg}: the heading "## ${h}" is missing`);
    assert.ok(sec.split("\n").slice(1).some((l) => l.trim()), `${msg}: "## ${h}" is empty`);
  }
  for (const w of ["helm rollback", "pending-upgrade", "liveness"]) assert.ok(text.toLowerCase().includes(w), `${msg}: it does not mention ${w}`);
});

test("prediction.json holds your guess", () => {
  assert.equal(typeof prediction(here, "wait_catches_liveness_typo"), "boolean", "write your guess in prediction.json and commit it first");
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN}`);
    return facts[key];
  };

  test("case A: a failed render stores nothing", () => {
    assert.notEqual(need("c13.p4.required_upgrade_exit_code"), 0, "the upgrade with managed-db.yaml passed: db.host should be required");
    assert.equal(need("c13.p4.required_message_seen"), true);
    assert.equal(need("c13.p4.revisions_added_by_required_failure"), 0, "the failed render added a revision");
  });

  test("looking first: the diff shows the typo, a dry run stores nothing", () => {
    assert.equal(need("c13.p4.diff_exit_code"), 1, "kubectl diff should exit 1 when it finds differences");
    assert.equal(need("c13.p4.diff_shows_healthz"), true, "the diff did not show /healthz");
    assert.equal(need("c13.p4.dry_run_added_revision"), false, "the server dry run added a revision");
  });

  test("case B: deployed, then crashing, then rolled back", () => {
    assert.equal(need("c13.p4.nowait_status"), "deployed");
    assert.ok(need("c13.p4.crashloop_seen") === true || need("c13.p4.max_restarts") >= 2, "no CrashLoopBackOff and fewer than 2 restarts seen after the bad release");
    assert.equal(need("c13.p4.liveness_event_seen"), true, "no Unhealthy event with Liveness probe failed was seen");
    assert.equal(typeof need("c13.p4.wait_upgrade_exit_code"), "number");
    assert.equal(need("c13.p4.ready_after_rollback"), 2, "the api does not have 2 ready replicas after the rollback");
  });

  test("case C: a pending release, recovered by a rollback", () => {
    assert.equal(need("c13.p4.stuck_status"), "pending-upgrade");
    assert.equal(need("c13.p4.blocked_error_seen"), true, "the upgrade after stuck.mjs did not stop with another operation (install/upgrade/rollback) is in progress");
    assert.equal(need("c13.p4.recovered_by_rollback"), true);
    assert.equal(need("c13.p4.final_status"), "deployed");
  });
});
