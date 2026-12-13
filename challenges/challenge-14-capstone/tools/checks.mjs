// tools/checks.mjs: the checks that define "done" for the capstone, shared by the part tests
// and by part 4's checklist. Node 24 ESM, no dependencies. It never talks to a cluster:
// it renders your Kustomize folder (kubectl kustomize) or your chart (helm template) on your
// machine, reads your files, and reads facts.json.
//
// Every check returns { name, group, ok, msg }. The groups are the rubric's scored lines:
// run, secure, ship, rollout, break, defend.
//
// Do not change this file: the capstone checker compares tools/* with the template.

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseMemBytes } from "../../../toolkit/kube.js";
import { parse, parseAll } from "../../../toolkit/yaml.js";

export const CHALLENGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO = path.resolve(CHALLENGE, "..", "..");
export const REL = "challenges/challenge-14-capstone";
export const MANIFESTS = path.join(CHALLENGE, "kapra", "manifests");
export const CHART = path.join(CHALLENGE, "kapra", "chart");
export const VALUES_DIR = path.join(CHALLENGE, "kapra", "values");
export const WORKFLOW = path.join(REPO, ".github", "workflows", "kapra.yml");
export const MEMORY_CAP_MIB = 1536;

const MI = 1024 * 1024;

// ---------------------------------------------------------------------------
// Small helpers

/** Runs fn and turns a thrown error into a failed check. */
export function check(group, name, fn) {
  try {
    const r = fn();
    if (r === false) return { group, name, ok: false, msg: `${name}: not met` };
    return { group, name, ok: true, msg: "" };
  } catch (err) {
    return { group, name, ok: false, msg: err.message };
  }
}

/** Throws msg unless cond is true. */
export function need(cond, msg) {
  if (!cond) throw new Error(msg);
}

function run(cmd, args, opts = {}) {
  const bin = cmd === "kubectl" ? process.env.KC_KUBECTL || "kubectl" : cmd === "helm" ? process.env.KC_HELM || "helm" : cmd;
  const r = spawnSync(bin, args, { encoding: "utf8", maxBuffer: 64 * MI, ...opts });
  if (r.error && r.error.code === "ENOENT") return { code: 127, stdout: "", stderr: `${cmd}: command not found`, missing: true };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

export function readText(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return null; }
}

/** The documents of a YAML text, objects only. */
export function docsOf(text) {
  return parseAll(String(text).replace(/\r\n/g, "\n")).filter((d) => d && typeof d === "object");
}

export const find = (docs, kind, name) => docs.find((d) => d.kind === kind && (name === undefined || d.metadata?.name === name)) ?? null;
export const all = (docs, kind) => docs.filter((d) => d.kind === kind);

/** The Pod spec of a workload or Pod document. */
export function podSpec(d) {
  if (d.kind === "Pod") return d.spec ?? {};
  if (d.kind === "CronJob") return d.spec?.jobTemplate?.spec?.template?.spec ?? {};
  return d.spec?.template?.spec ?? null;
}

export function podLabels(d) {
  if (d.kind === "Pod") return d.metadata?.labels ?? {};
  return d.spec?.template?.metadata?.labels ?? {};
}

const WORKLOADS = ["Deployment", "StatefulSet", "DaemonSet", "Job", "CronJob", "Pod", "ReplicaSet"];
export const workloads = (docs) => docs.filter((d) => WORKLOADS.includes(d.kind) && podSpec(d));

const isTestHook = (d) => String(d.metadata?.annotations?.["helm.sh/hook"] ?? "").split(",").map((s) => s.trim()).includes("test");

/** The memory limit one Pod of a workload holds, in bytes: max(sum of containers, largest init). */
export function podMemoryLimit(spec) {
  const lim = (c) => parseMemBytes(c.resources?.limits?.memory);
  const app = (spec.containers ?? []).reduce((s, c) => s + lim(c), 0);
  const init = Math.max(0, ...(spec.initContainers ?? []).map(lim));
  return Math.max(app, init);
}

// ---------------------------------------------------------------------------
// Rendering

const CLUSTER_SCOPED = new Set(["Namespace", "ClusterRole", "ClusterRoleBinding", "PersistentVolume", "StorageClass", "CustomResourceDefinition", "ValidatingWebhookConfiguration", "MutatingWebhookConfiguration", "ValidatingAdmissionPolicy", "ValidatingAdmissionPolicyBinding", "PriorityClass", "GatewayClass", "IngressClass", "RuntimeClass"]);

/** Kustomize's name suffix: the first 10 hex characters of a sha256, with 0 1 3 a e swapped for g h k m t. */
function nameHash(obj) {
  const hex = createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 10);
  return hex.replace(/[013ae]/g, (c) => ({ 0: "g", 1: "h", 3: "k", a: "m", e: "t" })[c]);
}

function readEnvFile(file) {
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1);
  }
  return out;
}

/** Replaces generated ConfigMap and Secret names inside every Pod spec. */
function rewriteRefs(spec, names) {
  const fix = (obj, key) => { if (obj && typeof obj[key] === "string" && names[obj[key]]) obj[key] = names[obj[key]]; };
  for (const v of spec.volumes ?? []) {
    fix(v.configMap, "name");
    fix(v.secret, "secretName");
    for (const s of v.projected?.sources ?? []) { fix(s.configMap, "name"); fix(s.secret, "name"); }
  }
  for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) {
    for (const e of c.env ?? []) { fix(e.valueFrom?.secretKeyRef, "name"); fix(e.valueFrom?.configMapKeyRef, "name"); }
    for (const e of c.envFrom ?? []) { fix(e.secretRef, "name"); fix(e.configMapRef, "name"); }
  }
}

/**
 * A small built-in Kustomize, used only when kubectl is not installed (the capstone's own
 * build machine had none). It knows resources (files), namespace, configMapGenerator and
 * secretGenerator (files, envs, literals), generatorOptions.disableNameSuffixHash, and the
 * reference rewrite in Pod specs. kubectl kustomize is the real thing; when kubectl is on
 * the PATH, it is always used.
 */
