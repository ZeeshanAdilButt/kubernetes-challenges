// Challenge 3, part 2: checks the fixed api-service.yaml against part 1's Pod template (no
// cluster needed) and the c3.p2 facts.
//
//   node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { docsOf, templateLabels, unmatched } from "../tools/svc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const deploymentFile = path.join(here, "..", "part-1-service-and-dns", "api-deployment.yaml");
const facts = readFacts();

test("every selector label is in the api Pod template", () => {
  const s = docsOf(path.join(here, "api-service.yaml")).find((d) => d?.kind === "Service");
  assert.ok(s, "api-service.yaml holds no kind: Service");
  assert.equal(s.metadata?.name, "daftar-api", "the Service must stay daftar-api");
  assert.equal(s.metadata?.namespace, "kapra", "the Service belongs in kapra");
  assert.ok(s.spec?.selector && Object.keys(s.spec.selector).length > 0, "the selector is empty: keep app: daftar-api");
  const missing = unmatched(s.spec.selector, templateLabels(deploymentFile));
  assert.deepEqual(missing, [], `the selector asks for ${missing.join(", ")}, and the Pod template has no such label (part-1-service-and-dns/api-deployment.yaml)`);
  const p = (s.spec.ports ?? [])[0] ?? {};
  assert.equal(p.port, 80, "keep port 80");
  assert.ok(p.targetPort === "http" || p.targetPort === 8080, "keep targetPort http (or 8080)");
});

test("after the fix the Service has 2 endpoints and the request works", () => {
  assert.ok("c3.p2.endpoints_count" in facts, "no c3.p2 facts yet: run node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs");
  assert.equal(facts["c3.p2.endpoints_count"], 2, `the latest run saw ${facts["c3.p2.endpoints_count"]} endpoints: fix the selector, apply api-service.yaml, run run.mjs again`);
  assert.equal(facts["c3.p2.request_ok"], true, "the request from a Pod in kapra failed on the latest run: fix, apply and run run.mjs again");
});
