// Lab 21.4: the checks. Fails on the starter folder and names each broken hop by its symptom,
// never by its fix; passes when a request goes from the door to the database.
//
//   node --test challenges/lab-21-4-services-cannot-connect/test.mjs
//
// In order: the files in kapra/ (read with the toolkit's YAML reader), then the cluster: the
// context guard (kind-kc-c21 only), the four hops from the door inward, traffic from a throwaway
// Pod in kapra, GET /items through a port-forward and GET / through the door, then evidence.md,
// and kubectl diff -f kapra/ last. When every check passes, the last test writes the l21.4
// facts; l21.4.minutes only on the first full pass.
//
// KC_STATIC_ONLY=1 skips the live checks (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import {
  API_URL, DATA_NS, DB_URL, HOPS, LAB, MODULE, NS,
  deployment, diffClean, envValue, evidenceEntries, itemsStatus, labDir, minutesSince, probeInside, readEvidence, readyEndpoints, service, serviceNamespaces, webStatus,
} from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c21 (KC_STATIC_ONLY=1)" } : {};
const dir = path.join(labDir(), "kapra");
const passed = new Set();
const measured = {};

// ---------------------------------------------------------------------------
// The files in kapra/

/** Every object in the .yaml and .yml files of kapra/, with its file. */
function objects() {
  assert.ok(fs.existsSync(dir), "kapra/ does not exist in the lab folder");
  const out = [];
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    for (const doc of parseAll(fs.readFileSync(path.join(dir, f), "utf8"))) {
      if (doc && typeof doc === "object") out.push({ file: f, obj: doc });
    }
  }
  return out;
}

function find(kind, name, ns) {
  const hits = objects().filter(({ obj }) => obj.kind === kind && obj.metadata?.name === name && (ns === undefined || (obj.metadata?.namespace ?? null) === ns));
  assert.ok(hits.length > 0, `no ${kind} ${name}${ns ? ` in ${ns}` : ""} in kapra/`);
  assert.equal(hits.length, 1, `${kind} ${name} is in ${hits.map((h) => h.file).join(" and ")}: keep one copy`);
  return hits[0];
}

const labels = (o) => JSON.stringify(o ?? {});

test("the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run", () => {
  const s = find("Service", "daftar-web");
  const web = find("Deployment", "daftar-web");
  assert.equal(s.obj.spec?.type, "LoadBalancer", `Service daftar-web in ${s.file}: type is ${s.obj.spec?.type ?? "ClusterIP"}; the door is a LoadBalancer`);
  assert.equal(s.obj.spec?.ports?.[0]?.port, 80, `Service daftar-web in ${s.file}: the door listens on ${s.obj.spec?.ports?.[0]?.port}, expected 80`);
  assert.deepEqual(s.obj.spec?.selector, { app: "daftar-web" }, `Service daftar-web in ${s.file}: the selector ${labels(s.obj.spec?.selector)} does not match the web Pods`);
  assert.equal(s.obj.metadata?.namespace, web.obj.metadata?.namespace, `${s.file}: Service daftar-web has no namespace in the file, so it lands wherever the command points, away from the web Pods in ${web.obj.metadata?.namespace} (kubectl get services -A)`);
  passed.add("file-door");
});

test("web to api in the files: API_URL leads to the Service daftar-api on the port it offers", () => {
  const web = find("Deployment", "daftar-web");
  const url = envValue(web.obj, "API_URL") ?? "";
  assert.match(url, API_URL, `daftar-web in ${web.file}: API_URL is ${JSON.stringify(url)}; the page gets no answer there (compare it with the PORT(S) of kubectl get service daftar-api -n kapra)`);
  passed.add("file-web");
});

test("the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release", () => {
  const api = find("Deployment", "daftar-api");
  const s = find("Service", "daftar-api");
  const port = s.obj.spec?.ports?.[0] ?? {};
  assert.equal(port.port, 80, `Service daftar-api in ${s.file}: port is ${port.port}; the Service offers 80, and its callers change, not the Service`);
  assert.equal(port.targetPort, "http", `Service daftar-api in ${s.file}: targetPort is ${port.targetPort}; it stays http`);
  const podLabels = api.obj.spec?.template?.metadata?.labels ?? {};
  assert.equal(podLabels.version, "1.1.0", `Deployment daftar-api in ${api.file}: the Pod label version is ${JSON.stringify(podLabels.version)}; the release running now is 1.1.0`);
  const sel = s.obj.spec?.selector ?? {};
  for (const [k, v] of Object.entries(sel)) {
    assert.equal(podLabels[k], v, `Service daftar-api in ${s.file}: it selects ${labels(sel)}, and the api Pods carry ${labels(podLabels)}, so its EndpointSlice stays empty (kubectl get pods -n kapra --show-labels)`);
  }
  assert.ok(!("version" in sel), `Service daftar-api in ${s.file}: it selects on version, which changes at every release; the next release leaves the Service with no Pods`);
  assert.equal(sel.app, "daftar-api", `Service daftar-api in ${s.file}: the selector ${labels(sel)} does not name app: daftar-api`);
  passed.add("file-selector");
});

