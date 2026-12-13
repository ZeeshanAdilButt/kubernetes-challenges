// Challenge 12 part 2: your guess and the facts run.mjs recorded.
//
//   node --test challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs
//
// It reads prediction.json and facts.json only, so it passes after the cluster is deleted.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/run.mjs";

test("prediction.json holds your guess", () => {
  let guess = null;
  try { guess = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8")).first_request_guess; } catch { guess = null; }
  assert.ok(typeof guess === "string" && guess.trim() !== "", "write your guess in prediction.json and commit it before you apply");
});

/** True when every item of `want` appears in `list`, in that order. */
function inOrder(list, want) {
  let i = 0;
  for (const x of list) if (x === want[i]) i += 1;
  return i === want.length;
}

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN} first`);
    return facts[key];
  };

  test("the apply was a GET that found nothing, then a POST that created", () => {
    const v = need("c12.p2.apply_requests");
    assert.ok(String(v).startsWith("GET 404, POST 201"), `c12.p2.apply_requests is ${JSON.stringify(v)}, expected it to start with GET 404, POST 201`);
  });

  test("you are the kind admin", () => {
    assert.equal(need("c12.p2.whoami_username"), "kubernetes-admin");
    assert.ok(String(need("c12.p2.whoami_groups")).split(",").includes("kubeadm:cluster-admins"), "c12.p2.whoami_groups does not include kubeadm:cluster-admins");
  });

  test("the controllers, the scheduler and the kubelet each left their events", () => {
    const c = String(need("c12.p2.controller_event_reasons")).split(",");
    assert.ok(inOrder(c, ["ScalingReplicaSet", "SuccessfulCreate"]), `controller events ${c.join(", ")}: expected ScalingReplicaSet then SuccessfulCreate`);
    const p = String(need("c12.p2.pod_event_reasons")).split(",");
    assert.ok(inOrder(p, ["Scheduled", "Pulled", "Created", "Started"]), `Pod events ${p.join(", ")}: expected Scheduled, Pulled, Created, Started in that order`);
  });

  test("admission filled what web.yaml left out", () => {
    assert.equal(need("c12.p2.admission_service_account"), "default");
    assert.equal(need("c12.p2.admission_token_volume"), true, "no kube-api-access- volume in the stored Pod");
    assert.equal(need("c12.p2.admission_tolerations_300"), 2, "the stored Pod does not have two tolerations of 300 s");
    assert.equal(need("c12.p2.admission_memory_limit"), "128Mi", "the memory limit is not the LimitRange default 128Mi: apply namespace.yaml as given");
  });

  test("the Pod reached every condition", () => {
    const c = String(need("c12.p2.conditions_true")).split(",");
    for (const t of ["PodScheduled", "PodReadyToStartContainers", "ContainersReady", "Ready"]) assert.ok(c.includes(t), `condition ${t} is not True in c12.p2.conditions_true`);
  });

  test("the default ServiceAccount was refused", () => {
    assert.equal(need("c12.p2.as_default_sa_status"), 403);
  });

  test("the watch saw four events with growing versions", () => {
    assert.equal(need("c12.p2.watch_types"), "ADDED,MODIFIED,MODIFIED,DELETED");
    assert.equal(need("c12.p2.watch_versions_increasing"), true, "the resource versions of the watch did not grow");
  });
});
