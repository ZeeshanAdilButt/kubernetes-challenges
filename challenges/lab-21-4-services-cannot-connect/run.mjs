// Lab 21.4: services that cannot find each other. The lab's shared logic, used by start.mjs and
// test.mjs, and a script of its own:
//
//   node challenges/lab-21-4-services-cannot-connect/run.mjs
//
// It runs the context guard first (kind-kc-c21 only), then reads each hop as it is now: where
// the Services daftar-web live, the ready endpoints of daftar-web, daftar-api and postgres,
// GET /items through a port-forward to the api, GET / through the door (if it has an address
// within 30 s) and the entries of evidence.md. It writes the measured numbers to facts.json, but
// never l21.4.minutes or l21.4.passed: only a full pass of test.mjs writes those. It applies
// nothing and changes nothing.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectl, kubectlJson, kubectlRun, portForward, serviceAddress, waitFor } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";

export const LAB = "21.4";
export const MODULE = 21;
export const NS = "kapra";
export const DATA_NS = "kapra-data";
export const here = path.dirname(fileURLToPath(import.meta.url));

/** The made-up password of this lab's throwaway database, created by command in start.mjs. */
export const LAB_PASSWORD = "fake-lab-password-21";
export const PROBE_IMAGE = "busybox:1.37.0";
export const PROBE_LABEL = "kc.lab=lab-21-4-probe";

/** The four hops of evidence.md, from the door inward. */
export const HOPS = ["door", "web-to-api", "api-selector", "api-to-db"];

export const API_URL = /^http:\/\/daftar-api(\.kapra(\.svc(\.cluster\.local)?)?)?(:80)?\/?$/;
export const DB_URL = /^postgres:\/\/kapra@postgres\.kapra-data(\.svc(\.cluster\.local)?)?:5432\/kapra$/;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** Writes l21.4.started_at unless it exists (again: overwrite). Returns the time in use. */
export function startLab({ again = false, now = new Date() } = {}) {
  const key = `l${LAB}.started_at`;
  const existing = readFacts()[key];
  if (existing && !again) return { startedAt: existing, written: false };
  const startedAt = now.toISOString();
  writeFacts({ [key]: startedAt });
  return { startedAt, written: true };
}

/** Whole minutes between an ISO time and now. */
export function minutesSince(iso, now = new Date()) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`l${LAB}.started_at is not a time: ${JSON.stringify(iso)}; run start.mjs --again`);
  return Math.max(0, Math.round((now.getTime() - t) / 60000));
}

// ---------------------------------------------------------------------------
// start.mjs: the state after the busy week

/** True when every object in the file names its namespace. */
function namesNamespace(file) {
  const docs = parseAll(fs.readFileSync(file, "utf8")).filter((d) => d && typeof d === "object");
  return docs.length > 0 && docs.every((d) => d.metadata?.namespace);
}

/**
 * Applies the manifests as the team left them: the namespaces, the Secret kapra-db in both
 * (by command, a made-up value), postgres, the api and the web Deployment, and the door with
 * -n default (as the team did: the file names no namespace). Waits for the three rollouts.
 */
export async function applyBroken(dir = labDir(), log = console.log) {
  const k = (f) => path.join(dir, "kapra", f);
  kubectl(["apply", "-f", k("namespaces.yaml")]);
  for (const ns of [NS, DATA_NS]) {
    await waitFor(() => kubectlRun(["get", "serviceaccount", "default", "-n", ns]).code === 0, 60000, { message: `no ServiceAccount default in ${ns} after 60 s` });
    const secret = kubectl(["create", "secret", "generic", "kapra-db", "-n", ns, `--from-literal=password=${LAB_PASSWORD}`, "--dry-run=client", "-o", "yaml"]);
    kubectl(["apply", "-f", "-"], { input: secret });
  }
  log(`Secret kapra-db created in ${NS} and ${DATA_NS} by command (a made-up value)`);
  for (const f of ["postgres.yaml", "api.yaml", "web.yaml"]) kubectl(["apply", "-f", k(f)]);
  const door = k("web-service.yaml");
  if (namesNamespace(door)) kubectl(["apply", "-f", door]);
  else kubectl(["apply", "-f", door, "-n", "default"]);
  log("applied kapra/ as the team left it");
  for (const [ns, name] of [[DATA_NS, "postgres"], [NS, "daftar-api"], [NS, "daftar-web"]]) {
    kubectl(["rollout", "status", `deployment/${name}`, "-n", ns, "--timeout=120s"]);
  }
}

