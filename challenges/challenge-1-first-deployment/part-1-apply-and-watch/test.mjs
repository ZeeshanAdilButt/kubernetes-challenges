// Challenge 1, part 1: checks your deployment.yaml (no cluster needed) and the c1.p1 facts.
//
//   node --test challenges/challenge-1-first-deployment/part-1-apply-and-watch/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readYaml } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const deploy = readYaml(new URL("./deployment.yaml", import.meta.url));
const containers = deploy?.spec?.template?.spec?.containers ?? [];
const facts = readFacts();
const RUN = "node challenges/challenge-1-first-deployment/part-1-apply-and-watch/run.mjs";

test("deployment.yaml asks for 3 replicas", () => {
  assert.equal(deploy?.spec?.replicas, 3, `spec.replicas is ${deploy?.spec?.replicas}: the TODO asks for three copies`);
});

test("deployment.yaml pins the image daftar-api:1.0.0", () => {
  assert.ok(containers.length > 0, "the Pod template has no container");
  for (const c of containers) {
    const image = String(c.image ?? "");
    const tag = image.includes(":") ? image.slice(image.lastIndexOf(":") + 1) : "";
    assert.ok(tag !== "" && tag !== "latest", `${c.name} uses ${image || "no image"}: with :latest or no tag the pull policy is Always and the kubelet tries a registry. Use the tag you loaded into kind`);
  }
  assert.equal(containers[0].image, "daftar-api:1.0.0", `the image is ${containers[0].image}: use daftar-api:1.0.0, the tag you loaded with kind load docker-image`);
});

test("the cluster reported 3 ready replicas of daftar-api:1.0.0", () => {
  assert.equal(facts["c1.p1.ready_replicas"], 3, `c1.p1.ready_replicas is ${facts["c1.p1.ready_replicas"] ?? "missing"}: apply the fixed file, wait for READY 3/3, then ${RUN}`);
  assert.equal(facts["c1.p1.image"], "daftar-api:1.0.0", `c1.p1.image is ${facts["c1.p1.image"] ?? "missing"}: ${RUN} after the fixed apply`);
  assert.ok(facts["c1.p1.nodes_used"] >= 1, `c1.p1.nodes_used is ${facts["c1.p1.nodes_used"] ?? "missing"}: ${RUN}`);
});