export function builtInKustomize(dir) {
  const k = parse(fs.readFileSync(path.join(dir, "kustomization.yaml"), "utf8")) ?? {};
  const docs = [];
  for (const r of k.resources ?? []) {
    const p = path.join(dir, r);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) throw new Error(`the built-in render reads only files listed under resources; ${r} is not a file`);
    docs.push(...docsOf(fs.readFileSync(p, "utf8")));
  }
  const names = {};
  const gen = (kind, list) => {
    for (const g of list ?? []) {
      const data = {};
      for (const f of g.files ?? []) {
        const [key, file] = String(f).includes("=") ? String(f).split("=") : [path.basename(f), f];
        data[key] = fs.readFileSync(path.join(dir, file), "utf8");
      }
      for (const f of g.envs ?? (g.env ? [g.env] : [])) Object.assign(data, readEnvFile(path.join(dir, f)));
      for (const l of g.literals ?? []) { const i = l.indexOf("="); data[l.slice(0, i)] = l.slice(i + 1); }
      const disable = g.options?.disableNameSuffixHash ?? k.generatorOptions?.disableNameSuffixHash;
      const obj = { apiVersion: "v1", kind, metadata: { name: g.name } };
      if (kind === "Secret") {
        obj.type = g.type ?? "Opaque";
        obj.data = Object.fromEntries(Object.entries(data).map(([a, b]) => [a, Buffer.from(b).toString("base64")]));
      } else {
        obj.data = data;
      }
      const final = disable ? g.name : `${g.name}-${nameHash(obj)}`;
      obj.metadata.name = final;
      names[g.name] = final;
      docs.push(obj);
    }
  };
  gen("ConfigMap", k.configMapGenerator);
  gen("Secret", k.secretGenerator);
  for (const d of docs) {
    if (k.namespace && !CLUSTER_SCOPED.has(d.kind)) d.metadata = { ...d.metadata, namespace: k.namespace };
    const spec = WORKLOADS.includes(d.kind) ? podSpec(d) : null;
    if (spec) rewriteRefs(spec, names);
  }
  return docs;
}

let renderedManifests = null;

/**
 * Renders kapra/manifests with kubectl kustomize (or the built-in render when kubectl is not
 * installed) in a temporary copy. When db.env does not exist (a fresh clone, where Git ignores
 * it), the copy gets db.env.example as db.env, so the render works without your password.
 * Returns { docs, via, error }.
 */
