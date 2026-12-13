// Challenge 4, part 2: builds both overlays with kubectl kustomize (local, no cluster) and
// checks what they produce, then checks the c4.p2 facts.
//
//   node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import { build, find, hashed, referencedNames } from "../tools/config.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const facts = readFacts();
const HASH = hashed("daftar-config");

function overlay(name) {
  const { docs } = build(path.join(here, "overlays", name));
  const cm = find(docs, "ConfigMap", "daftar-config");
  const deploy = find(docs, "Deployment", "daftar-api");
  assert.ok(cm, `the ${name} build has no ConfigMap daftar-config`);
  assert.ok(deploy, `the ${name} build has no Deployment daftar-api`);
  return { cm, deploy, config: JSON.parse(cm.data?.["config.json"] ?? "null") };
}

function hashedAndUsed(name, { cm, deploy }) {
  assert.match(cm.metadata.name, HASH, `the ${name} build has a ConfigMap called ${cm.metadata.name}, with no hash suffix: nothing generated it. Use a configMapGenerator in the base`);
  const used = referencedNames(deploy).configMaps;
  assert.ok(used.length > 0 && used.every((n) => n === cm.metadata.name), `the ${name} Deployment refers to ${used.join(", ")}, not ${cm.metadata.name}`);
}

test("the base generates daftar-config instead of listing configmap.yaml", () => {
  const k = readYaml(path.join(here, "base", "kustomization.yaml"));
  assert.ok(!(k.resources ?? []).includes("configmap.yaml"), "base/kustomization.yaml still lists configmap.yaml under resources: a plain ConfigMap does not roll the Pods when it changes");
  assert.ok((k.configMapGenerator ?? []).some((g) => g.name === "daftar-config"), "base/kustomization.yaml has no configMapGenerator named daftar-config");
});

test("no overlay holds a copy of deployment.yaml", () => {
  const found = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === "deployment.yaml") found.push(path.relative(here, p));
    }
  };
  walk(path.join(here, "overlays"));
  assert.deepEqual(found, [], `${found.join(", ")}: a copied Deployment is the duplicate this part removes. Patch the base instead`);
});

test("dev builds 1 replica with LOG_LEVEL debug and the dev config.json", () => {
  const dev = overlay("dev");
  assert.equal(dev.deploy.spec.replicas, 1, `dev has replicas: ${dev.deploy.spec.replicas}`);
  assert.equal(dev.cm.data?.LOG_LEVEL, "debug", `dev builds LOG_LEVEL: ${dev.cm.data?.LOG_LEVEL}; the dev generator should merge LOG_LEVEL=debug`);
  assert.equal(dev.config?.greeting, "Kapra dev", "dev should use overlays/dev/config.json (greeting Kapra dev)");
  hashedAndUsed("dev", dev);
});

test("prod builds 3 replicas with LOG_LEVEL warn and pageSize 50", () => {
  const prod = overlay("prod");
  assert.equal(prod.deploy.spec.replicas, 3, `prod builds replicas: ${prod.deploy.spec.replicas}; add replicas.yaml under patches`);
  assert.equal(prod.cm.data?.LOG_LEVEL, "warn", `prod builds LOG_LEVEL: ${prod.cm.data?.LOG_LEVEL}; prod runs at warn`);
  assert.equal(prod.config?.pageSize, 50, "prod should use overlays/prod/config.json (pageSize 50)");
  hashedAndUsed("prod", prod);
});

test("the facts show both environments and a rollout on change", () => {
  assert.ok("c4.p2.dev_ready_replicas" in facts, "no c4.p2 facts yet: run node challenges/challenge-4-configuration/part-2-two-overlays/run.mjs");
  assert.equal(facts["c4.p2.dev_ready_replicas"], 1, "dev should have 1 ready replica");
  assert.equal(facts["c4.p2.prod_ready_replicas"], 3, "prod should have 3 ready replicas");
  assert.equal(facts["c4.p2.dev_log_level"], "debug", "dev should run at debug");
  assert.equal(facts["c4.p2.prod_log_level"], "warn", "prod should run at warn");
  assert.equal(facts["c4.p2.configmap_hashed"], true, "the dev template should use a hashed ConfigMap name");
  assert.equal(facts["c4.p2.rollout_on_change"], true, "a changed literal should make a new ReplicaSet");
  assert.ok(facts["c4.p2.generated_configmaps_count"] >= 2, "the old ConfigMap should still be there next to the new one");
});
