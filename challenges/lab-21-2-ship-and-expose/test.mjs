// Lab 21.2: the checks. Fails on the starter folder and says why; passes when the contract holds.
//
//   node --test challenges/lab-21-2-ship-and-expose/test.mjs
//
// The file checks read kapra/ only. The live checks run the context guard first (kind-kc-c21
// only), read the objects, then send real requests: GET /items through a port-forward to the
// api, and GET / through the door. When every check passes, the last test writes the l21.2
// facts; l21.2.minutes only on the first full pass.
//
// KC_STATIC_ONLY=1 skips the live checks (no cluster needed). KC_LAB_DIR=<folder> reads the
// files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, kubectl, kubectlJson } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { LAB, MODULE, NS, diffClean, itemsStatus, labDir, minutesSince, readyEndpoints, webStatus } from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c21 (KC_STATIC_ONLY=1)" } : {};
const dir = path.join(labDir(), "kapra");

const DB_URL = /^postgres:\/\/kapra@postgres(\.kapra(\.svc(\.cluster\.local)?)?)?:5432\/kapra$/;
const API_URL = /^http:\/\/daftar-api(\.kapra(\.svc(\.cluster\.local)?)?)?(:80)?\/?$/;

// ---------------------------------------------------------------------------
// The files in kapra/

function allFiles(d) {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? allFiles(path.join(d, e.name)) : [path.join(d, e.name)]));
}

/** Every object in the .yaml and .yml files of kapra/ (the files kubectl apply -f reads), with its file. */
function objects() {
  const out = [];
  for (const f of fs.readdirSync(dir).filter((n) => /\.ya?ml$/.test(n)).sort()) {
    for (const doc of parseAll(fs.readFileSync(path.join(dir, f), "utf8"))) {
      if (doc && typeof doc === "object") out.push({ file: f, obj: doc });
    }
  }
  return out;
}

function find(kind, name) {
  const hits = objects().filter(({ obj }) => obj.kind === kind && obj.metadata?.name === name);
  assert.ok(hits.length > 0, `no ${kind} ${name} in kapra/: write it in a .yaml file next to postgres.yaml`);
  assert.equal(hits.length, 1, `${kind} ${name} is in ${hits.map((h) => h.file).join(" and ")}: keep one copy`);
  return hits[0];
}

function container(deploy) {
  const c = deploy.obj.spec?.template?.spec?.containers ?? [];
  assert.ok(c.length > 0, `Deployment ${deploy.obj.metadata.name} in ${deploy.file} has no containers`);
  return c[0];
}

function envOf(c, name) {
  return (c.env ?? []).find((e) => e.name === name);
}

function portNamed(c, name) {
  return (c.ports ?? []).find((p) => p.name === name);
}

function checkService(name, { type, port, targetPorts, selector }) {
  const s = find("Service", name);
  const spec = s.obj.spec ?? {};
  assert.equal(spec.type ?? "ClusterIP", type, `Service ${name} in ${s.file}: type should be ${type}`);
  assert.deepEqual(spec.selector, selector, `Service ${name} in ${s.file}: selector should be ${JSON.stringify(selector)}`);
  const p = (spec.ports ?? [])[0] ?? {};
  assert.equal(p.port, port, `Service ${name} in ${s.file}: port should be ${port}`);
  assert.ok(targetPorts.includes(p.targetPort ?? p.port), `Service ${name} in ${s.file}: targetPort should be ${targetPorts.join(" or ")}`);
}

function checkDeployment(name, { replicas, image }) {
  const d = find("Deployment", name);
  assert.equal(d.obj.spec?.replicas, replicas, `Deployment ${name} in ${d.file}: replicas should be ${replicas} in the file`);
  assert.deepEqual(d.obj.spec?.selector?.matchLabels, { app: name }, `Deployment ${name} in ${d.file}: selector should be app: ${name}`);
  assert.equal(d.obj.spec?.template?.metadata?.labels?.app, name, `Deployment ${name} in ${d.file}: Pod label should be app: ${name}`);
  const c = container(d);
  assert.equal(c.image, image, `Deployment ${name} in ${d.file}: image should be ${image}`);
  assert.equal(portNamed(c, "http")?.containerPort, 8080, `Deployment ${name} in ${d.file}: needs a port named http on 8080`);
  return c;
}

