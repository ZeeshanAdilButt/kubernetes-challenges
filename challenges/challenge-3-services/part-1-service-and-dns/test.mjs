// Challenge 3, part 1: checks your two Service files (no cluster needed) and the c3.p1 facts.
//
//   node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { docsOf, templateLabels, unmatched } from "../tools/svc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const facts = readFacts();
const RUN = "run node challenges/challenge-3-services/part-1-service-and-dns/run.mjs first";

function service(file, name) {
  const docs = docsOf(path.join(here, file));
  const s = docs.find((d) => d?.kind === "Service");
  assert.ok(s, `${file} holds no kind: Service`);
  assert.equal(s.metadata?.name, name, `${file}: the Service must be called ${name}`);
  assert.equal(s.metadata?.namespace, "kapra", `${file}: the Service belongs in the namespace kapra`);
  const spec = s.spec ?? {};
  const noSel = !spec.selector || Object.keys(spec.selector).length === 0;
  const noPorts = !Array.isArray(spec.ports) || spec.ports.length === 0;
  assert.ok(!(noSel && noPorts), `${file} has an empty spec: the selector and ports are missing`);
  assert.ok(!noSel, `${file} has no selector: add one that matches the Pod template labels`);
  assert.ok(!noPorts, `${file} has no ports`);
  return s;
}

function checkSelector(svc, file, deploymentFile) {
  const missing = unmatched(svc.spec.selector, templateLabels(path.join(here, deploymentFile)));
  assert.deepEqual(missing, [], `${file}: the selector asks for ${missing.join(", ")}, and the Pod template in ${deploymentFile} has no such label`);
}

test("api-service.yaml selects the api Pods on port 80", () => {
  const s = service("api-service.yaml", "daftar-api");
  checkSelector(s, "api-service.yaml", "api-deployment.yaml");
  assert.equal(s.spec.ports.length, 1, "api-service.yaml: one port");
  const p = s.spec.ports[0];
  assert.equal(p.port, 80, "api-service.yaml: port 80");
  assert.ok(p.targetPort === "http" || p.targetPort === 8080, `api-service.yaml: targetPort is ${p.targetPort ?? "missing"}; use the container port's name http (or 8080)`);
});

test("postgres-service.yaml is called postgres and listens on 5432", () => {
  const s = service("postgres-service.yaml", "postgres");
  checkSelector(s, "postgres-service.yaml", "postgres.yaml");
  const p = s.spec.ports.find((x) => x.port === 5432);
  assert.ok(p, "postgres-service.yaml: a port 5432, the port in DB_URL");
  assert.ok(p.targetPort === "postgres" || p.targetPort === 5432, `postgres-service.yaml: targetPort is ${p.targetPort ?? "missing"}; use the container port's name postgres (or 5432)`);
});

test("DB_URL still names the host postgres", () => {
  const d = docsOf(path.join(here, "api-deployment.yaml")).find((x) => x?.kind === "Deployment");
  const env = d?.spec?.template?.spec?.containers?.[0]?.env ?? [];
  const url = env.find((e) => e.name === "DB_URL")?.value;
  assert.ok(url, "api-deployment.yaml has no DB_URL");
  assert.equal(new URL(url).hostname, "postgres", `DB_URL names the host ${new URL(url).hostname}: use the Service name postgres, never a Pod address`);
});

test("the facts show endpoints, a kept cluster IP, DNS and GET /items", () => {
  const f = (n) => facts[`c3.p1.${n}`];
  assert.ok("c3.p1.api_endpoints_count" in facts, `no c3.p1 facts yet: ${RUN}`);
  assert.equal(f("api_endpoints_count"), 2, "daftar-api should have 2 ready endpoints");
  assert.equal(f("postgres_endpoints_count"), 1, "postgres should have 1 ready endpoint");
  assert.equal(f("cluster_ip_kept_after_pod_delete"), true, "the cluster IP should stay when a Pod is replaced");
  assert.equal(f("pod_ip_changed_after_delete"), true, "each replacement Pod should have a new address");
  assert.ok(typeof f("endpoint_update_s") === "number" && f("endpoint_update_s") > 0, "c3.p1.endpoint_update_s should be a number above 0");
  assert.equal(f("dns_same_ns_short_ok"), true, "postgres from kapra should resolve");
  assert.equal(f("dns_other_ns_short_ok"), false, "postgres from default should not resolve: a short name is looked up in the caller's namespace");
  assert.equal(f("dns_other_ns_qualified_ok"), true, "postgres.kapra.svc.cluster.local should resolve from default");
  assert.equal(f("items_status_code"), 200, `GET /items answered ${f("items_status_code")}: the api cannot reach Postgres; check the postgres Service's name, selector and port`);
});