test("api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it", () => {
  const api = find("Deployment", "daftar-api");
  const url = envValue(api.obj, "DB_URL") ?? "";
  assert.match(url, DB_URL, `daftar-api in ${api.file}: DB_URL is ${JSON.stringify(url)}; from kapra its host finds no database (nslookup from a Pod in kapra, and kubectl get services -A)`);
  const fake = objects().filter(({ obj }) => obj.kind === "Service" && obj.metadata?.name === "postgres" && obj.metadata?.namespace !== DATA_NS);
  assert.deepEqual(fake.map((f) => f.file), [], `a Service postgres outside kapra-data, in ${fake.map((f) => f.file).join(", ")}: it hides the fault instead of fixing the caller`);
  find("Service", "postgres", DATA_NS);
  passed.add("file-db");
});

// ---------------------------------------------------------------------------
// The cluster, from the door inward

let guardOk = false;

function needGuard() {
  if (!guardOk) assert.fail("the context guard did not pass (see the first live check)");
}

test("live: the context guard passes and start.mjs has run", live, () => {
  guard(MODULE);
  guardOk = true;
  assert.ok(readFacts()[`l${LAB}.started_at`], "no l21.4.started_at in facts.json: run start.mjs first");
  passed.add("guard");
});

test("live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default", live, () => {
  needGuard();
  const s = service("daftar-web", NS);
  assert.ok(s, "daftar-web in kapra does not exist; look for it with kubectl get services -A");
  assert.equal(s.spec.type, "LoadBalancer", `Service daftar-web in kapra is ${s.spec.type}; the door is a LoadBalancer`);
  assert.equal(s.spec.ports[0].port, 80, `Service daftar-web in kapra listens on ${s.spec.ports[0].port}, expected 80`);
  const e = readyEndpoints("daftar-web", NS);
  assert.equal(e.ready, 2, `the EndpointSlice of daftar-web in kapra lists ${e.ready} ready addresses, expected 2 (kubectl get endpointslices -n kapra)`);
  assert.ok(e.ports.includes(8080), `the EndpointSlice of daftar-web lists port ${e.ports.join(", ") || "unset"}, expected 8080`);
  const where = serviceNamespaces("daftar-web").filter((n) => n !== NS);
  assert.deepEqual(where, [], `a Service daftar-web is still in ${where.join(", ")}, where it reaches no Pod (kubectl get services -A)`);
  passed.add("door");
});

test("live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged", live, () => {
  needGuard();
  const web = deployment("daftar-web", NS);
  assert.ok(web, "Deployment daftar-web not found in kapra");
  const url = envValue(web, "API_URL") ?? "";
  assert.match(url, API_URL, `daftar-web calls ${JSON.stringify(url)} in the cluster, and every page says the api did not answer (kubectl set env deployment/daftar-web -n kapra --list)`);
  const s = service("daftar-api", NS);
  assert.ok(s, "Service daftar-api not found in kapra");
  assert.equal(s.spec.ports[0].port, 80, `Service daftar-api offers ${s.spec.ports[0].port} in the cluster; it should still offer 80`);
  assert.equal(s.spec.ports[0].targetPort, "http", `Service daftar-api targets ${s.spec.ports[0].targetPort} in the cluster; it should still target http`);
  passed.add("web");
});

test("live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version", live, () => {
  needGuard();
  const e = readyEndpoints("daftar-api", NS);
  const apiPods = e.pods.filter((n) => n.startsWith("daftar-api-"));
  assert.equal(apiPods.length, 2, `the EndpointSlice of daftar-api lists ${apiPods.length} api Pods, expected 2; a request to http://daftar-api/ reaches no Pod (kubectl get endpointslices -n kapra)`);
  assert.ok(e.ports.includes(8080), `the EndpointSlice of daftar-api lists port ${e.ports.join(", ") || "unset"}, expected 8080`);
  const s = service("daftar-api", NS);
  assert.ok(!("version" in (s.spec.selector ?? {})), "Service daftar-api selects on version in the cluster; the next release leaves it with no Pods");
  const d = deployment("daftar-api", NS);
  assert.equal(d?.spec?.template?.metadata?.labels?.version, "1.1.0", `the api Pods carry version ${d?.spec?.template?.metadata?.labels?.version}; the release running now is 1.1.0`);
  passed.add("selector");
});