test("no file under kapra/ holds a Secret", () => {
  for (const f of allFiles(dir)) {
    const text = fs.readFileSync(f, "utf8");
    assert.ok(!/^\s*kind:\s*["']?Secret["']?\s*$/m.test(text), `${path.relative(labDir(), f)} holds kind: Secret: delete it and create kapra-db by command`);
  }
});

test("every manifest under kapra/ sets metadata.namespace: kapra", () => {
  for (const { file, obj } of objects()) {
    if (obj.kind === "Namespace") continue;
    assert.equal(obj.metadata?.namespace, NS, `${obj.kind} ${obj.metadata?.name} in ${file}: add namespace: kapra`);
  }
});

test("the files describe the Service postgres: ClusterIP, port 5432 to postgres", () => {
  checkService("postgres", { type: "ClusterIP", port: 5432, targetPorts: ["postgres", 5432], selector: { app: "postgres" } });
});

test("the files describe daftar-api: 3 replicas, DB_URL without a password, DB_PASSWORD from kapra-db, a ClusterIP Service on 80", () => {
  const c = checkDeployment("daftar-api", { replicas: 3, image: "daftar-api:1.0.0" });
  const url = envOf(c, "DB_URL")?.value ?? "";
  assert.match(url, DB_URL, `daftar-api: DB_URL is ${JSON.stringify(url)}; it names the host postgres, port 5432, and holds no password`);
  const ref = envOf(c, "DB_PASSWORD")?.valueFrom?.secretKeyRef;
  assert.deepEqual({ name: ref?.name, key: ref?.key }, { name: "kapra-db", key: "password" }, "daftar-api: DB_PASSWORD comes from valueFrom.secretKeyRef kapra-db / password");
  checkService("daftar-api", { type: "ClusterIP", port: 80, targetPorts: ["http", 8080], selector: { app: "daftar-api" } });
});

test("the files describe daftar-web: 2 replicas, API_URL by Service name, the only LoadBalancer", () => {
  const c = checkDeployment("daftar-web", { replicas: 2, image: "daftar-web:1.0.0" });
  const url = envOf(c, "API_URL")?.value ?? "";
  assert.match(url, API_URL, `daftar-web: API_URL is ${JSON.stringify(url)}; call the api by its Service name on port 80`);
  checkService("daftar-web", { type: "LoadBalancer", port: 80, targetPorts: ["http", 8080], selector: { app: "daftar-web" } });
  const doors = objects().filter(({ obj }) => obj.kind === "Service" && obj.spec?.type === "LoadBalancer").map(({ obj }) => obj.metadata.name);
  assert.deepEqual(doors, ["daftar-web"], `only daftar-web may be a LoadBalancer; the files make ${doors.join(", ")}`);
});

// ---------------------------------------------------------------------------
// The cluster

let guardOk = false;
const passed = new Set();
const measured = {};

function needGuard() {
  if (!guardOk) assert.fail("the context guard did not pass (see the first live check)");
}

test("live: the context guard passes and start.mjs has run", live, () => {
  guard(MODULE);
  guardOk = true;
  assert.ok(readFacts()[`l${LAB}.started_at`], "no l21.2.started_at in facts.json: run start.mjs first");
  passed.add("guard");
});

test("live: postgres, daftar-api and daftar-web run 1, 3 and 2 Pods", live, () => {
  needGuard();
  for (const [name, want, image] of [["postgres", 1, null], ["daftar-api", 3, "daftar-api:1.0.0"], ["daftar-web", 2, "daftar-web:1.0.0"]]) {
    let d;
    try {
      d = kubectlJson(["get", "deployment", name, "-n", NS]);
    } catch {
      assert.fail(`Deployment ${name} not found in kapra: apply the folder`);
    }
    assert.equal(d.status?.availableReplicas ?? 0, want, `Deployment ${name}: ${d.status?.availableReplicas ?? 0} available, expected ${want} (kubectl get pods -n kapra)`);
    if (image) {
      const c = d.spec.template.spec.containers[0];
      assert.equal(c.image, image, `Deployment ${name}: image ${c.image}, expected ${image}`);
      assert.ok((c.ports ?? []).some((p) => p.containerPort === 8080), `Deployment ${name}: no container port 8080`);
    }
  }
  passed.add("replicas");
});

test("live: each EndpointSlice lists its Pods on the right port", live, () => {
  needGuard();
  for (const [svc, count, port] of [["postgres", 1, 5432], ["daftar-api", 3, 8080], ["daftar-web", 2, 8080]]) {
    const e = readyEndpoints(svc);
    assert.equal(e.ready, count, `EndpointSlice of ${svc}: ${e.ready} ready addresses, expected ${count}; compare the Service selector with kubectl get pods -n kapra --show-labels`);
    assert.ok(e.ports.includes(port), `EndpointSlice of ${svc}: port ${e.ports.join(", ") || "unset"}, expected ${port}; check targetPort`);
    if (svc === "daftar-api") measured.api_endpoints_count = e.ready;
  }
  passed.add("endpoints");
});

test("live: DB_URL names postgres and holds no password; DB_PASSWORD comes from kapra-db", live, () => {
  needGuard();
  const d = kubectlJson(["get", "deployment", "daftar-api", "-n", NS]);
  const c = d.spec.template.spec.containers[0];
  const url = envOf(c, "DB_URL")?.value ?? "";
  assert.match(url, DB_URL, `daftar-api: DB_URL is ${JSON.stringify(url)} in the cluster`);
  const ref = envOf(c, "DB_PASSWORD")?.valueFrom?.secretKeyRef;
  assert.deepEqual({ name: ref?.name, key: ref?.key }, { name: "kapra-db", key: "password" }, "daftar-api: DB_PASSWORD must come from kapra-db / password");
  let b64 = "";
  try {
    b64 = kubectl(["get", "secret", "kapra-db", "-n", NS, "-o", "jsonpath={.data.password}"]);
  } catch {
    assert.fail("Secret kapra-db not found in kapra: kubectl create secret generic kapra-db -n kapra --from-literal=password=<made-up value>");
  }
  const length = Buffer.from(b64, "base64").length; // the length only; the value is never printed or kept
  assert.ok(length >= 8, `Secret kapra-db: the key password holds ${length} characters; use a made-up value of 8 or more`);
  passed.add("db");
});

test("live: API_URL is http://daftar-api, and only daftar-web is a LoadBalancer", live, () => {
  needGuard();
  const d = kubectlJson(["get", "deployment", "daftar-web", "-n", NS]);
  const url = envOf(d.spec.template.spec.containers[0], "API_URL")?.value ?? "";
  assert.match(url, API_URL, `daftar-web: API_URL is ${JSON.stringify(url)} in the cluster`);
  const svcs = kubectlJson(["get", "services", "-n", NS]).items;
  const doors = svcs.filter((s) => s.spec.type === "LoadBalancer").map((s) => s.metadata.name);
  assert.deepEqual(doors, ["daftar-web"], `LoadBalancer Services in kapra: ${doors.join(", ") || "none"}; only daftar-web may be one`);
  for (const [name, port] of [["postgres", 5432], ["daftar-api", 80]]) {
    const s = svcs.find((x) => x.metadata.name === name);
    assert.ok(s, `Service ${name} not found in kapra`);
    assert.equal(s.spec.type, "ClusterIP", `Service ${name} is ${s.spec.type}, expected ClusterIP`);
    assert.equal(s.spec.ports[0].port, port, `Service ${name} listens on ${s.spec.ports[0].port}, expected ${port}`);
  }
  passed.add("web");
});

test("live: kubectl diff -f kapra/ prints nothing", live, () => {
  needGuard();
  const clean = diffClean();
  measured.diff_clean = clean;
  assert.ok(clean, "kubectl diff shows a difference: change the file, not the cluster, then apply the folder");
  passed.add("diff");
});

test("live: GET /items on the api answers 200", live, async () => {
  needGuard();
  const status = await itemsStatus();
  measured.items_status_code = status;
  assert.equal(status, 200, `GET /items through service/daftar-api answered ${status}: check DB_URL, DB_PASSWORD and the postgres Service`);
  passed.add("items");
});

test("live: the page answers 200 through the door", live, async () => {
  needGuard();
  const web = await webStatus();
  measured.web_status_code = web.status;
  assert.equal(web.status, 200, `GET / on ${web.url} answered ${web.status}: a 502 means the page could not get the items; check API_URL`);
  assert.ok(web.version, "the answer has no x-web-version header: is the door in front of daftar-web?");
  passed.add("door");
});

test("live: every check passed, facts written", live, () => {
  const want = ["guard", "replicas", "endpoints", "db", "web", "diff", "items", "door"];
  const missing = want.filter((w) => !passed.has(w));
  assert.deepEqual(missing, [], `fix the failed checks above first; no facts written (failed: ${missing.join(", ")})`);
  const facts = readFacts();
  const add = {
    [`l${LAB}.items_status_code`]: measured.items_status_code,
    [`l${LAB}.web_status_code`]: measured.web_status_code,
    [`l${LAB}.api_endpoints_count`]: measured.api_endpoints_count,
    [`l${LAB}.diff_clean`]: measured.diff_clean,
    [`l${LAB}.passed`]: true,
  };
  if (facts[`l${LAB}.minutes`] === undefined) add[`l${LAB}.minutes`] = minutesSince(facts[`l${LAB}.started_at`]);
  writeFacts(add);
});