// ---------------------------------------------------------------------------
// Reading the hops

/** A Service, or null. Needs the guard. */
export function service(name, ns) {
  const r = kubectlRun(["get", "service", name, "-n", ns, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

/** A Deployment, or null. Needs the guard. */
export function deployment(name, ns) {
  const r = kubectlRun(["get", "deployment", name, "-n", ns, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

/** The namespaces that hold a Service of this name. Needs the guard. */
export function serviceNamespaces(name) {
  const list = kubectlJson(["get", "services", "-A"]).items ?? [];
  return list.filter((s) => s.metadata.name === name).map((s) => s.metadata.namespace);
}

/** Ready addresses, ports and target Pod names of the EndpointSlices of a Service. */
export function readyEndpoints(svc, ns) {
  const list = kubectlJson(["get", "endpointslices", "-n", ns, "-l", `kubernetes.io/service-name=${svc}`]);
  let ready = 0;
  const ports = new Set();
  const pods = [];
  for (const slice of list.items ?? []) {
    for (const ep of slice.endpoints ?? []) {
      if (ep.conditions?.ready === false) continue;
      ready += (ep.addresses ?? []).length;
      if (ep.targetRef?.name) pods.push(ep.targetRef.name);
    }
    for (const p of slice.ports ?? []) if (p.port) ports.add(p.port);
  }
  return { ready, ports: [...ports], pods };
}

/** The value of a plain env variable of the first container of a Deployment object. */
export function envValue(deploy, name) {
  const c = deploy?.spec?.template?.spec?.containers?.[0];
  return (c?.env ?? []).find((e) => e.name === name)?.value;
}

/** True when kubectl diff -f <dir>/kapra/ exits 0. Throws on a kubectl error. */
export function diffClean(dir = labDir()) {
  const r = kubectlRun(["diff", "-f", path.join(dir, "kapra")]);
  if (r.code === 0) return true;
  if (r.code === 1) return false;
  throw new Error(`kubectl diff failed (exit ${r.code}): ${(r.stderr || r.stdout).trim()}`);
}

/** GET /items through a port-forward to service/daftar-api port 80. Returns the status code. */
export async function itemsStatus() {
  const pf = await portForward("service/daftar-api", 80, { namespace: NS });
  try {
    const res = await httpGet(`${pf.url}/items`, { timeoutMs: 5000 });
    return res.status;
  } finally {
    await pf.stop();
  }
}

/** GET / through the door (the LoadBalancer Service daftar-web in kapra). Returns { status, version, url, via }. */
export async function webStatus({ timeoutMs = 60000 } = {}) {
  let addr;
  try {
    addr = await serviceAddress("daftar-web", { namespace: NS, kind: "service", timeoutMs });
  } catch (err) {
    throw new Error(`no address for the door daftar-web in kapra: is cloud-provider-kind running in a second terminal, and is the node label removed? (${err.message})`);
  }
  const res = await httpGet(`${addr.url}/`, { timeoutMs: 5000 });
  return { status: res.status, version: res.headers["x-web-version"] ?? null, url: addr.url, via: addr.via };
}

/**
 * A throwaway Pod in kapra (busybox) calls http://daftar-api/ and looks up the full name of the database Service,
 * then is deleted. Returns { wgetOk, nslookupExit, logs }.
 */
export async function probeInside() {
  const name = `l21-4-probe-${Date.now().toString(36)}`;
  const script = [
    "if wget -q -O - -T 3 http://daftar-api/ >/dev/null 2>&1; then echo wget=ok; else echo wget=failed; fi",
    "nslookup postgres.kapra-data.svc.cluster.local",
    "echo nslookup_exit=$?",
  ].join("; ");
  kubectl(["run", name, "-n", NS, "--restart=Never", `--image=${PROBE_IMAGE}`, "--labels", PROBE_LABEL, "--command", "--", "sh", "-c", script]);
  try {
    await waitFor(() => {
      const p = kubectlJson(["get", "pod", name, "-n", NS]);
      return ["Succeeded", "Failed"].includes(p.status?.phase);
    }, 120000, { intervalMs: 2000, message: `the probe Pod ${name} did not finish within 120 s (kubectl describe pod ${name} -n kapra)` });
    const logs = kubectl(["logs", name, "-n", NS]);
    const m = logs.match(/nslookup_exit=(\d+)/);
    return { wgetOk: /wget=ok/.test(logs), nslookupExit: m ? Number(m[1]) : null, logs };
  } finally {
    kubectlRun(["delete", "pod", name, "-n", NS, "--ignore-not-found", "--wait=false"]);
  }
}

// ---------------------------------------------------------------------------
// evidence.md

/** The entries of evidence.md: { <hop>: { symptom, evidence, fix } } for each "## <hop>" heading. */
export function parseEvidence(text) {
  const out = {};
  let cur = null;
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) {
      cur = h[1];
      out[cur] = { symptom: "", evidence: "", fix: "" };
      continue;
    }
    const m = line.match(/^\s*(Symptom|Evidence|Fix):\s*(.*)$/i);
    if (cur && m) out[cur][m[1].toLowerCase()] = m[2].trim();
  }
  return out;
}

/** How many of the four hops have an Evidence line that names a kubectl command. */
export function evidenceEntries(entries) {
  return HOPS.filter((h) => /\bkubectl\b/.test(entries[h]?.evidence ?? "")).length;
}

export function readEvidence(dir = labDir()) {
  const file = path.join(dir, "evidence.md");
  return fs.existsSync(file) ? parseEvidence(fs.readFileSync(file, "utf8")) : null;
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  guard(MODULE);
  const add = {};
  console.log(`Service daftar-web lives in: ${serviceNamespaces("daftar-web").join(", ") || "no namespace"}`);
  for (const [svc, ns] of [["daftar-web", NS], ["daftar-api", NS], ["postgres", DATA_NS]]) {
    const e = service(svc, ns) ? readyEndpoints(svc, ns) : null;
    console.log(`${svc} in ${ns}: ${e ? `${e.ready} ready endpoints on port ${e.ports.join(", ") || "unset"}` : "no such Service"}`);
  }
  try {
    const items = await itemsStatus();
    console.log(`GET /items through service/daftar-api: ${items}`);
    add[`l${LAB}.items_status_code`] = items;
  } catch (err) {
    console.log(`GET /items through service/daftar-api: no answer (${err.message})`);
  }
  try {
    const web = await webStatus({ timeoutMs: 30000 });
    console.log(`GET / through the door (${web.via} ${web.url}): ${web.status}`);
    add[`l${LAB}.web_status_code`] = web.status;
  } catch (err) {
    console.log(`GET / through the door: no answer (${err.message})`);
  }
  const ev = readEvidence();
  if (ev) {
    add[`l${LAB}.evidence_entries`] = evidenceEntries(ev);
    console.log(`evidence.md: ${add[`l${LAB}.evidence_entries`]} of 4 entries name a kubectl command`);
  }
  if (Object.keys(add).length) {
    writeFacts(add);
    console.log("facts written: node toolkit/facts.js l21.4");
  }
}
