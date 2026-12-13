// test.mjs: challenge 18 part 3. Run: node --test challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { guard, helmRun, kubectlRun } from "../../../toolkit/kube.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c18" : false;


const RUN = "node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs";
const SECCOMP_MSG = "Seccomp is 0: set RuntimeDefault in hardened.yaml, delete the Pod and apply again";

/** Skips a live check when the cluster is not there (files-only mode, other context, cluster deleted). */
function noCluster(t) {
  if (filesOnly) { t.skip("KC_FILES_ONLY=1: needs the live cluster kind-kc-c18"); return true; }
  try { guard(18, { quiet: true }); } catch { t.skip("the context is not kind-kc-c18 (cluster deleted?): live check skipped"); return true; }
  if (kubectlRun(["get", "--raw", "/readyz", "--request-timeout=3s"]).code !== 0) { t.skip("kind-kc-c18 does not answer: live check skipped"); return true; }
  return false;
}

function fact(facts, name, cmd = RUN) {
  assert.ok(name in facts, `${name} is missing: run ${cmd}`);
  return facts[name];
}

// ---------------------------------------------------------------------------
// Files

test("files: hardened.yaml asks for seccomp RuntimeDefault, not Unconfined", () => {
  const text = fs.readFileSync(file("hardened.yaml"), "utf8");
  assert.ok(!text.includes("Unconfined"), "hardened.yaml still says Unconfined: set seccompProfile type RuntimeDefault, delete the Pod and apply again");
  assert.ok(text.includes("RuntimeDefault"), "hardened.yaml must set seccompProfile type RuntimeDefault");
  const pod = readYaml(file("hardened.yaml"));
  assert.equal(pod.metadata?.name, "runtime-check");
  assert.equal(pod.spec?.securityContext?.seccompProfile?.type, "RuntimeDefault", "set the Pod-level seccompProfile to RuntimeDefault");
  assert.equal(pod.spec?.securityContext?.runAsNonRoot, true, "keep runAsNonRoot: true");
  const c = pod.spec?.containers?.[0];
  assert.equal(c?.securityContext?.allowPrivilegeEscalation, false, "keep allowPrivilegeEscalation: false");
  assert.ok(c?.resources?.requests && c?.resources?.limits, "keep the requests and limits");
});

test("files: findings.md has no blanks left", () => {
  assert.ok(fs.existsSync(file("findings.md")), "findings.md is missing");
  const text = fs.readFileSync(file("findings.md"), "utf8");
  assert.ok(!text.includes("____"), "findings.md still has blanks (____): answer all six lines in your own words");
});

test("files: apparmor-check.yaml asks for AppArmor RuntimeDefault by name", () => {
  const pod = readYaml(path.join(here, "apparmor-check.yaml"));
  assert.equal(pod.spec.containers[0].securityContext.appArmorProfile.type, "RuntimeDefault");
  assert.equal(pod.spec.securityContext.seccompProfile.type, "RuntimeDefault");
});

// ---------------------------------------------------------------------------
// Facts

test("facts: seccomp mode 2 from RuntimeDefault", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(fact(facts, "c18.p3.seccomp_mode"), 2, SECCOMP_MSG);
  assert.equal(fact(facts, "c18.p3.seccomp_profile_type"), "RuntimeDefault", SECCOMP_MSG);
});

test("facts: the AppArmor result is recorded", { skip: needsRun }, () => {
  const facts = readFacts();
  const enabled = fact(facts, "c18.p3.apparmor_enabled");
  assert.ok(["Y", "N", "missing"].includes(enabled), `c18.p3.apparmor_enabled is ${JSON.stringify(enabled)}: it should be Y, N or missing; run ${RUN} again`);
  const outcome = fact(facts, "c18.p3.apparmor_outcome");
  assert.ok(["enforced", "not-admitted", "admitted-but-runtime-refused"].includes(outcome), `apparmor-check gave an outcome the course did not expect (${outcome}): ${facts["c18.p3.apparmor_detail"] ?? ""}. Explain this to a mentor with the Ask a question button`);
  assert.equal(typeof fact(facts, "c18.p3.apparmor_detail"), "string");
});

test("facts: the kernel is recorded", { skip: needsRun }, () => {
  const facts = readFacts();
  const kernel = fact(facts, "c18.p3.kernel");
  assert.ok(typeof kernel === "string" && kernel.length > 0, `c18.p3.kernel is empty: run ${RUN} again`);
  assert.equal(typeof fact(facts, "c18.p3.kernel_at_least_5_8"), "boolean");
});

test("facts: Falco was skipped, or tried, and an alert was found and Falco removed", { skip: needsRun }, () => {
  const facts = readFacts();
  const cmd = `${RUN} --falco-skip, or ${RUN} --falco-install`;
  assert.equal(typeof fact(facts, "c18.p3.falco_tried", cmd), "boolean");
  assert.equal(typeof fact(facts, "c18.p3.falco_ready", cmd), "boolean");
  if (facts["c18.p3.falco_ready"] === true) {
    assert.equal(facts["c18.p3.falco_alert_seen"], true, "Falco was ready but no alert was found: open a shell with kubectl exec -it, type exit, run --falco-check");
    assert.equal(facts["c18.p3.falco_uninstalled"], true, "Falco was not uninstalled: run helm uninstall falco --namespace falco, then --falco-check again");
  } else {
    assert.equal(typeof fact(facts, "c18.p3.falco_error", cmd), "string");
  }
});

// c18.p3.alert_without_tty is recorded by --falco-check, not graded (the rule should not fire without a terminal).

// ---------------------------------------------------------------------------
// Live cluster

test("cluster: no Helm release falco is left in namespace falco", (t) => {
  if (noCluster(t)) return;
  const r = helmRun(["list", "--namespace", "falco", "--short"]);
  if (r.code === 127) { t.skip("helm is not installed: live check skipped"); return; }
  assert.equal(r.code, 0, `helm list failed: ${r.stderr.trim()}`);
  assert.ok(!r.stdout.split("\n").map((s) => s.trim()).includes("falco"), "Falco is still installed: run helm uninstall falco --namespace falco (its probe stays in your Docker host's kernel until then)");
});
