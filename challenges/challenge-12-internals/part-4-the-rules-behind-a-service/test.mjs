// Challenge 12 part 4: your guess and the facts run.mjs recorded.
//
//   node --test challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs
//
// It reads prediction.json and facts.json only, so it passes after the cluster is deleted.
// The probability digits, the CSI driver count and the provisioner are recorded for your log
// and not asserted.

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-12-internals/part-4-the-rules-behind-a-service/run.mjs";

test("prediction.json holds your guess", () => {
  let guess = null;
  try { guess = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8")).endpoint_rules_at_zero_guess; } catch { guess = null; }
  assert.ok(typeof guess === "number" && Number.isInteger(guess) && guess >= 0, "write your guess in prediction.json and commit it first");
});

describe("facts from run.mjs", () => {
  const facts = readFacts();
  const need = (key) => {
    assert.ok(key in facts, `${key} is missing: run ${RUN} first`);
    return facts[key];
  };

  test("kube-proxy runs in iptables mode", () => {
    assert.equal(need("c12.p4.proxy_mode"), "iptables");
  });

  test("one endpoint rule per ready Pod, and a REJECT at zero", () => {
    assert.equal(need("c12.p4.endpoint_rules_at_2"), 2);
    assert.equal(need("c12.p4.endpoint_rules_at_3"), 3);
    assert.equal(need("c12.p4.endpoint_rules_at_0"), 0);
    assert.equal(need("c12.p4.dnat_matches_slice"), true, "the DNAT targets at 2 replicas are not the EndpointSlice's addresses and port");
    assert.equal(need("c12.p4.no_endpoints_reject_at_0"), true, "no has no endpoints REJECT rule was found at 0 replicas");
  });

  test("the node: the kubelet is a service, containers under crictl, kindnet", () => {
    assert.equal(need("c12.p4.kubelet_active"), "active");
    assert.equal(need("c12.p4.kubelet_is_a_pod"), false, "a Pod named kubelet was found: the kubelet should be a service on the node");
    assert.ok(need("c12.p4.crictl_daftar_containers") >= 2, "crictl lists fewer than 2 daftar-api containers");
    assert.ok(String(need("c12.p4.cni_config_files")).split(",").includes("10-kindnet.conflist"), "10-kindnet.conflist is not in /etc/cni/net.d");
    assert.equal(need("c12.p4.cni_ipam_type"), "host-local");
  });
});
