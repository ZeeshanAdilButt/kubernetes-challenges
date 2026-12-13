// Lab 21.3: one app, two environments. The lab's shared logic, used by start.mjs and test.mjs,
// and a script of its own:
//
//   node challenges/lab-21-3-two-environments/run.mjs
//
// It runs the context guard first (kind-kc-c21 only), then reads what runs now: the ready
// replicas in daftar-dev and daftar-prod, and GET /config of one Pod in each through a
// port-forward. It writes those numbers to facts.json, but never l21.3.minutes or
// l21.3.passed: only a full pass of test.mjs writes those. It applies nothing.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, httpGet, kubectl, kubectlJson, kubectlRun, portForward, waitFor } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";

export const LAB = "21.3";
export const MODULE = 21;
export const here = path.dirname(fileURLToPath(import.meta.url));

/** The contract of the chapter, per environment. */
export const ENVS = {
  dev: { ns: "daftar-dev", replicas: 1, logLevel: "debug", pageSize: 5 },
  prod: { ns: "daftar-prod", replicas: 3, logLevel: "warn", pageSize: 40 },
};

/** The value committed in prod/secret.yaml (made up). In history by design, never scanned for. */
export const OLD_PROD_PASSWORD = "fake-old-prod-password";
/** The made-up value start.mjs gives the dev copy's Secret, by command, as the copies expect. */
export const OLD_DEV_PASSWORD = "fake-old-dev-password";

export const HASHED_CONFIG = /^daftar-config-[a-z0-9]{10}$/;
export const HASHED_DB = /^daftar-db-[a-z0-9]{10}$/;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** Writes l21.3.started_at unless it exists (again: overwrite). Returns the time in use. */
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
// start.mjs: apply the two copies as they run today

/** True when the copies dev/ and prod/ are still in the folder. */
export function copiesPresent(dir = labDir()) {
  return ["dev", "prod"].every((d) => fs.existsSync(path.join(dir, d, "deployment.yaml")));
}

/**
 * Applies dev/ and prod/ as they are, with the dev Secret the copies expect (created by
 * command), and waits for both rollouts. Needs the guard. Returns false when the copies are gone.
 */
export async function applyCopies(dir = labDir(), log = console.log) {
  if (!copiesPresent(dir)) return false;
  for (const env of ["dev", "prod"]) kubectl(["apply", "-f", path.join(dir, env, "namespace.yaml")]);
  for (const ns of [ENVS.dev.ns, ENVS.prod.ns]) {
    await waitFor(() => kubectlRun(["get", "serviceaccount", "default", "-n", ns]).code === 0, 60000, { message: `no ServiceAccount default in ${ns} after 60 s` });
  }
  const secret = kubectl(["create", "secret", "generic", "daftar-db", "-n", ENVS.dev.ns, `--from-literal=DB_PASSWORD=${OLD_DEV_PASSWORD}`, "--dry-run=client", "-o", "yaml"]);
  kubectl(["apply", "-f", "-"], { input: secret });
  log(`Secret daftar-db created in ${ENVS.dev.ns} by command (a made-up value)`);
  for (const env of ["dev", "prod"]) {
    kubectl(["apply", "-f", path.join(dir, env)]);
    log(`applied ${env}/`);
  }
  for (const ns of [ENVS.dev.ns, ENVS.prod.ns]) {
    kubectl(["rollout", "status", "deployment/daftar-api", "-n", ns, "--timeout=120s"]);
    log(`deployment/daftar-api in ${ns} rolled out`);
  }
  return true;
}

// ---------------------------------------------------------------------------
// Builds and the cluster

/** kubectl kustomize <dir>: { code, docs, stderr }. Local only; needs kubectl, no cluster. */
export function build(overlayDir) {
  const r = kubectlRun(["kustomize", overlayDir]);
  if (r.code !== 0) return { code: r.code, docs: [], stderr: (r.stderr || r.stdout).trim() };
  return { code: 0, docs: parseAll(r.stdout).filter((d) => d && typeof d === "object"), stderr: "" };
}

/** True when kubectl diff -k <dir> exits 0. Throws on a kubectl error (exit above 1). */
export function diffClean(overlayDir) {
  const r = kubectlRun(["diff", "-k", overlayDir]);
  if (r.code === 0) return true;
  if (r.code === 1) return false;
  throw new Error(`kubectl diff -k ${overlayDir} failed (exit ${r.code}): ${(r.stderr || r.stdout).trim()}`);
}

/** The ConfigMap and Secret names a Pod spec refers to (variables, envFrom and volumes). */
export function templateRefs(podSpec = {}) {
  const configMaps = new Set();
  const secrets = new Set();
  for (const c of [...(podSpec.containers ?? []), ...(podSpec.initContainers ?? [])]) {
    for (const e of c.env ?? []) {
      if (e.valueFrom?.configMapKeyRef?.name) configMaps.add(e.valueFrom.configMapKeyRef.name);
      if (e.valueFrom?.secretKeyRef?.name) secrets.add(e.valueFrom.secretKeyRef.name);
    }
    for (const f of c.envFrom ?? []) {
      if (f.configMapRef?.name) configMaps.add(f.configMapRef.name);
      if (f.secretRef?.name) secrets.add(f.secretRef.name);
    }
  }
  for (const v of podSpec.volumes ?? []) {
    if (v.configMap?.name) configMaps.add(v.configMap.name);
    if (v.secret?.secretName) secrets.add(v.secret.secretName);
    for (const s of v.projected?.sources ?? []) {
      if (s.configMap?.name) configMaps.add(s.configMap.name);
      if (s.secret?.name) secrets.add(s.secret.name);
    }
  }
  return { configMaps: [...configMaps], secrets: [...secrets] };
}

