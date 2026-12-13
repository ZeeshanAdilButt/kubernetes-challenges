// Challenge 8 part 3 test: your NetworkPolicies, then the probe answers run.mjs recorded.
//
//   node --test challenges/challenge-8-security/part-3-default-deny/test.mjs
//
// "files" reads kapra-policies.yaml and kapra-data-policies.yaml; "facts" reads facts.json.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const RUN = "node challenges/challenge-8-security/part-3-default-deny/run.mjs --record";
const NS = "kubernetes.io/metadata.name";

const policies = (name) => readYamlAll(new URL(`./${name}`, import.meta.url)).filter((d) => d && d.kind === "NetworkPolicy");
const named = (list, name) => list.find((p) => p.metadata?.name === name);
const labels = (sel) => sel?.matchLabels ?? {};
const isEmpty = (sel) => sel !== undefined && sel !== null && Object.keys(sel).length === 0;
const hasPort = (rule, protocol, port) => (rule.ports ?? []).some((p) => (p.protocol ?? "TCP") === protocol && Number(p.port) === port);
const types = (p) => p.spec?.policyTypes ?? [];

describe("files", () => {
  test("default-deny-all still denies both directions for every Pod", () => {
    const p = named(policies("kapra-policies.yaml"), "default-deny-all");
    assert.ok(p, "default-deny-all is missing from kapra-policies.yaml: keep the deny, then allow back");
    assert.ok(isEmpty(p.spec?.podSelector), "default-deny-all must select every Pod: podSelector: {}");
    assert.ok(types(p).includes("Ingress") && types(p).includes("Egress"), "default-deny-all must list both Ingress and Egress");
    assert.ok(!p.spec.ingress?.length && !p.spec.egress?.length, "default-deny-all must have no ingress or egress rules");
  });

  test("allow-dns selects CoreDNS in kube-system on UDP 53 and TCP 53", () => {
    const p = named(policies("kapra-policies.yaml"), "allow-dns");
    assert.ok(p, "allow-dns is missing from kapra-policies.yaml");
    const rules = p.spec?.egress ?? [];
    const peerOk = (peer) => labels(peer.namespaceSelector)[NS] === "kube-system" && labels(peer.podSelector)["k8s-app"] === "kube-dns";
    const anyCoredns = rules.some((r) => (r.to ?? []).some((peer) => labels(peer.podSelector)["k8s-app"] === "coredns"));
    assert.ok(!anyCoredns, "no Pod in kube-system carries k8s-app: coredns; CoreDNS Pods carry k8s-app: kube-dns");
    assert.ok(rules.some((r) => (r.to ?? []).some(peerOk) && hasPort(r, "UDP", 53) && hasPort(r, "TCP", 53)),
      "allow-dns needs one to entry with namespaceSelector kubernetes.io/metadata.name: kube-system and podSelector k8s-app: kube-dns, on UDP 53 and TCP 53");
  });

  test("allow-api-to-postgres points at app: postgres in kapra-data", () => {
    const p = named(policies("kapra-policies.yaml"), "allow-api-to-postgres");
    assert.ok(p, "allow-api-to-postgres is missing from kapra-policies.yaml");
    assert.equal(labels(p.spec?.podSelector).app, "daftar-api", "allow-api-to-postgres must select app: daftar-api");
    const ok = (p.spec?.egress ?? []).some((r) => hasPort(r, "TCP", 5432) && (r.to ?? []).some((peer) =>
      labels(peer.namespaceSelector)[NS] === "kapra-data" && labels(peer.podSelector).app === "postgres"));
    assert.ok(ok, "the podSelector alone means Pods in kapra: add a namespaceSelector for kapra-data in the same entry, with no dash before podSelector");
  });

  test("the web Pods may send to the api", () => {
    const list = policies("kapra-policies.yaml");
    const ok = list.some((p) => types(p).includes("Egress") && labels(p.spec?.podSelector).app === "daftar-web" &&
      (p.spec?.egress ?? []).some((r) => hasPort(r, "TCP", 8080) && (r.to ?? []).some((peer) => labels(peer.podSelector).app === "daftar-api")));
    assert.ok(ok, "nothing lets the web Pods send to the api: a connection needs egress at the sender as well as ingress at the api");
    const ingress = named(list, "allow-web-to-api");
    assert.ok(ingress && labels(ingress.spec?.podSelector).app === "daftar-api", "keep allow-web-to-api: the api end must still let the web Pods in");
  });

  test("no rule allows everything in a direction", () => {
    for (const p of policies("kapra-policies.yaml")) {
      for (const r of p.spec?.egress ?? []) assert.ok((r.to ?? []).length > 0, `${p.metadata.name} has an egress rule with no to: it allows every destination`);
      for (const r of p.spec?.ingress ?? []) assert.ok((r.from ?? []).length > 0, `${p.metadata.name} has an ingress rule with no from: it allows every source`);
    }
  });

  test("kapra-data-policies.yaml is unchanged", () => {
    const list = policies("kapra-data-policies.yaml");
    const deny = named(list, "default-deny-ingress");
    assert.ok(deny && deny.metadata.namespace === "kapra-data" && isEmpty(deny.spec?.podSelector) &&
      JSON.stringify(types(deny)) === JSON.stringify(["Ingress"]) && !deny.spec.ingress,
    "kapra-data-policies.yaml is the database's half and is correct: leave default-deny-ingress as it was");
    const allow = named(list, "allow-api-to-postgres");
    const from = allow?.spec?.ingress?.[0]?.from ?? [];
    assert.ok(allow && allow.metadata.namespace === "kapra-data" && labels(allow.spec.podSelector).app === "postgres" &&
      allow.spec.ingress.length === 1 && from.length === 1 &&
      labels(from[0].namespaceSelector)[NS] === "kapra" && labels(from[0].podSelector).app === "daftar-api" &&
      hasPort(allow.spec.ingress[0], "TCP", 5432) && allow.spec.ingress[0].ports.length === 1,
    "kapra-data-policies.yaml is the database's half and is correct: leave allow-api-to-postgres as it was");
    assert.equal(list.length, 2, "kapra-data-policies.yaml holds exactly two policies");
  });
});

