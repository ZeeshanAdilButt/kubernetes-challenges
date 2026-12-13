// Challenge 3, part 3: checks gateway.yaml and route.yaml (no cluster needed) and the c3.p3 facts.
//
//   node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { docsOf } from "../tools/svc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const facts = readFacts();
const gateway = docsOf(path.join(here, "gateway.yaml")).find((d) => d?.kind === "Gateway");
const route = docsOf(path.join(here, "route.yaml")).find((d) => d?.kind === "HTTPRoute");

test("the Gateway uses the class cloud-provider-kind and listens on HTTP port 80", () => {
  assert.ok(gateway, "gateway.yaml holds no kind: Gateway");
  assert.equal(gateway.spec?.gatewayClassName, "cloud-provider-kind", `the class ${gateway.spec?.gatewayClassName} has no controller on this cluster; kubectl get gatewayclass lists the one to use`);
  const l = (gateway.spec?.listeners ?? []).find((x) => x.port === 80);
  assert.ok(l && l.protocol === "HTTP", "the Gateway needs a listener on port 80 with protocol HTTP");
});

test("the route attaches to the Gateway and sends / to daftar-api port 80", () => {
  assert.ok(route, "route.yaml holds no kind: HTTPRoute");
  assert.ok((route.spec?.parentRefs ?? []).some((p) => p.name === gateway?.metadata?.name), `the route's parentRefs must name the Gateway ${gateway?.metadata?.name}`);
  const refs = (route.spec?.rules ?? []).flatMap((r) => r.backendRefs ?? []);
  const wrong = refs.find((b) => b.name !== "daftar-api");
  assert.ok(!wrong, `the route names ${wrong?.name}; the Service is called daftar-api`);
  assert.ok(refs.some((b) => b.name === "daftar-api" && b.port === 80), "the backendRef needs port 80, the Service's port");
});

test("the facts show a Programmed Gateway, a resolved route and the 500 of a missing backend", () => {
  const f = (n) => facts[`c3.p3.${n}`];
  assert.ok("c3.p3.gateway_programmed" in facts, "no c3.p3 facts yet: run node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs");
  assert.equal(f("gateway_programmed"), true, "the Gateway was not Programmed: check gatewayClassName and that cloud-provider-kind runs");
  assert.equal(f("route_accepted"), true, "the route was not Accepted by the Gateway");
  assert.equal(f("route_resolved_refs"), true, "the route's ResolvedRefs was not True: fix the backend name");
  assert.equal(f("root_status_code"), 200, `GET / through the Gateway answered ${f("root_status_code")}`);
  assert.equal(f("root_app_name"), "daftar-api", "the answer did not come from daftar-api");
  assert.equal(f("missing_backend_status_code"), 500, `a rule with a missing backend answered ${f("missing_backend_status_code")}, expected 500`);
});