export function renderManifests() {
  if (renderedManifests) return renderedManifests;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-c14-manifests-"));
  try {
    fs.cpSync(MANIFESTS, tmp, { recursive: true });
    const env = path.join(tmp, "db.env");
    if (!fs.existsSync(env) && fs.existsSync(path.join(tmp, "db.env.example"))) fs.copyFileSync(path.join(tmp, "db.env.example"), env);
    const r = run("kubectl", ["kustomize", tmp]);
    if (!r.missing) {
      renderedManifests = r.code === 0
        ? { docs: docsOf(r.stdout), via: "kubectl kustomize" }
        : { docs: [], via: "kubectl kustomize", error: `kubectl kustomize failed: ${(r.stderr || r.stdout).trim().split("\n")[0]}` };
    } else {
      try {
        renderedManifests = { docs: builtInKustomize(tmp), via: "the built-in render (kubectl is not installed)" };
      } catch (err) {
        renderedManifests = { docs: [], via: "the built-in render (kubectl is not installed)", error: `the render failed: ${err.message}` };
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return renderedManifests;
}

/** helm template kapra <chart> -n kapra <args>; { docs, code, stderr, missing }. */
export function renderChart(args = []) {
  const r = run("helm", ["template", "kapra", CHART, "-n", "kapra", ...args]);
  if (r.missing) return { docs: [], code: 127, stderr: r.stderr, missing: true };
  return { docs: r.code === 0 ? docsOf(r.stdout) : [], code: r.code, stderr: r.stderr, text: r.stdout };
}

export function helmLint(args = []) {
  return run("helm", ["lint", "--strict", CHART, ...args]);
}

export const HELM_MISSING = "helm is not installed or not on the PATH: install Helm v4.3.2 (chapter 10.6) and check it with helm version";

// ---------------------------------------------------------------------------
// The contract, on rendered documents (part 1 from Kustomize, part 2 from Helm)

const hasProbe = (c, kind) => Boolean(c?.[kind] && (c[kind].httpGet || c[kind].exec || c[kind].tcpSocket || c[kind].grpc));

function spreadOk(d) {
  return (podSpec(d).topologySpreadConstraints ?? []).some((t) => t.topologyKey === "kubernetes.io/hostname");
}

function imageOk(image) {
  if (!image) return false;
  if (/@sha256:[0-9a-f]{64}$/.test(image)) return true;
  const last = image.slice(image.lastIndexOf("/") + 1);
  return last.includes(":") && !image.endsWith(":latest");
}

/** Resolves a PDB value (number or percent) against a replica count. */
function resolve(v, replicas, roundUp) {
  if (typeof v === "number") return v;
  const m = String(v).match(/^(\d+)%$/);
  if (!m) return Number(v);
  const x = (Number(m[1]) * replicas) / 100;
  return roundUp ? Math.ceil(x) : Math.floor(x);
}

/**
 * The contract checks on a list of rendered documents. opts.source is "kustomize" (part 1:
 * the Namespace, the generated Secret and the plain Job are expected) or "helm" (part 2: no
 * Namespace, no Secret, the Job as a hook).
 */
export function contractChecks(docs, opts = {}) {
  const helm = opts.source === "helm";
  const out = [];
  const add = (group, name, fn) => out.push(check(group, name, fn));
  const kubeDocs = docs.filter((d) => !isTestHook(d));

  if (!helm) {
    add("secure", "the Namespace kapra enforces the restricted profile", () => {
      const ns = find(docs, "Namespace", "kapra");
      need(ns, "there is no Namespace kapra");
      need(ns.metadata?.labels?.["pod-security.kubernetes.io/enforce"] === "restricted", "namespace kapra has no pod-security.kubernetes.io/enforce label with the value restricted");
    });
  }

  const deploy = (name) => {
    const d = find(docs, "Deployment", name);
    need(d, `there is no Deployment ${name}`);
    need(podLabels(d).app === name, `the Pods of Deployment ${name} do not carry the label app: ${name}`);
    return d;
  };

  add("run", "daftar-web: 2 replicas or more, probes, spread", () => {
    const d = deploy("daftar-web");
    need((d.spec?.replicas ?? 1) >= 2, "Deployment daftar-web needs 2 replicas or more");
    const c = podSpec(d).containers?.[0];
    need(hasProbe(c, "readinessProbe") && hasProbe(c, "livenessProbe"), "daftar-web needs a readiness and a liveness probe");
    need(c.livenessProbe?.httpGet?.path !== "/ready", "daftar-web's liveness probe points at /ready: a liveness probe must not depend on readiness (challenge 5 part 2)");
    need(spreadOk(d), "daftar-web has no topologySpreadConstraints item with topologyKey: kubernetes.io/hostname");
  });

  add("run", "daftar-api: no replicas field, probes, spread", () => {
    const d = deploy("daftar-api");
    need(d.spec?.replicas === undefined, "Deployment daftar-api sets spec.replicas: the HPA owns that field, so leave it out");
    const c = podSpec(d).containers?.[0];
    need(hasProbe(c, "readinessProbe") && hasProbe(c, "livenessProbe"), "daftar-api needs a readiness and a liveness probe");
    need(c.livenessProbe?.httpGet?.path !== "/ready", "daftar-api's liveness probe points at /ready: a liveness probe must not depend on readiness (challenge 5 part 2)");
    need(spreadOk(d), "daftar-api has no topologySpreadConstraints item with topologyKey: kubernetes.io/hostname");
  });

  for (const name of ["daftar-web", "daftar-api"]) {
    add("run", `Service ${name}: port 80 to 8080`, () => {
      const s = find(docs, "Service", name);
      need(s, `there is no Service ${name}`);
      need(s.spec?.selector?.app === name, `Service ${name} must select app: ${name}`);
      const p = (s.spec?.ports ?? []).find((x) => x.port === 80);
      need(p && String(p.targetPort) === "8080", `Service ${name} needs port 80 with targetPort 8080`);
    });
  }

  add("run", "HorizontalPodAutoscaler daftar-api", () => {
    const h = find(docs, "HorizontalPodAutoscaler", "daftar-api");
    need(h, "there is no HorizontalPodAutoscaler daftar-api");
    need(h.apiVersion === "autoscaling/v2", "the HPA must use apiVersion autoscaling/v2");
    need(h.spec?.scaleTargetRef?.kind === "Deployment" && h.spec?.scaleTargetRef?.name === "daftar-api", "the HPA must target the Deployment daftar-api");
    need((h.spec?.minReplicas ?? 1) >= 2, "the HPA needs minReplicas 2 or more");
    need(h.spec?.maxReplicas <= 4, "the HPA needs maxReplicas 4 or less");
    need((h.spec?.metrics ?? []).some((m) => m.type === "Resource" && m.resource?.name === "cpu" && m.resource?.target?.type === "Utilization"), "the HPA needs a CPU utilisation target");
  });

  add("run", "StatefulSet postgres with a claim template data", () => {
    const d = find(docs, "StatefulSet", "postgres");
    if (!d && find(docs, "Deployment", "postgres")) throw new Error("postgres is a Deployment: the contract asks for a StatefulSet with a claim template named data");
    need(d, "there is no StatefulSet postgres");
    need(podLabels(d).app === "postgres", "the Pods of StatefulSet postgres do not carry the label app: postgres");
    need(d.spec?.serviceName === "postgres", "StatefulSet postgres must name serviceName: postgres");
    need((d.spec?.volumeClaimTemplates ?? []).some((v) => v.metadata?.name === "data"), "StatefulSet postgres needs a volumeClaimTemplates entry named data (so the claim is data-postgres-0)");
    const c = podSpec(d).containers?.find((x) => /(^|\/)postgres[:@]/.test(x.image ?? "")) ?? podSpec(d).containers?.[0];
    need(/^(docker\.io\/(library\/)?)?postgres:18\.6-alpine(@sha256:[0-9a-f]{64})?$/.test(c?.image ?? "") || (helm && /postgres(:18\.6-alpine)?@sha256:[0-9a-f]{64}$/.test(c?.image ?? "")), `postgres must run postgres:18.6-alpine (or that tag with a digest), not ${c?.image}`);
    need(hasProbe(c, "readinessProbe"), "postgres needs a readiness probe");
  });

  add("run", "Service postgres is headless", () => {
    const s = find(docs, "Service", "postgres");
    need(s, "there is no Service postgres");
    need(s.spec?.clusterIP === "None", "Service postgres must be headless: clusterIP: None");
    need((s.spec?.ports ?? []).some((p) => p.port === 5432), "Service postgres needs port 5432");
    need(s.spec?.selector?.app === "postgres", "Service postgres must select app: postgres");
  });

  add("run", "the migration Job runs migrate.sql from a ConfigMap", () => {
    const jobs = all(docs, "Job").filter((j) => !isTestHook(j));
    const j = helm ? jobs.find((x) => podLabels(x).app === "kapra-migrate") ?? jobs[0] : find(docs, "Job", "kapra-migrate");
    need(j, helm ? "the chart renders no migration Job" : "there is no Job kapra-migrate");
    need(podLabels(j).app === "kapra-migrate", "the migration Job's Pods must carry the label app: kapra-migrate");
    need(j.spec?.backoffLimit !== undefined, "the migration Job must write backoffLimit");
    const cmNames = (podSpec(j).volumes ?? []).map((v) => v.configMap?.name).filter(Boolean);
    need(cmNames.some((n) => { const cm = find(docs, "ConfigMap", n); return cm && Object.keys(cm.data ?? {}).includes("migrate.sql"); }), "the migration Job must mount a ConfigMap that holds migrate.sql");
    if (helm) {
      const hook = String(j.metadata?.annotations?.["helm.sh/hook"] ?? "").split(",").map((s) => s.trim());
      need(hook.includes("post-install") && hook.includes("post-upgrade"), "the migration Job must be a Helm hook with helm.sh/hook: post-install,post-upgrade (a Job's template cannot change in place)");
    }
  });

  add("secure", "a default deny, and an egress rule for DNS", () => {
    const pols = all(docs, "NetworkPolicy");
    need(pols.some((p) => {
      const empty = p.spec?.podSelector && !p.spec.podSelector.matchLabels && !p.spec.podSelector.matchExpressions;
      const types = p.spec?.policyTypes ?? [];
      return empty && types.includes("Ingress") && types.includes("Egress") && !(p.spec.ingress ?? []).length && !(p.spec.egress ?? []).length;
    }), "there is no default deny: a NetworkPolicy with podSelector: {}, policyTypes [Ingress, Egress] and no rules");
    need(pols.some((p) => (p.spec?.egress ?? []).some((r) => (r.ports ?? []).some((x) => Number(x.port) === 53))), "no egress rule allows port 53: a default deny for egress also blocks DNS");
  });

  add("run", "a budget for web and one for the api, neither blocking every eviction", () => {
    const pdbs = all(docs, "PodDisruptionBudget");
    const webReplicas = find(docs, "Deployment", "daftar-web")?.spec?.replicas ?? 1;
    const apiMin = find(docs, "HorizontalPodAutoscaler", "daftar-api")?.spec?.minReplicas ?? 1;
    for (const [app, replicas] of [["daftar-web", webReplicas], ["daftar-api", apiMin]]) {
      const p = pdbs.find((x) => x.spec?.selector?.matchLabels?.app === app);
      need(p, `there is no PodDisruptionBudget that selects app: ${app}`);
      const hasMin = p.spec.minAvailable !== undefined;
      const hasMax = p.spec.maxUnavailable !== undefined;
      need(hasMin !== hasMax, `PodDisruptionBudget ${p.metadata.name} must set exactly one of minAvailable and maxUnavailable`);
      if (hasMax) need(resolve(p.spec.maxUnavailable, replicas, true) >= 1, `PodDisruptionBudget ${p.metadata.name} allows no voluntary eviction (maxUnavailable ${p.spec.maxUnavailable}): a drain would never finish`);
      if (hasMin) need(resolve(p.spec.minAvailable, replicas, true) < replicas, `PodDisruptionBudget ${p.metadata.name} requires every copy (minAvailable ${p.spec.minAvailable} of ${replicas}): a drain would never finish`);
    }
  });

  add("run", "the Gateway and the HTTPRoute", () => {
    const g = find(docs, "Gateway", "kapra-gateway");
    need(g, "there is no Gateway kapra-gateway");
    need(g.spec?.gatewayClassName === "cloud-provider-kind", "Gateway kapra-gateway must use gatewayClassName: cloud-provider-kind");
    need((g.spec?.listeners ?? []).some((l) => l.name === "http" && l.port === 80), "Gateway kapra-gateway needs a listener named http on port 80");
    const r = find(docs, "HTTPRoute", "kapra-web");
    need(r, "there is no HTTPRoute kapra-web");
    need((r.spec?.parentRefs ?? []).some((p) => p.name === "kapra-gateway"), "HTTPRoute kapra-web must have kapra-gateway as its parent");
    need((r.spec?.rules ?? []).some((x) => (x.backendRefs ?? []).some((b) => b.name === "daftar-web" && b.port === 80)), "HTTPRoute kapra-web must send to the Service daftar-web on port 80");
  });

  add("run", "every container sets CPU and memory requests and limits", () => {
    const missing = [];
    for (const d of workloads(docs)) {
      const s = podSpec(d);
      for (const c of [...(s.initContainers ?? []), ...(s.containers ?? [])]) {
        const r = c.resources ?? {};
        if (!(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory)) missing.push(`${d.kind} ${d.metadata.name}/${c.name}`);
      }
    }
    need(missing.length === 0, `containers without CPU and memory requests and limits: ${missing.join(", ")}`);
  });

  add("run", `the memory limits fit ${MEMORY_CAP_MIB} MiB with the api at maxReplicas`, () => {
    const max = find(docs, "HorizontalPodAutoscaler", "daftar-api")?.spec?.maxReplicas ?? 1;
    let sum = 0;
    for (const d of workloads(kubeDocs)) {
      const count = d.kind === "Deployment" && d.metadata.name === "daftar-api" ? max : d.kind === "Deployment" || d.kind === "StatefulSet" ? d.spec?.replicas ?? 1 : 1;
      sum += count * podMemoryLimit(podSpec(d));
    }
    const mib = Math.round(sum / MI);
    need(mib <= MEMORY_CAP_MIB, `the memory limits add up to ${mib} MiB with the api at ${max} replicas: the cap is ${MEMORY_CAP_MIB} MiB`);
  });

  add("secure", "every Pod passes the restricted profile's fields", () => {
    const bad = [];
    for (const d of workloads(docs)) {
      const s = podSpec(d);
      const psc = s.securityContext ?? {};
      for (const c of [...(s.initContainers ?? []), ...(s.containers ?? [])]) {
        const sc = c.securityContext ?? {};
        const who = `${d.kind} ${d.metadata.name}/${c.name}`;
        if (!(sc.runAsNonRoot ?? psc.runAsNonRoot)) bad.push(`${who}: runAsNonRoot`);
        if (sc.allowPrivilegeEscalation !== false) bad.push(`${who}: allowPrivilegeEscalation: false`);
        if (!(sc.capabilities?.drop ?? []).includes("ALL")) bad.push(`${who}: capabilities.drop [ALL]`);
        const sec = sc.seccompProfile?.type ?? psc.seccompProfile?.type;
        if (!["RuntimeDefault", "Localhost"].includes(sec)) bad.push(`${who}: seccompProfile RuntimeDefault or Localhost`);
      }
    }
    need(bad.length === 0, `restricted fields missing: ${bad.join("; ")}`);
  });

  add("secure", "no image uses :latest or no tag", () => {
    const bad = [];
    for (const d of workloads(docs)) {
      const s = podSpec(d);
      for (const c of [...(s.initContainers ?? []), ...(s.containers ?? [])]) if (!imageOk(c.image)) bad.push(`${d.metadata.name}/${c.name}: ${c.image}`);
    }
    need(bad.length === 0, `images without a version tag or digest, or on latest: ${bad.join(", ")}`);
  });

  return out;
}

// ---------------------------------------------------------------------------
// Part 1: the Kustomize set, the Secret and Git

export function gitTracked() {
  const r = run("git", ["-C", REPO, "ls-files", "-z"]);
  if (r.missing) return { error: "git is not installed" };
  if (r.code !== 0) return { error: `this folder is not in a Git repository (${r.stderr.trim().split("\n")[0]}): run the test in your clone of kubernetes-challenges` };
  return { files: r.stdout.split("\0").filter(Boolean) };
}

export function part1Static() {
  const { docs, via, error } = renderManifests();
  const out = [check("run", `kapra/manifests renders (${via})`, () => need(!error, error))];
  if (error) return out;
  out.push(...contractChecks(docs, { source: "kustomize" }));
  out.push(check("secure", "the Secret comes from a generator", () => {
    const s = all(docs, "Secret").find((x) => /^kapra-db/.test(x.metadata?.name ?? ""));
    need(s, "there is no Secret whose name starts with kapra-db: add a secretGenerator named kapra-db that reads db.env");
    need(/^kapra-db-[a-z0-9]{10}$/.test(s.metadata.name), `the Secret ${s.metadata.name} has no hash suffix: it must come from a secretGenerator, not from a file`);
    for (const f of fs.readdirSync(MANIFESTS)) {
      if (!/\.ya?ml$/.test(f)) continue;
      need(!/^kind:\s*Secret\s*$/m.test(readText(path.join(MANIFESTS, f)) ?? ""), `${f} holds a Secret: the password must come only from db.env through the secretGenerator`);
    }
  }));
  out.push(check("secure", "kapra/manifests/.gitignore ignores db.env", () => {
    const g = readText(path.join(MANIFESTS, ".gitignore")) ?? "";
    need(g.split(/\r?\n/).some((l) => /^\/?db\.env$/.test(l.trim())), "db.env is not ignored by Git: add the line db.env to kapra/manifests/.gitignore");
  }));
  out.push(check("secure", "Git tracks no db.env and no password line", () => {
    const t = gitTracked();
    need(!t.error, t.error);
    const mine = t.files.filter((f) => f.startsWith(`${REL}/`) || f.startsWith(".github/"));
    need(!mine.some((f) => path.basename(f) === "db.env"), "db.env is tracked by Git: git rm --cached it, and change the password, because Git history keeps it");
    for (const f of mine) {
      if (path.basename(f) === "db.env.example" || /\.(tgz|png|jpg)$/.test(f)) continue;
      const text = readText(path.join(REPO, f)) ?? "";
      need(!/^\s*POSTGRES_PASSWORD=/m.test(text), `${f} holds a line POSTGRES_PASSWORD=: only db.env (ignored) and db.env.example may`);
    }
  }));
  return out;
}

// ---------------------------------------------------------------------------
// Facts

const missingFact = (key, how) => `${key} is missing: ${how}`;

function factCheck(group, facts, key, how, test, msg) {
  return check(group, `${key}`, () => {
    need(key in facts, missingFact(key, how));
    need(test(facts[key]), typeof msg === "function" ? msg(facts[key]) : msg);
  });
}

export function part1Facts(facts) {
  const how = `run ${REL}/part-1-run-it/run.mjs first`;
  const eq = (key, v, group = "run") => factCheck(group, facts, key, how, (x) => x === v, (x) => `${key} is ${JSON.stringify(x)}, the goal is ${JSON.stringify(v)}`);
  const out = [
    eq("c14.p1.nodes_ready_count", 3),
    eq("c14.p1.psa_enforce_level", "restricted", "secure"),
    eq("c14.p1.psa_root_pod_rejected", true, "secure"),
    eq("c14.p1.workloads_ready", true),
    eq("c14.p1.migrate_complete", true),
    eq("c14.p1.web_nodes_count", 2),
    eq("c14.p1.api_nodes_count", 2),
    eq("c14.p1.containers_without_limits_count", 0),
    factCheck("run", facts, "c14.p1.memory_limits_at_max_mb", how, (x) => typeof x === "number" && x <= MEMORY_CAP_MIB, (x) => `c14.p1.memory_limits_at_max_mb is ${x}, the cap is ${MEMORY_CAP_MIB}`),
    eq("c14.p1.default_deny_present", true, "secure"),
    eq("c14.p1.probe_to_postgres_blocked", true, "secure"),
    eq("c14.p1.probe_to_api_blocked", true, "secure"),
    eq("c14.p1.gateway_status_code", 200),
    eq("c14.p1.hpa_cpu_reported", true),
    check("run", "the three item counts are equal and above 0", () => {
      for (const k of ["c14.p1.items_count", "c14.p1.migrate_rerun_items_count", "c14.p1.items_after_db_restart_count"]) need(k in facts, missingFact(k, how));
      const a = facts["c14.p1.items_count"];
      need(a > 0, `c14.p1.items_count is ${a}: the migration put no rows in products`);
      need(facts["c14.p1.migrate_rerun_items_count"] === a, `a second migration changed the count from ${a} to ${facts["c14.p1.migrate_rerun_items_count"]}: the Job must be safe to run twice`);
      need(facts["c14.p1.items_after_db_restart_count"] === a, `after postgres-0 was deleted the count was ${facts["c14.p1.items_after_db_restart_count"]}, not ${a}: the data must live on the claim (trap 3)`);
    }),
    check("run", "the volume of postgres-0 is on its node", () => {
      for (const k of ["c14.p1.postgres_node", "c14.p1.pv_node"]) need(k in facts, missingFact(k, how));
      need(facts["c14.p1.pv_node"] === facts["c14.p1.postgres_node"], `postgres-0 ran on ${facts["c14.p1.postgres_node"]} and its volume is on ${facts["c14.p1.pv_node"]}`);
    }),
  ];
  return out;
}

// ---------------------------------------------------------------------------
// Part 2: the chart, the values, the workflow

const DIGEST_IMAGE = (name) => new RegExp(`^localhost:5001/${name}@sha256:[0-9a-f]{64}$`);

export function readValues(file) {
  const t = readText(file);
  return t === null ? null : parse(t) ?? {};
}

export function dbEnvPassword() {
  for (const f of ["db.env", "db.env.example"]) {
    const t = readText(path.join(MANIFESTS, f));
    if (t) {
      const m = t.match(/^\s*POSTGRES_PASSWORD=(.*)$/m);
      if (m) return m[1].trim();
    }
  }
  return null;
}

/** The checks of the workflow file, as text. Each returns { name, ok, msg }. */
export function workflowChecks() {
  const text = readText(WORKFLOW);
  const out = [];
  const add = (name, fn) => out.push(check("ship", name, fn));
  add(".github/workflows/kapra.yml exists", () => need(text !== null, "write .github/workflows/kapra.yml at the root of your repository"));
  if (text === null) return out;
  const wf = (() => { try { return parse(text) ?? {}; } catch (err) { throw new Error(`kapra.yml is not valid YAML: ${err.message}`); } })();
  const on = wf.on ?? wf.true ?? {};
  add("it runs on pull requests and on pushes to main", () => {
    const keys = Array.isArray(on) ? on : typeof on === "string" ? [on] : Object.keys(on);
    need(keys.includes("pull_request"), "kapra.yml must run on pull_request");
    need(keys.includes("push"), "kapra.yml must run on push");
    const branches = Array.isArray(on) || typeof on === "string" ? [] : on.push?.branches ?? [];
    need(branches.includes("main"), "kapra.yml must run on push to main (on.push.branches: [main])");
  });
  add("every action is pinned to a full commit SHA", () => {
    const uses = text.split(/\r?\n/).map((l) => l.match(/^\s*(?:-\s*)?uses:\s*([^\s#]+)/)).filter(Boolean).map((m) => m[1].replace(/^["']|["']$/g, ""));
    need(uses.length > 0, "kapra.yml uses no actions; actions/checkout at least");
    const bad = uses.filter((u) => !/@[0-9a-f]{40}$/.test(u) && !u.startsWith("./"));
    need(bad.length === 0, `actions not pinned to a 40-character commit SHA: ${bad.join(", ")}`);
  });
  add("it creates a kind cluster", () => need(/kind create cluster/.test(text) || /uses:\s*[^\s]*kind-action@/.test(text), "kapra.yml must create a kind cluster (kind create cluster, or a kind action)"));
  add("it builds both images and loads them into kind", () => {
    need(/docker build[^\n]*apps\/daftar-api/.test(text) && /docker build[^\n]*apps\/daftar-web/.test(text), "kapra.yml must build both images (docker build ... apps/daftar-api and apps/daftar-web)");
    need(/kind load docker-image/.test(text), "kapra.yml must load the images into kind (kind load docker-image)");
  });
  add("it lints, installs with --wait and runs helm test", () => {
    need(/helm lint/.test(text), "kapra.yml must run helm lint");
    need(/helm (upgrade --install|install)[^\n]*--wait/.test(text), "kapra.yml must install the chart with --wait");
    need(/helm test/.test(text), "kapra.yml must run helm test");
  });
  add("it installs the Gateway API CRDs and waits for them", () => {
    need(/gateway-api[^\n]*standard-install\.yaml/.test(text), "kapra.yml must install the Gateway API CRDs (kubectl apply of the standard-install.yaml of a Gateway API release) before the chart");
    need(/kubectl wait[^\n]*condition=established/.test(text), "kapra.yml must wait for the Gateway API CRDs (kubectl wait --for condition=established crd/gateways.gateway.networking.k8s.io crd/httproutes.gateway.networking.k8s.io)");
  });
  add("no line names :latest", () => need(!/:latest\b/.test(text), "kapra.yml names an image or tool :latest"));
  return out;
}

/** The part 2 checks that need no Helm. */
export function part2StaticNoHelm() {
  const out = [];
  const add = (group, name, fn) => out.push(check(group, name, fn));
  add("ship", "Chart.yaml: name kapra, apiVersion v2", () => {
    const c = readValues(path.join(CHART, "Chart.yaml"));
    need(c, "kapra/chart/Chart.yaml is missing");
    need(c.name === "kapra" && c.apiVersion === "v2", "kapra/chart/Chart.yaml must keep name: kapra and apiVersion: v2");
  });
  add("ship", "values.yaml keeps the contract keys", () => {
    const v = readValues(path.join(CHART, "values.yaml")) ?? {};
    const keys = ["web.image", "web.version", "web.replicas", "api.image", "api.version", "postgres.image", "db.host", "db.secretName"];
    const missing = keys.filter((k) => k.split(".").reduce((o, p) => (o && typeof o === "object" ? o[p] : undefined), v) === undefined);
    need(missing.length === 0, `values.yaml lacks the contract keys ${missing.join(", ")}`);
  });
  add("ship", "the chart has templates, a hook Job and a chart test", () => {
    const dir = path.join(CHART, "templates");
    need(fs.existsSync(dir), "kapra/chart has no templates/: write the chart from your part 1 manifests");
    const files = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
    walk(dir);
    const texts = files.map((f) => readText(f) ?? "");
    need(texts.some((t) => /kind:\s*Job/.test(t) && /helm\.sh\/hook"?:\s*"?[^\n]*post-install[^\n]*post-upgrade|helm\.sh\/hook"?:\s*"?[^\n]*post-upgrade[^\n]*post-install/.test(t)), "no template holds a Job with helm.sh/hook: post-install,post-upgrade");
    need(files.some((f, i) => f.includes(`${path.sep}tests${path.sep}`) && /helm\.sh\/hook"?:\s*"?test/.test(texts[i])), "no chart test under templates/tests/ with helm.sh/hook: test");
    need(texts.some((t) => /checksum\//.test(t)), "no Pod template has a checksum/ annotation for its ConfigMap");
  });
  add("ship", "values/kc-c14.yaml runs both images by digest from the local registry", () => {
    const v = readValues(path.join(VALUES_DIR, "kc-c14.yaml"));
    need(v, "write kapra/values/kc-c14.yaml with web.image and api.image by digest");
    need(DIGEST_IMAGE("daftar-web").test(v.web?.image ?? ""), `web.image in kc-c14.yaml must be localhost:5001/daftar-web@sha256:<64 hex>, not ${v.web?.image}`);
    need(DIGEST_IMAGE("daftar-api").test(v.api?.image ?? ""), `api.image in kc-c14.yaml must be localhost:5001/daftar-api@sha256:<64 hex>, not ${v.api?.image}`);
  });
  add("ship", "values/ci.yaml exists", () => need(readValues(path.join(VALUES_DIR, "ci.yaml")), "write kapra/values/ci.yaml with the tags the CI job builds"));
  out.push(...workflowChecks());
  return out;
}

/** The part 2 checks that render the chart with Helm. */
export function part2StaticHelm() {
  const out = [];
  const add = (group, name, fn) => out.push(check(group, name, fn));
  const kc = path.join(VALUES_DIR, "kc-c14.yaml");
  const ci = path.join(VALUES_DIR, "ci.yaml");
  add("ship", "helm lint --strict passes with both values files", () => {
    for (const f of [ci, kc]) {
      const r = helmLint(["-f", f]);
      need(!r.missing, HELM_MISSING);
      const err = `${r.stdout}\n${r.stderr}`.split("\n").find((l) => l.includes("[ERROR]")) ?? r.stderr.trim().split("\n")[0];
      need(r.code === 0, `helm lint --strict with ${path.basename(f)} fails: ${err}`);
    }
  });
  const r = renderChart(["-f", kc]);
  add("ship", "helm template with values/kc-c14.yaml renders", () => {
    need(!r.missing, HELM_MISSING);
    need(r.code === 0, `helm template failed: ${r.stderr.trim().split("\n")[0]}`);
  });
  if (r.missing || r.code !== 0) return out;
  out.push(...contractChecks(r.docs, { source: "helm" }).map((c) => ({ ...c, name: `chart: ${c.name}`, group: c.group === "secure" ? "secure" : "ship" })));
  add("secure", "chart: no Secret, and no password in the render", () => {
    need(!find(r.docs, "Secret"), "the chart renders a Secret: create kapra-db with kubectl, outside the chart");
    const pw = dbEnvPassword();
    if (pw) need(!r.text.includes(pw), "the render holds the password of db.env: it must reach the api only from the Secret");
  });
  add("ship", "chart: both images by digest", () => {
    const imgs = workloads(r.docs).filter((d) => ["daftar-web", "daftar-api"].includes(d.metadata.name)).map((d) => podSpec(d).containers[0].image);
    need(imgs.length === 2 && DIGEST_IMAGE("daftar-web").test(imgs.find((i) => i.includes("daftar-web")) ?? "") && DIGEST_IMAGE("daftar-api").test(imgs.find((i) => i.includes("daftar-api")) ?? ""), `the web and api images must render as localhost:5001/<name>@sha256:<64 hex>: ${imgs.join(", ")}`);
  });
  add("ship", "chart: --set api.version, db.host and db.secretName change what they should", () => {
    const api = (docs) => podSpec(find(docs, "Deployment", "daftar-api")).containers[0];
    const v = renderChart(["-f", kc, "--set", "api.version=9.9.9"]);
    need(v.code === 0 && (api(v.docs).env ?? []).some((e) => e.name === "VERSION" && e.value === "9.9.9"), "--set api.version=9.9.9 does not give VERSION=9.9.9 in the api");
    const h = renderChart(["-f", kc, "--set", "db.host=elsewhere"]);
    need(h.code === 0 && JSON.stringify(api(h.docs).env ?? []).includes("elsewhere"), "--set db.host=elsewhere does not change the host the api connects to");
    const s = renderChart(["-f", kc, "--set", "db.secretName=other"]);
    need(s.code === 0, "--set db.secretName=other fails to render");
    const refs = JSON.stringify(s.docs).match(/"(secretName|name)":"(kapra-db|other)"/g) ?? [];
    need(refs.length > 0 && refs.every((x) => x.includes("other")), "--set db.secretName=other does not change every Secret reference");
  });
  add("ship", "chart: Pod templates that use a chart ConfigMap carry a checksum annotation", () => {
    const cms = new Set(all(r.docs, "ConfigMap").filter((c) => !isTestHook(c)).map((c) => c.metadata.name));
    for (const d of workloads(r.docs).filter((x) => x.kind !== "Job" && !isTestHook(x))) {
      const spec = podSpec(d);
      const uses = JSON.stringify(spec).match(/"(name)":"([^"]+)"/g)?.some((m) => cms.has(m.split(":")[1].replace(/"/g, "")));
      if (uses) need(Object.keys(d.spec.template.metadata?.annotations ?? {}).some((k) => k.startsWith("checksum/")), `${d.kind} ${d.metadata.name} uses a chart ConfigMap and has no checksum/ annotation`);
    }
  });
  add("ship", "chart: a test Pod or Job with helm.sh/hook: test", () => need(r.docs.some(isTestHook), "the chart renders no test with helm.sh/hook: test"));
  return out;
}

export function part2Facts(facts) {
  const how = `run ${REL}/part-2-ship-it/run.mjs first`;
  return [
    factCheck("rollout", facts, "c14.p2.failed_requests", how, (x) => x === 0, (x) => `c14.p2.failed_requests is ${x}, the goal is 0. Check the probes, the preStop sleep and the grace period of web and api (challenge 5), then release again.`),
    factCheck("rollout", facts, "c14.p2.versions_seen_count", how, (x) => x >= 2, (x) => `c14.p2.versions_seen_count is ${x}: the load saw only one version, so no release happened during the run`),
    factCheck("ship", facts, "c14.p2.images_by_digest", how, (x) => x === true, "the running web and api containers are not all by digest"),
    factCheck("rollout", facts, "c14.p2.helm_test_passed", how, (x) => x === true, "helm test did not pass after the rollout"),
    factCheck("rollout", facts, "c14.p2.helm_revision", how, (x) => x >= 2, (x) => `c14.p2.helm_revision is ${x}: release at least once after the install`),
    factCheck("ship", facts, "c14.p2.ci_local_ok", `run ${REL}/part-2-ship-it/ci-local.mjs first`, (x) => x === true, "ci-local.mjs found a check that fails"),
  ];
}

// ---------------------------------------------------------------------------
// Part 3: the guesses, the runbook, the drills

export const RUNBOOK = path.join(CHALLENGE, "RUNBOOK.md");
export const RUNBOOK_HEADINGS = ["Node lost", "Bad release", "Drain for maintenance", "The node that holds Postgres (not run)"];
export const RUNBOOK_LINES = ["What customers saw:", "How I knew:", "What I did:", "How I confirmed:", "What I would change:"];

export function runbookSections(text) {
  const out = {};
  const parts = String(text).split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf("\n");
    out[(nl < 0 ? p : p.slice(0, nl)).trim()] = nl < 0 ? "" : p.slice(nl + 1);
  }
  return out;
}

const words = (t) => String(t).split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

export function part3Static(facts = {}) {
  const out = [];
  const add = (name, fn) => out.push(check("break", name, fn));
  add("prediction.json holds three whole numbers", () => {
    let p = {};
    try { p = JSON.parse(readText(path.join(CHALLENGE, "part-3-break-it", "prediction.json")) ?? "{}"); } catch { p = {}; }
    for (const k of ["node_failed_requests_guess", "release_failed_requests_guess", "drain_failed_requests_guess"]) {
      need(Number.isInteger(p[k]) && p[k] >= 0, `write your three guesses in part-3-break-it/prediction.json as whole numbers and commit them before any drill (${k} is ${JSON.stringify(p[k])})`);
    }
  });
  add("RUNBOOK.md keeps its four entries, five lines each, no TODO", () => {
    const text = readText(RUNBOOK) ?? "";
    need(!/\bTODO\b/.test(text), "RUNBOOK.md still holds TODO");
    const s = runbookSections(text);
    for (const h of RUNBOOK_HEADINGS) {
      need(h in s, `RUNBOOK.md lost the heading "## ${h}"`);
      for (const l of RUNBOOK_LINES) need(s[h].includes(l), `RUNBOOK.md, ${h}: the line "${l}" is missing`);
      need(words(s[h]) >= 60, `RUNBOOK.md, ${h}: ${words(s[h])} words, write 60 or more`);
      need(/`[^`]+`/.test(s[h]), `RUNBOOK.md, ${h}: name at least one command in backticks`);
    }
  });
  add("each drill's entry holds that drill's failed requests", () => {
    const s = runbookSections(readText(RUNBOOK) ?? "");
    for (const [h, key] of [["Node lost", "c14.p3.node.failed_requests"], ["Bad release", "c14.p3.release.failed_requests"], ["Drain for maintenance", "c14.p3.drain.failed_requests"]]) {
      need(key in facts, `${key} is missing: run ${REL}/part-3-break-it/run.mjs for that drill first`);
      need(new RegExp(`(^|[^0-9.])${facts[key]}([^0-9.]|$)`).test(s[h] ?? ""), `RUNBOOK.md, ${h}: the entry does not hold your number ${facts[key]} (${key})`);
    }
  });
  return out;
}

export function part3Facts(facts) {
  const how = (m) => `run ${REL}/part-3-break-it/run.mjs ${m} first`;
  const out = [];
  const add = (name, fn) => out.push(check("break", name, fn));
  const has = (k, m) => need(k in facts, missingFact(k, how(m)));
  add("drill 1: the shop served again, and the node was not the Postgres node", () => {
    has("c14.p3.node.served_again", "node");
    need(facts["c14.p3.node.served_again"] === true, "c14.p3.node.served_again is false: the last 30 s of drill 1 still had failures");
    has("c14.p1.postgres_node", "node");
    need(facts["c14.p3.node.stopped_node"] !== facts["c14.p1.postgres_node"], "drill 1 stopped the node that holds Postgres");
  });
  add("drill 2: rolled back to a newer revision with the good api version", () => {
    has("c14.p3.release.final_revision", "release");
    need(facts["c14.p3.release.final_revision"] > facts["c14.p3.release.bad_revision"], "the final revision is not newer than the bad one: roll back with helm rollback");
    has("c14.p3.release.api_version_before", "release");
    const good = facts["c14.p3.release.api_version_before"];
    need(facts["c14.p3.release.api_version_after"] === good, `the api version after the drill is ${facts["c14.p3.release.api_version_after"]}, not ${good}, the version of your last part 2 release`);
  });
  add("drill 3: a drain with no failed request", () => {
    has("c14.p3.drain.failed_requests", "drain");
    need(facts["c14.p3.drain.failed_requests"] === 0, `c14.p3.drain.failed_requests is ${facts["c14.p3.drain.failed_requests"]}, the goal is 0`);
    need(facts["c14.p3.drain.min_ready_web"] >= 1 && facts["c14.p3.drain.min_ready_api"] >= 1, "web or api fell to 0 ready copies during the drain");
    need(facts["c14.p3.drain.uncordoned"] === true, "the drained node was not uncordoned");
  });
  return out;
}

// ---------------------------------------------------------------------------
// Part 4: the defence

export const DEFENCE = path.join(CHALLENGE, "DEFENCE.md");
export const QUESTIONS = [
  "How does a rolling update avoid downtime?",
  "Should the database run in the cluster?",
  "How do you limit what a Pod can do?",
  "Describe a safe deploy pipeline for Kubernetes.",
  "How do you patch every node without downtime?",
  "Defend your platform: what breaks, how do you know, how do you recover?",
];

/** Every number under c14 in facts.json (nested values too), as strings. */
export function factNumbers(facts) {
  const nums = new Set();
  const walk = (v) => {
    if (typeof v === "number" && Number.isFinite(v)) nums.add(String(v));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  for (const [k, v] of Object.entries(facts)) if (k.startsWith("c14.") && !k.startsWith("c14.p4.")) walk(v);
  return nums;
}

/** How many distinct numbers in DEFENCE.md's answers equal a c14 fact. */
export function matchedNumbers(text, facts) {
  const nums = factNumbers(facts);
  const body = String(text).split(/\r?\n/).filter((l) => !/^(Recording|CI run):/.test(l)).join("\n");
  const found = new Set((body.match(/(?<![\w.])\d+(?:\.\d+)?(?![\w.])/g) ?? []).filter((n) => nums.has(String(Number(n)))));
  return found.size;
}

export function part4Checks(facts) {
  const text = readText(DEFENCE) ?? "";
  const out = [];
  const add = (name, fn) => out.push(check("defend", name, fn));
  add("Recording line holds one https link", () => {
    const l = text.split(/\r?\n/).find((x) => x.startsWith("Recording: "));
    need(l, "DEFENCE.md lost its Recording: line");
    const links = l.match(/https:\/\/\S+/g) ?? [];
    need(links.length === 1, "the Recording: line must hold exactly one https link to your recording");
  });
  add("CI run line holds a link to a GitHub Actions run", () => {
    const l = text.split(/\r?\n/).find((x) => x.startsWith("CI run: "));
    need(l, "DEFENCE.md lost its CI run: line");
    need(/https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/actions\/runs\/\d+/.test(l), "the CI run: line must hold a link like https://github.com/<owner>/<repo>/actions/runs/<number>");
  });
  add("each of the six answers has 40 words or more", () => {
    const s = runbookSections(text);
    for (const q of QUESTIONS) {
      need(q in s, `DEFENCE.md lost the heading "## ${q}"; keep the six headings exactly`);
      need(!/\bTODO\b/.test(s[q]), `DEFENCE.md, "${q}": still TODO`);
      need(words(s[q]) >= 40, `DEFENCE.md, "${q}": ${words(s[q])} words, write 40 or more`);
    }
  });
  const n = matchedNumbers(text, facts);
  out.push(check("defend", `at least six numbers in DEFENCE.md match your facts (found ${n})`, () => need(n >= 6, `only ${n} numbers in DEFENCE.md equal a value under c14 in facts.json: use your own numbers, as facts.json has them`)));
  return out;
}