test("live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready", live, () => {
  needGuard();
  const d = deployment("daftar-api", NS);
  const url = envValue(d, "DB_URL") ?? "";
  assert.match(url, DB_URL, `daftar-api uses DB_URL ${JSON.stringify(url)} in the cluster, and GET /items cannot reach the database from kapra`);
  assert.equal(service("postgres", NS), null, "a Service postgres exists in kapra: it hides the fault instead of fixing the caller");
  const e = readyEndpoints("postgres", DATA_NS);
  assert.equal(e.ready, 1, `postgres in kapra-data has ${e.ready} ready addresses, expected 1 (kubectl get pods -n kapra-data)`);
  passed.add("db");
});

test("live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data.svc.cluster.local", live, async () => {
  needGuard();
  const s = service("postgres", DATA_NS);
  assert.ok(s, "Service postgres not found in kapra-data");
  const p = await probeInside();
  assert.ok(p.wgetOk, `a busybox Pod in kapra got no answer from http://daftar-api/:\n${p.logs.trim()}`);
  assert.equal(p.nslookupExit, 0, `nslookup postgres.kapra-data.svc.cluster.local from a Pod in kapra exited ${p.nslookupExit}:\n${p.logs.trim()}`);
  assert.ok(p.logs.includes(s.spec.clusterIP), `nslookup postgres.kapra-data.svc.cluster.local did not answer ${s.spec.clusterIP}, the cluster IP of the Service:\n${p.logs.trim()}`);
  passed.add("inside");
});

test("live: GET /items answers 200, and the page answers 200 through the door", live, async () => {
  needGuard();
  const items = await itemsStatus();
  measured.items_status_code = items;
  assert.equal(items, 200, `GET /items through service/daftar-api answered ${items}: the api cannot reach Postgres`);
  const web = await webStatus();
  measured.web_status_code = web.status;
  assert.equal(web.status, 200, `GET / on ${web.url} answered ${web.status}: a 502 means the page could not get the items from the api`);
  assert.ok(web.version, "the answer has no x-web-version header: is the door in front of daftar-web?");
  passed.add("traffic");
});

// ---------------------------------------------------------------------------
// evidence.md (a file check, read last as the chapter says), then the diff

test("evidence.md has the four hops, each with a kubectl command and a fix", () => {
  const ev = readEvidence(labDir());
  assert.ok(ev, "evidence.md does not exist in the lab folder");
  for (const hop of HOPS) {
    const e = ev[hop];
    assert.ok(e, `evidence.md has no heading ## ${hop}`);
    assert.match(e.evidence, /\bkubectl\b/, `evidence.md, ${hop}: the Evidence line names no kubectl command; write the command whose output showed the cause`);
    assert.ok(e.fix.length > 0, `evidence.md, ${hop}: the Fix line is empty`);
  }
  measured.evidence_entries = evidenceEntries(ev);
  passed.add("evidence");
});

test("live: kubectl diff -f kapra/ prints nothing", live, () => {
  needGuard();
  assert.ok(diffClean(), "kubectl diff -f kapra/ shows a difference: the files must hold the fixes, applied from the folder");
  passed.add("diff");
});

test("live: every check passed, facts written", live, () => {
  const want = ["file-door", "file-web", "file-selector", "file-db", "guard", "door", "web", "selector", "db", "inside", "traffic", "evidence", "diff"];
  const missing = want.filter((w) => !passed.has(w));
  assert.deepEqual(missing, [], `fix the failed checks above first; no facts written (failed: ${missing.join(", ")})`);
  const facts = readFacts();
  const add = {
    [`l${LAB}.items_status_code`]: measured.items_status_code,
    [`l${LAB}.web_status_code`]: measured.web_status_code,
    [`l${LAB}.evidence_entries`]: measured.evidence_entries,
    [`l${LAB}.passed`]: true,
  };
  if (facts[`l${LAB}.minutes`] === undefined) add[`l${LAB}.minutes`] = minutesSince(facts[`l${LAB}.started_at`]);
  writeFacts(add);
});
