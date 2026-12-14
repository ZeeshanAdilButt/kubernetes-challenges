// Challenge 3, part 1: two Services, a replaced Pod three times, three DNS lookups and
// GET /items through a port-forward. About three minutes.
//
//   node challenges/challenge-3-services/part-1-service-and-dns/run.mjs

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectl, kubectlJson, kubectlRun, median, portForward, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { NS, endpointsOf, runOnce } from "../tools/svc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const yes = (b) => (b ? "yes" : "no");

function stop(message) {
  console.error(message);
  process.exit(1);
}

guard("kc-c3");

// 1. Apply everything (idempotent) and wait for both Deployments.
for (const f of ["namespace.yaml", "postgres.yaml", "api-deployment.yaml", "api-service.yaml", "postgres-service.yaml"]) {
  const r = kubectlRun(["apply", "-f", path.join(here, f)]);
  if (r.code !== 0) stop(`kubectl apply -f ${f} failed:\n  ${(r.stderr || r.stdout).trim()}\nfix ${f} and run this again`);
}
const avail = kubectlRun(["wait", "--for=condition=Available", "deployment/postgres", "deployment/daftar-api", "-n", NS, "--timeout=180s"]);
if (avail.code !== 0) stop(`the Deployments were not Available within 180 s: ${(avail.stderr || avail.stdout).trim()}\ncheck kubectl get pods -n ${NS}: is daftar-api:1.0.0 loaded into kc-c3?`);

// 2. Ready endpoints.
let api = { ready: 0, readyIps: [], allIps: [] };
let pg = { ready: 0, readyIps: [], allIps: [] };
try {
  await waitFor(() => {
    api = endpointsOf("daftar-api");
    pg = endpointsOf("postgres");
    return api.ready === 2 && pg.ready === 1;
  }, 60000, { intervalMs: 1000 });
} catch {
  // keep the counts we saw; the test says what is wrong
}
console.log(`api endpoints: ${api.ready}   postgres endpoints: ${pg.ready}`);
if (api.ready === 0) stop("the daftar-api Service has no ready endpoint: does its selector match the Pod template labels? (kubectl get pods -n kapra --show-labels)");

// 3. The cluster IP.
const clusterIp = kubectl(["get", "service", "daftar-api", "-n", NS, "-o", "jsonpath={.spec.clusterIP}"]);

// 4. Delete an api Pod three times; time until the slice shows 2 ready without the old IP.
const live = () => kubectlJson(["get", "pods", "-n", NS, "-l", "app=daftar-api"]).items.filter((p) => !p.metadata.deletionTimestamp);
const times = [];
let ipChanged = true;
for (let i = 1; i <= 3; i += 1) {
  const pods = live().filter((p) => p.status?.podIP).sort((a, b) => a.metadata.name.localeCompare(b.metadata.name));
  if (pods.length < 2) stop("fewer than 2 running api Pods: kubectl get pods -n kapra");
  const victim = pods[0];
  const oldIp = victim.status.podIP;
  const names = pods.map((p) => p.metadata.name);
  kubectl(["delete", "pod", victim.metadata.name, "-n", NS, "--wait=false"]);
  const t0 = Date.now();
  await waitFor(() => {
    const e = endpointsOf("daftar-api");
    return e.ready === 2 && !e.allIps.includes(oldIp);
  }, 120000, { intervalMs: 250, message: "the EndpointSlice did not show 2 ready endpoints without the old address within 120 s" });
  const s = Math.round((Date.now() - t0) / 10) / 100;
  times.push(s);
  const replacement = live().find((p) => !names.includes(p.metadata.name));
  if (!replacement || replacement.status?.podIP === oldIp) ipChanged = false;
  console.log(`  trial ${i}: deleted ${victim.metadata.name} (${oldIp}), slice updated after ${s} s`);
  await sleep(1000);
}
const ipKept = kubectl(["get", "service", "daftar-api", "-n", NS, "-o", "jsonpath={.spec.clusterIP}"]) === clusterIp;
const updateS = median(times);
console.log(`deleted an api Pod 3 times: cluster IP kept ${yes(ipKept)}, Pod IP changed ${yes(ipChanged)}`);
console.log(`endpoint update (median of 3): ${updateS} s`);

// 5. Three lookups from throwaway Pods.
const pgIp = kubectl(["get", "service", "postgres", "-n", NS, "-o", "jsonpath={.spec.clusterIP}"]);
async function lookup(namespace, name) {
  const r = await runOnce(namespace, "dns-test", ["nslookup", name]);
  // busybox nslookup exits 1 when any search-domain candidate fails, even after the right answer,
  // so the answer itself is the test: the postgres Service's address in the output.
  return r.output.includes(pgIp);
}
const sameShort = await lookup(NS, "postgres");
const otherShort = await lookup("default", "postgres");
const otherFull = await lookup("default", "postgres.kapra.svc.cluster.local");
console.log(`dns: same namespace short ${yes(sameShort)}, other namespace short ${yes(otherShort)}, other namespace full ${yes(otherFull)}`);

// 6. GET /items through a port-forward to the Service.
let itemsStatus = null;
const pf = await portForward("service/daftar-api", 80, { namespace: NS });
try {
  itemsStatus = (await httpGet(`${pf.url}/items`, { timeoutMs: 5000 })).status;
} catch (err) {
  console.log(`GET /items failed: ${err.code ?? err.message}`);
} finally {
  await pf.stop();
}
console.log(`GET /items through port-forward: ${itemsStatus}`);

const facts = {
  "c3.p1.api_endpoints_count": api.ready,
  "c3.p1.postgres_endpoints_count": pg.ready,
  "c3.p1.api_cluster_ip": clusterIp,
  "c3.p1.cluster_ip_kept_after_pod_delete": ipKept,
  "c3.p1.pod_ip_changed_after_delete": ipChanged,
  "c3.p1.endpoint_update_s": updateS,
  "c3.p1.dns_same_ns_short_ok": sameShort,
  "c3.p1.dns_other_ns_short_ok": otherShort,
  "c3.p1.dns_other_ns_qualified_ok": otherFull,
  "c3.p1.items_status_code": itemsStatus,
};
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c3.p1.*)`);
