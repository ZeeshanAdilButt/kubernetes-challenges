// Challenge 4, part 1: checks deployment.yaml (no cluster needed) and the c4.p1 facts.
//
//   node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const text = fs.readFileSync(path.join(here, "deployment.yaml"), "utf8");
const deploy = parse(text);
const container = deploy?.spec?.template?.spec?.containers?.[0] ?? {};
const facts = readFacts();
// The 1-based line of the first match of `re`, searching from the first match of `after`.
const lineOf = (re, after = /^/) => {
  const lines = text.split("\n");
  const start = Math.max(0, lines.findIndex((l) => after.test(l)));
  return lines.findIndex((l, i) => i >= start && re.test(l)) + 1;
};

test("LOG_LEVEL is read from the ConfigMap", () => {
  const env = (container.env ?? []).find((e) => e.name === "LOG_LEVEL");
  assert.ok(env, "deployment.yaml sets no LOG_LEVEL in env: read it with valueFrom and configMapKeyRef (envFrom is not what this part asks for)");
  if (env.value !== undefined) {
    const n = lineOf(/^\s*value:/, /name:\s*LOG_LEVEL/);
    assert.fail(`deployment.yaml line ${n} sets LOG_LEVEL with a literal value, ${env.value}. Use valueFrom and configMapKeyRef.`);
  }
  const ref = env.valueFrom?.configMapKeyRef;
  assert.ok(ref, "LOG_LEVEL has no valueFrom.configMapKeyRef");
  assert.equal(ref.name, "daftar-config", "configMapKeyRef should name the ConfigMap daftar-config");
  assert.equal(ref.key, "LOG_LEVEL", "configMapKeyRef should take the key LOG_LEVEL");
});

test("config.json is mounted as a folder, without subPath", () => {
  const mounts = container.volumeMounts ?? [];
  const withSub = mounts.find((m) => m.subPath !== undefined);
  if (withSub) {
    const n = lineOf(/^\s*subPath:/);
    assert.fail(`deployment.yaml line ${n} mounts ${withSub.subPath} with subPath. A subPath mount never gets updates.`);
  }
  const m = mounts.find((x) => x.mountPath === "/etc/daftar");
  assert.ok(m, `mount the volume at the folder /etc/daftar (found ${mounts.map((x) => x.mountPath).join(", ") || "no mount"})`);
  const vol = (deploy?.spec?.template?.spec?.volumes ?? []).find((v) => v.name === m.name);
  assert.equal(vol?.configMap?.name, "daftar-config", `the volume ${m.name} should come from the ConfigMap daftar-config`);
});

test("facts for c4.p1 exist", () => {
  const names = ["env_from_configmap", "subpath_used", "initial_log_level", "file_update_s", "env_log_level_before_restart", "env_log_level_after_restart"].map((n) => `c4.p1.${n}`);
  const missing = names.filter((n) => !(n in facts));
  assert.deepEqual(missing, [], "run.mjs has not written c4.p1 yet. Run it after you fix deployment.yaml.");
});

test("the file changed in the running Pod, the variable only after a restart", () => {
  assert.equal(facts["c4.p1.initial_log_level"], "info", `the Pod started with LOG_LEVEL=${facts["c4.p1.initial_log_level"]}: it should read info from the ConfigMap. Fix deployment.yaml and run run.mjs again`);
  const s = facts["c4.p1.file_update_s"];
  assert.ok(typeof s === "number" && s > 0 && s <= 180, s === -1 ? "c4.p1.file_update_s is -1: the file never changed. Look for subPath, and mount the folder /etc/daftar" : `c4.p1.file_update_s is ${s}: run run.mjs again`);
  assert.equal(facts["c4.p1.env_log_level_before_restart"], "info", "before the restart the running Pod should still report info");
  assert.equal(facts["c4.p1.env_log_level_after_restart"], "warn", "after the restart the new Pod should report warn");
});