/** The pageSize in the config.json of a ConfigMap object, or null. */
export function pageSizeOf(configMap) {
  try {
    return JSON.parse(configMap?.data?.["config.json"] ?? "null")?.pageSize ?? null;
  } catch {
    return null;
  }
}

/** The Deployment daftar-api in a namespace, or null. Needs the guard. */
export function deployment(ns) {
  const r = kubectlRun(["get", "deployment", "daftar-api", "-n", ns, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

/** GET /config of one Pod of deployment/daftar-api in a namespace, through a port-forward. */
export async function getConfig(ns) {
  const pf = await portForward("deployment/daftar-api", 8080, { namespace: ns });
  try {
    const res = await httpGet(`${pf.url}/config`, { timeoutMs: 5000 });
    if (res.status !== 200 || !res.json) throw new Error(`GET /config in ${ns} answered ${res.status}`);
    return res.json;
  } finally {
    await pf.stop();
  }
}

/**
 * The ReplicaSets owned by the Deployment daftar-api in ns, and the current one (the one whose
 * revision annotation matches the Deployment's). Needs the guard.
 */
export function replicaSets(ns) {
  const d = deployment(ns);
  if (!d) return { owned: [], current: null };
  const list = kubectlJson(["get", "replicasets", "-n", ns]).items ?? [];
  const owned = list.filter((rs) => (rs.metadata.ownerReferences ?? []).some((o) => o.uid === d.metadata.uid));
  const rev = d.metadata.annotations?.["deployment.kubernetes.io/revision"];
  const current = owned.find((rs) => rs.metadata.annotations?.["deployment.kubernetes.io/revision"] === rev) ?? null;
  return { owned, current };
}

// ---------------------------------------------------------------------------
// db.env and Git

/** Reads DB_PASSWORD from a db.env file: { exists, value, hasCR }. */
export function readDbEnv(file) {
  if (!fs.existsSync(file)) return { exists: false, value: null, hasCR: false };
  const text = fs.readFileSync(file, "utf8");
  let value = null;
  for (const line of text.split("\n")) {
    const l = line.replace(/\r$/, "");
    if (!l.trim() || l.trimStart().startsWith("#")) continue;
    const i = l.indexOf("=");
    if (i > 0 && l.slice(0, i).trim() === "DB_PASSWORD") value = l.slice(i + 1);
  }
  return { exists: true, value, hasCR: text.includes("\r") };
}

/** Runs git in a folder: { code, stdout, stderr }. */
export function git(args, cwd = labDir()) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.error) return { code: r.error.code === "ENOENT" ? 127 : 1, stdout: "", stderr: r.error.code === "ENOENT" ? "git: command not found" : String(r.error.message) };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** The top folder of the Git repository the lab folder is in, or null. */
export function repoTop(dir = labDir()) {
  const r = git(["rev-parse", "--show-toplevel"], dir);
  return r.code === 0 ? r.stdout.trim() : null;
}

function countIn(text, needle) {
  if (!needle) return 0;
  let n = 0;
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) n += 1;
  return n;
}

/**
 * Occurrences of a value in the tracked text files of the repository (git grep) and in the
 * whole history of every branch (git log --all -p, limited to the commits that add or remove it).
 * Prints nothing of the value.
 */
export function scanHits(value, top) {
  const grep = git(["grep", "--no-color", "-I", "-F", "-o", "-h", "-e", value], top);
  if (grep.code > 1) throw new Error(`git grep failed: ${grep.stderr.trim()}`);
  const tracked = grep.code === 0 ? grep.stdout.split("\n").filter(Boolean).length : 0;
  const log = git(["log", "--all", "-p", "--no-color", `-S${value}`], top);
  if (log.code !== 0) throw new Error(`git log failed: ${log.stderr.trim()}`);
  return { tracked, history: countIn(log.stdout, value) };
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
  for (const [env, want] of Object.entries(ENVS)) {
    const d = deployment(want.ns);
    if (!d) {
      console.log(`${env}: no Deployment daftar-api in ${want.ns}`);
      continue;
    }
    const ready = d.status?.readyReplicas ?? 0;
    const refs = templateRefs(d.spec.template.spec);
    const cfg = await getConfig(want.ns);
    console.log(`${env}: ${ready} ready of ${d.spec.replicas}, image ${d.spec.template.spec.containers[0].image}, ConfigMap ${refs.configMaps.join(", ") || "none"}, Secret ${refs.secrets.join(", ") || "none"}`);
    console.log(`${env}: GET /config logLevel ${cfg.logLevel}, pageSize ${cfg.config?.pageSize ?? "none"}, dbPasswordSet ${cfg.dbPasswordSet}`);
    add[`l${LAB}.${env}_log_level`] = cfg.logLevel;
    if (env === "prod") {
      add[`l${LAB}.prod_page_size`] = cfg.config?.pageSize ?? null;
      add[`l${LAB}.prod_ready_replicas`] = ready;
    }
  }
  if (Object.keys(add).length) {
    writeFacts(add);
    console.log("facts written: node toolkit/facts.js l21.3");
  }
}
