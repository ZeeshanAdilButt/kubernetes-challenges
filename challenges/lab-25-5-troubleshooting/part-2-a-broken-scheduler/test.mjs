// Lab 25.5 part 2: the checks.
//
//   node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
//
// The evidence test reads the fault 6 line in part 1's evidence.md. The live tests read the
// cluster after the context guard (kind-kc-c25 only) and the scheduler's static Pod file inside
// kc-c25-control-plane (docker exec into that node only).
//
// KC_STATIC_ONLY=1 skips the live tests. KC_LAB_DIR=<folder> is this part's folder in a copy
// (used to check the reference answer); part 1's evidence.md is read beside it.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { dockerExec, guard, kubectlRun } from "../../../toolkit/kube.js";
import { MODULE, NODE, evidenceFile, evidenceLine, partDir } from "../run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c25 after break.mjs (KC_STATIC_ONLY=1)" } : {};

test("evidence.md: the fault 6 line names the cause", () => {
  const f = evidenceFile(2);
  const line = evidenceLine(fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "", 6);
  assert.ok(line.length > 0, "part 1's evidence.md has no fault 6: line: add one");
  assert.match(line, /kubeconfig|scheduler\.conf|manifest/i, "the fault 6 line does not name what was wrong in the scheduler's static Pod file");
});

test("scheduler 1: fixed by you, not by reset.mjs", live, () => {
  assert.ok(!fs.existsSync(path.join(partDir(2), ".reset-used")), "restored by reset.mjs: run break.mjs again to try once more");
});

test("scheduler 2: the static Pod file names scheduler.conf again", live, () => {
  guard(MODULE, { quiet: true });
  const text = dockerExec(NODE, ["cat", "/etc/kubernetes/manifests/kube-scheduler.yaml"]).stdout;
  assert.ok(text.includes("--kubeconfig=/etc/kubernetes/scheduler.conf"), "the scheduler's file does not hold --kubeconfig=/etc/kubernetes/scheduler.conf");
  assert.ok(!text.includes("scheduler-old.conf"), "the scheduler's file still names scheduler-old.conf");
});

test("scheduler 3: the scheduler runs, and canary has its Pod", live, () => {
  guard(MODULE, { quiet: true });
  const r = kubectlRun(["get", "pod", `kube-scheduler-${NODE}`, "-n", "kube-system", "-o", "json"]);
  assert.equal(r.code, 0, "no kube-scheduler Pod in kube-system yet: wait 20 seconds for the kubelet");
  assert.ok((JSON.parse(r.stdout).status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"), "the kube-scheduler Pod is not Ready");
  const d = kubectlRun(["get", "deployment", "canary", "-n", "shop", "-o", "jsonpath={.status.readyReplicas}"]);
  assert.equal(d.stdout.trim(), "1", "canary in shop does not have 1 ready Pod yet");
});
