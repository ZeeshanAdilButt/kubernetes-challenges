// Challenge 3, part 2: the Service whose selector matches nothing. Collect the evidence.
//
//   node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs
//
// Applies api-service.yaml, counts the ready endpoints, finds the selector labels no api Pod
// has, and sends one request from a throwaway Pod. The first run also keeps its numbers in
// the c3.p2.first_* facts, so the starter's result survives your fix.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun, sleep, waitFor } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { NS, endpointsOf, runOnce, unmatched } from "../tools/svc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

function stop(message) {
  console.error(message);
  process.exit(1);
}

guard("kc-c3");

// Part 1 must be applied: the namespace, both Deployments and the postgres Service.
const need = [["namespace", NS, null], ["deployment", "postgres", NS], ["deployment", "daftar-api", NS], ["service", "postgres", NS]];
for (const [kind, name, ns] of need) {
  const r = kubectlRun(["get", kind, name, ...(ns ? ["-n", ns] : [])]);
  if (r.code !== 0) stop(`${kind} ${name} is missing: apply part 1 first`);
}
kubectlRun(["rollout", "status", "deployment/daftar-api", "-n", NS, "--timeout=120s"]);

// 1. Apply your Service and give the slice controller a moment.
const applied = kubectlRun(["apply", "-f", path.join(here, "api-service.yaml")]);
if (applied.code !== 0) stop(`kubectl apply -f api-service.yaml failed:\n  ${(applied.stderr || applied.stdout).trim()}`);
await sleep(5000);

// 3. Selector labels that no api Pod carries.
const selector = kubectlJson(["get", "service", "daftar-api", "-n", NS]).spec?.selector ?? {};
const pods = kubectlJson(["get", "pods", "-n", NS, "-l", "app=daftar-api"]).items.filter((p) => !p.metadata.deletionTimestamp);
const missing = Object.keys(selector).filter((k) => !pods.some((p) => unmatched({ [k]: selector[k] }, p.metadata.labels ?? {}).length === 0));

// 2. Ready endpoints (a fixed selector may need a moment longer, for example during a rollout).
let count = endpointsOf("daftar-api").ready;
if (missing.length === 0 && count < 2) {
  try {
    await waitFor(() => (count = endpointsOf("daftar-api").ready) >= 2, 30000, { intervalMs: 1000 });
  } catch {
    // keep the last count
  }
}
console.log(`endpoints: ${count}`);
console.log(`selector labels no Pod has: ${missing.length ? missing.join(", ") : "none"}`);

// 4. One request from a Pod in kapra.
const r = await runOnce(NS, "web-test", ["wget", "-q", "-O", "-", "-T", "3", "http://daftar-api/"]);
const lastLine = r.output.trim().split("\n").filter(Boolean).pop() ?? "";
const ok = r.code === 0;
console.log(`request from a Pod in kapra: ${ok ? "ok" : `failed: ${lastLine}`}`);

// 5. The facts; the first_* ones only on the first run.
const facts = { "c3.p2.endpoints_count": count, "c3.p2.request_ok": ok };
if (!("c3.p2.first_endpoints_count" in readFacts())) {
  Object.assign(facts, {
    "c3.p2.first_endpoints_count": count,
    "c3.p2.first_missing_labels": missing,
    "c3.p2.first_request_error": ok ? "" : lastLine,
  });
}
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c3.p2.*)`);