describe("facts", () => {
  const GOALS = {
    "c8.p3.policies_match_file": true,
    "c8.p3.intruder_dns": "allowed",
    "c8.p3.api_to_postgres": "allowed",
    "c8.p3.web_to_api": "allowed",
    "c8.p3.web_items_status": 200,
    "c8.p3.web_to_postgres": "blocked",
    "c8.p3.intruder_to_api": "blocked",
    "c8.p3.intruder_to_postgres": "blocked",
    "c8.p3.outsider_to_postgres": "blocked",
    "c8.p3.api_ready_after_deny": true,
  };
  const get = (name) => {
    const facts = readFacts();
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };
  for (const [name, goal] of Object.entries(GOALS)) {
    test(`${name} is ${goal}`, () => {
      const v = get(name);
      assert.equal(v, goal, `${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(goal)}`);
    });
  }
  test("c8.p3.kube_dns_pods is 1 or more", () => {
    const v = get("c8.p3.kube_dns_pods");
    assert.ok(typeof v === "number" && v >= 1, `c8.p3.kube_dns_pods is ${v}: kubectl get pods -n kube-system -l k8s-app=kube-dns should list CoreDNS`);
  });
  test("c8.p3.policies_kapra is 5 or more", () => {
    const v = get("c8.p3.policies_kapra");
    assert.ok(typeof v === "number" && v >= 5, `c8.p3.policies_kapra is ${v}, the goal is 5 or more: apply your kapra-policies.yaml`);
  });
  test("c8.p3.blocked_error is recorded", () => {
    assert.equal(typeof get("c8.p3.blocked_error"), "string");
  });
});
