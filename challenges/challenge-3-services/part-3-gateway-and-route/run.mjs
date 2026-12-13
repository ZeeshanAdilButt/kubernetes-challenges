// Challenge 3, part 3: one door from the laptop, a Gateway and an HTTPRoute.
//
//   node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs
//
// Needs cloud-provider-kind v0.12.0 running in a second terminal. This script never starts
// it and never changes the node label: it tells you when either is missing.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { docker, guard, httpGet, kubectlJson, kubectlRun, serviceAddress, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "kapra";
const LABEL = "node.kubernetes.io/exclude-from-external-load-balancers";

function stop(message) {
  console.error(message);
  process.exit(1);
}

const conditionOf = (conds, type) => (conds ?? []).find((c) => c.type === type);
const isTrue = (conds, type) => conditionOf(conds, type)?.status === "True";

guard("kc-c3");

// 1. The node label is gone and cloud-provider-kind's GatewayClass is Accepted.
const node = kubectlJson(["get", "node", "kc-c3-control-plane"]);
if (LABEL in (node.metadata.labels ?? {})) stop(`remove the node label first: kubectl label node kc-c3-control-plane ${LABEL}-`);
const gc = kubectlRun(["get", "gatewayclass", "cloud-provider-kind", "-o", "json"]);
if (gc.code !== 0 || !isTrue(JSON.parse(gc.stdout).status?.conditions, "Accepted")) {
  stop("start cloud-provider-kind in a second terminal (sudo cloud-provider-kind; on Windows, an administrator PowerShell), wait until kubectl get gatewayclass shows cloud-provider-kind Accepted, then run this again");
}

// 2. The bundle version of the CRDs cloud-provider-kind installed.
const crd = kubectlJson(["get", "crd", "httproutes.gateway.networking.k8s.io"]);
const bundle = crd.metadata.annotations?.["gateway.networking.k8s.io/bundle-version"] ?? null;
console.log(`Gateway API CRDs: bundle version ${bundle}`);

// 3. Apply your two files, wait for Programmed, read the route's conditions.
for (const f of ["gateway.yaml", "route.yaml"]) {
  const r = kubectlRun(["apply", "-f", path.join(here, f)]);
  if (r.code !== 0) stop(`kubectl apply -f ${f} failed:\n  ${(r.stderr || r.stdout).trim()}`);
}
let programmed = false;
try {
  await waitFor(() => isTrue(kubectlJson(["get", "gateway", "kapra-gateway", "-n", NS]).status?.conditions, "Programmed"), 60000, { intervalMs: 2000 });
  programmed = true;
} catch {
  programmed = false;
}
console.log(`gateway kapra-gateway programmed: ${programmed ? "yes" : "no"}`);

function routeConditions(name) {
  const route = kubectlJson(["get", "httproute", name, "-n", NS]);
  const parent = (route.status?.parents ?? []).find((p) => p.parentRef?.name === "kapra-gateway");
  return parent?.conditions ?? [];
}
await sleep(2000);
const conds = routeConditions("api-route");
const accepted = isTrue(conds, "Accepted");
const resolved = isTrue(conds, "ResolvedRefs");
console.log(`route api-route: Accepted ${accepted ? "True" : "not True"}, ResolvedRefs ${resolved ? "True" : `${conditionOf(conds, "ResolvedRefs")?.status ?? "missing"} (${conditionOf(conds, "ResolvedRefs")?.reason ?? "no reason"})`}`);

// 4. A URL that answers from this machine: the address, else the localhost port.
let base = null;
let urlKind = null;
if (programmed) {
  try {
    const a = await serviceAddress("kapra-gateway", { namespace: NS, kind: "gateway", timeoutMs: 30000 });
    base = a.url;
    urlKind = a.via;
  } catch {
    // The spec's fallback: a kindccm-gw container's localhost port for container port 80.
    const lines = docker(["ps", "--filter", "name=kindccm-gw", "--format", "{{.Names}} {{.Ports}}"]).split("\n").filter(Boolean);
    for (const line of lines) {
      for (const m of line.matchAll(/(?:0\.0\.0\.0|127\.0\.0\.1|\[::\]|::):(\d+)->80\/tcp/g)) {
        try {
          await httpGet(`http://localhost:${m[1]}/health`, { timeoutMs: 3000 });
          base = `http://localhost:${m[1]}`;
          urlKind = "localhost";
          break;
        } catch {
          // try the next port
        }
      }
      if (base) break;
    }
  }
}
if (!base) stop("no address of kapra-gateway answers from this machine: is the Gateway Programmed and cloud-provider-kind running? (kubectl get gateway -n kapra)");
console.log(`calling the Gateway at ${base} (${urlKind})`);

// 5. GET / once, then 20 more and count the api Pods that answered.
let rootStatus = null;
let appName = null;
try {
  const r = await httpGet(`${base}/`, { timeoutMs: 5000 });
  rootStatus = r.status;
  appName = r.json?.app ?? null;
} catch (err) {
  console.log(`GET / failed: ${err.code ?? err.message}`);
}
const hosts = new Set();
for (let i = 0; i < 20; i += 1) {
  try {
    const r = await httpGet(`${base}/`, { timeoutMs: 5000 });
    if (r.status === 200 && r.json?.hostname) hosts.add(r.json.hostname);
  } catch {
    // counted as no answer
  }
}
console.log(`GET / through the Gateway: ${rootStatus}, app ${appName}; ${hosts.size} different api Pods answered 20 requests`);

// 6. The probe: a second route to a Service that does not exist, then removed.
const PROBE = `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: probe-missing-backend
  namespace: ${NS}
  labels:
    kc.challenge: "3"
spec:
  parentRefs:
    - name: kapra-gateway
  rules:
    - matches:
        - path:
            type: Exact
            value: /probe-missing-backend
      backendRefs:
        - name: does-not-exist
          port: 80
`;
let missingStatus = null;
try {
  const ap = kubectlRun(["apply", "-f", "-"], { input: PROBE });
  if (ap.code !== 0) throw new Error((ap.stderr || ap.stdout).trim());
  await waitFor(() => conditionOf(routeConditions("probe-missing-backend"), "ResolvedRefs")?.status === "False", 20000, { intervalMs: 1000 }).catch(() => null);
  // The proxy may need a moment to load the new rule; until then the path matches api-route.
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      missingStatus = (await httpGet(`${base}/probe-missing-backend`, { timeoutMs: 3000 })).status;
    } catch {
      missingStatus = null;
    }
    if (missingStatus === 500) break;
    await sleep(1000);
  }
} finally {
  kubectlRun(["delete", "httproute", "probe-missing-backend", "-n", NS, "--ignore-not-found"]);
}
console.log(`a rule whose backend does not exist answers: ${missingStatus}`);

const facts = {
  "c3.p3.gateway_api_bundle_version": bundle,
  "c3.p3.gateway_programmed": programmed,
  "c3.p3.route_accepted": accepted,
  "c3.p3.route_resolved_refs": resolved,
  "c3.p3.url_kind": urlKind,
  "c3.p3.root_status_code": rootStatus,
  "c3.p3.root_app_name": appName,
  "c3.p3.distinct_pods_count": hosts.size,
  "c3.p3.missing_backend_status_code": missingStatus,
};
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c3.p3.*)`);
