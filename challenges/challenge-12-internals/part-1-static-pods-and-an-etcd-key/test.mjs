// Challenge 12 part 1: your findings and the facts run.mjs recorded.
//
//   node --test challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs
//
// It reads findings.md and facts.json only, so it passes after the cluster is deleted.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/run.mjs";

test("findings.md is filled in", () => {
  const text = fs.readFileSync(path.join(here, "findings.md"), "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
  const numbered = text.split(/\r?\n/).filter((l) => /^\s*\d+\.\s+\S/.test(l));
  assert.ok(numbered.length >= 7, `findings.md has ${numbered.length} numbered lines; keep all seven`);
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN} first`);
    return facts[key];
  };

  test("four static Pod files, and only the API server names etcd", () => {
    assert.equal(need("c12.p1.static_pod_files"), 4, "c12.p1.static_pod_files is not 4: a kind control plane has four static Pods");
    assert.equal(need("c12.p1.etcd_servers_files"), "kube-apiserver.yaml", "c12.p1.etcd_servers_files is not kube-apiserver.yaml");
    assert.ok(need("c12.p1.mirror_pods") >= 4, "c12.p1.mirror_pods is below 4");
  });

  test("the mirror Pod came back and the container did not change", () => {
    assert.equal(need("c12.p1.mirror_recreated"), true, "the scheduler's mirror Pod did not come back within 60 s");
    assert.equal(need("c12.p1.scheduler_container_unchanged"), true, "the scheduler's container changed: only the mirror Pod should have been deleted");
  });

  test("your ConfigMap, read from etcd", () => {
    assert.equal(need("c12.p1.etcdctl_present"), true, "etcdctl was not found in the etcd image: note it in findings.md and tell your mentor");
    assert.equal(need("c12.p1.etcd_key"), "/registry/configmaps/c12/kapra-settings");
    assert.equal(need("c12.p1.etcd_value_prefix"), "k8s", "the value does not start with k8s");
    assert.equal(need("c12.p1.etcd_value_fourth_byte"), 0, "the fourth byte of the value is not 0");
    assert.equal(need("c12.p1.etcd_value_has_greeting"), true, "the value does not hold salam from kapra: apply settings.yaml as given");
  });
});
