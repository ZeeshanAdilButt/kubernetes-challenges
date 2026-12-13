// Lab 21.2: ship and expose a three-service app. The lab's measurements, shared by start.mjs
// and test.mjs, and a script of its own:
//
//   node challenges/lab-21-2-ship-and-expose/run.mjs
//
// It runs the context guard first (kind-kc-c21 only), then measures what the test measures:
// GET /items through the api Service, GET / through the door, the ready api endpoints and
// kubectl diff on kapra/. It writes those numbers to facts.json, but never l21.2.minutes or
// l21.2.passed: only a full pass of test.mjs writes those. It applies nothing.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectlJson, kubectlRun, portForward, serviceAddress } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";

export const LAB = "21.2";
export const MODULE = 21;
export const NS = "kapra";
export const here = path.dirname(fileURLToPath(import.meta.url));

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** Writes l21.2.started_at unless it exists (again: overwrite). Returns the time in use. */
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

/** Ready addresses and ports of the EndpointSlices of a Service. */
export function readyEndpoints(service) {
  const list = kubectlJson(["get", "endpointslices", "-n", NS, "-l", `kubernetes.io/service-name=${service}`]);
  let ready = 0;
  const ports = new Set();
  for (const slice of list.items ?? []) {
    for (const ep of slice.endpoints ?? []) {
      if (ep.conditions?.ready === false) continue;
      ready += (ep.addresses ?? []).length;
    }
    for (const p of slice.ports ?? []) if (p.port) ports.add(p.port);
  }
  return { ready, ports: [...ports] };
}

/** True when kubectl diff -f <dir>/kapra/ exits 0 (no difference). Throws on a kubectl error. */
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

/** GET / through the door (the LoadBalancer Service daftar-web). Returns { status, version, url, via }. */
export async function webStatus({ timeoutMs = 60000 } = {}) {
  let addr;
  try {
    addr = await serviceAddress("daftar-web", { namespace: NS, kind: "service", timeoutMs });
  } catch (err) {
    throw new Error(`no address for the door daftar-web: start cloud-provider-kind in a second terminal and remove the node label (${err.message})`);
  }
  const res = await httpGet(`${addr.url}/`, { timeoutMs: 5000 });
  return { status: res.status, version: res.headers["x-web-version"] ?? null, url: addr.url, via: addr.via };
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
  const api = readyEndpoints("daftar-api");
  const clean = diffClean();
  const items = await itemsStatus();
  const web = await webStatus();
  console.log(`GET /items through service/daftar-api: ${items}`);
  console.log(`GET / through the door (${web.via} ${web.url}): ${web.status}, x-web-version ${web.version ?? "missing"}`);
  console.log(`daftar-api ready endpoints: ${api.ready} on port ${api.ports.join(", ") || "none"}`);
  console.log(`kubectl diff -f kapra/: ${clean ? "nothing" : "shows a difference"}`);
  writeFacts({
    [`l${LAB}.items_status_code`]: items,
    [`l${LAB}.web_status_code`]: web.status,
    [`l${LAB}.api_endpoints_count`]: api.ready,
    [`l${LAB}.diff_clean`]: clean,
  });
  console.log("facts written: node toolkit/facts.js l21.2");
}
