// lib.mjs: the pure helpers of challenge 17, shared by the four parts' run.mjs and test.mjs.
// Node 24 ESM, no dependencies. Nothing in this file talks to a cluster or to Docker: the
// parsers read text that run.mjs got through dockerExec or kubectl, so the tests can check
// them without a cluster. The Git helpers only read (log, status, ls-files, merge-base).

import { spawnSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "../../toolkit/yaml.js";

export const CHALLENGE_DIR = path.dirname(fileURLToPath(import.meta.url));
export const NODE = "kc-c17-control-plane";
export const NS = "c17";
export const ETCD_POD = "etcd-kc-c17-control-plane";
export const STATIC_PODS = ["etcd.yaml", "kube-apiserver.yaml", "kube-controller-manager.yaml", "kube-scheduler.yaml"];
export const MOVE_BACK_COMMAND = `docker exec ${NODE} sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"`;

/** A bootstrap token: six and sixteen lowercase letters or digits. */
export const TOKEN_PATTERN = /[a-z0-9]{6}\.[a-z0-9]{16}/;

/** The lines the challenge's .gitignore must hold (the brief's list). */
export const REQUIRED_IGNORES = ["*.key", "*.crt", "*.csr", "*.db", "*.b64", "*.sha256", "backup/"];

/** A file name that must never be tracked: key material, snapshots, encoded copies, backups. */
export const SENSITIVE_FILE = /(\.(key|crt|csr|db|b64|sha256)$)|(^|\/)backup\//;

// ---------------------------------------------------------------------------
// Part 1: what kubeadm built

/** Splits a multi-document YAML text on lines that are exactly "---". */
export function splitDocs(text) {
  return String(text).split(/^---[ \t]*$/m).map((d) => d.trim()).filter(Boolean);
}

function regexList(doc, key) {
  const inline = doc.match(new RegExp(`^${key}:\\s*\\[([^\\]]*)\\]`, "m"));
  if (inline) return inline[1].split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const block = doc.match(new RegExp(`^${key}:[ \\t]*\\n((?:[ \\t]*-[ \\t]*\\S+[ \\t]*\\n?)+)`, "m"));
  if (!block) return [];
  return block[1].split("\n").map((l) => l.replace(/^\s*-\s*/, "").trim().replace(/^["']|["']$/g, "")).filter(Boolean);
}

/**
 * Reads /kind/kubeadm.conf: { apiVersion, kinds, skipPhases }.
 * apiVersion is the first kubeadm.k8s.io document's; kinds are in file order; skipPhases is
 * the InitConfiguration's. Each document is parsed with the toolkit's YAML reader, with a
 * line-based fallback for anything it cannot read.
 */
export function summarizeKubeadmConf(text) {
  const out = { apiVersion: null, kinds: [], skipPhases: [] };
  for (const doc of splitDocs(text)) {
    let obj = null;
    try { obj = parse(doc); } catch { obj = null; }
    const kind = obj?.kind ?? doc.match(/^kind:\s*(\S+)/m)?.[1] ?? null;
    const apiVersion = obj?.apiVersion ?? doc.match(/^apiVersion:\s*(\S+)/m)?.[1] ?? null;
    if (!kind) continue;
    out.kinds.push(kind);
    if (!out.apiVersion && apiVersion && apiVersion.startsWith("kubeadm.k8s.io/")) out.apiVersion = apiVersion;
    if (kind === "InitConfiguration") {
      const phases = Array.isArray(obj?.skipPhases) ? obj.skipPhases.map(String) : regexList(doc, "skipPhases");
      out.skipPhases = phases;
    }
  }
  return out;
}

/** True when a ClusterConfiguration text sets audit-policy-file in apiServer.extraArgs (list or map form). */
export function clusterConfigHasAudit(text) {
  let obj = null;
  try { obj = parse(String(text)); } catch { obj = null; }
  const args = obj?.apiServer?.extraArgs;
  if (Array.isArray(args)) return args.some((a) => a && a.name === "audit-policy-file");
  if (args && typeof args === "object") return Object.hasOwn(args, "audit-policy-file");
  if (obj) return false;
  return /(-\s*name:\s*audit-policy-file\b)|(^\s*audit-policy-file:)/m.test(String(text));
}

/** Reads `ls -1p` output: { files, dirs } (folders end in "/"). */
export function readListing(text) {
  const names = String(text).split("\n").map((s) => s.trim()).filter(Boolean);
  return {
    files: names.filter((n) => !n.endsWith("/")),
    dirs: names.filter((n) => n.endsWith("/")).map((n) => n.slice(0, -1)),
  };
}

/** The audit flag names from `grep -o -e "--audit-[a-z-]*"` output, sorted and unique, without "--". */
export function auditFlagNames(text) {
  const names = String(text).split("\n").map((s) => s.trim().replace(/^--/, "")).filter((s) => /^audit-[a-z-]+$/.test(s));
  return [...new Set(names)].sort();
}

/** True when the output holds one join line of the documented shape. The line itself is never returned. */
export function joinShapeOk(text) {
  const lines = String(text).split("\n").map((s) => s.trim()).filter((s) => s.startsWith("kubeadm join "));
  if (lines.length !== 1) return false;
  return /^kubeadm join \S+:6443 --token \S+ --discovery-token-ca-cert-hash sha256:[0-9a-f]{64}$/.test(lines[0]);
}

/** The id part of the token in a join line (the six characters before the dot), or null. Never the secret part. */
export function joinTokenId(text) {
  const m = String(text).match(/--token ([a-z0-9]{6})\.[a-z0-9]{16}/);
  return m ? m[1] : null;
}

// ---------------------------------------------------------------------------
// Part 2: etcd

/** Reads --name, --initial-cluster and --initial-advertise-peer-urls from etcd.yaml. */
export function parseEtcdFlags(text) {
  const get = (flag) => String(text).match(new RegExp(`(?:^|\\s)--${flag}=(\\S+)`, "m"))?.[1] ?? null;
  const name = get("name");
  const initialCluster = get("initial-cluster");
  const peerUrl = get("initial-advertise-peer-urls");
  const ip = peerUrl?.match(/^https?:\/\/\[?([^\]/]+?)\]?:\d+/)?.[1] ?? null;
  return { name, initialCluster, peerUrl, ip };
}

/** The etcdutl restore arguments of chapter 17.3 for one snapshot file. */
export function restoreArgs(snapshot, { name, peerUrl }, dataDir = "/var/lib/etcd/restored") {
  if (!name || !peerUrl) throw new Error("restoreArgs(): the member name and peer URL are needed (read them from etcd.yaml)");
  return ["snapshot", "restore", snapshot, "--data-dir", dataDir, "--name", name, "--initial-cluster", `${name}=${peerUrl}`, "--initial-advertise-peer-urls", peerUrl, "--bump-revision", "1000000000", "--mark-compacted"];
}

/** Reads `etcdutl --write-out=json snapshot status`: { revision, totalKey }. */
export function parseSnapshotStatus(text) {
  const start = String(text).indexOf("{");
  if (start < 0) throw new Error("no JSON in the snapshot status output");
  const j = JSON.parse(String(text).slice(start, String(text).lastIndexOf("}") + 1));
  const revision = Number(j.revision);
  const totalKey = Number(j.totalKey ?? j.total_key ?? j.totalKeys);
  if (!Number.isFinite(revision)) throw new Error("the snapshot status has no revision");
  return { revision, totalKey: Number.isFinite(totalKey) ? totalKey : null };
}

/** The paths under /var/lib/etcd that a list of etcdutl arguments names (values of --flag=value too). */
export function etcdPathsIn(args) {
  const out = [];
  for (const a of args) {
    const v = a.includes("=") && a.startsWith("--") ? a.slice(a.indexOf("=") + 1) : a;
    if (v === "/var/lib/etcd" || v.startsWith("/var/lib/etcd/")) out.push(v);
  }
  return [...new Set(out)];
}

/** The --data-dir value of an etcdutl argument list, or null. */
export function dataDirIn(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--data-dir") return args[i + 1] ?? null;
    if (args[i].startsWith("--data-dir=")) return args[i].slice("--data-dir=".length);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Part 3: certificates

/**
 * Reads `kubeadm certs check-expiration`: { certs: { name: residual }, cas: { name: residual } },
 * where residual is the RESIDUAL TIME text, for example "364d" or "9y".
 */
export function parseCheckExpiration(text) {
  const out = { certs: {}, cas: {} };
  let section = null;
  for (const raw of String(text).split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (/^CERTIFICATE AUTHORITY\s{2,}EXPIRES/.test(line)) { section = "cas"; continue; }
    if (/^CERTIFICATE\s{2,}EXPIRES/.test(line)) { section = "certs"; continue; }
    if (!section || line.startsWith("[")) continue;
    const cols = line.split(/\s{2,}/);
    if (cols.length < 3) continue;
    out[section][cols[0]] = cols[2];
  }
  return out;
}

/** "364d" -> 364, "9y" -> 3285, "23h" -> 0.96. Returns null when it cannot read the text. */
export function residualDays(s) {
  const m = String(s ?? "").trim().match(/^(\d+)([smhdy])$/);
  if (!m) return null;
  const v = Number(m[1]);
  const perDay = { s: 1 / 86400, m: 1 / 1440, h: 1 / 24, d: 1, y: 365 }[m[2]];
  return Math.round(v * perDay * 100) / 100;
}

/** "9y" -> 9, "3649d" -> 10 (one decimal). */
export function residualYears(s) {
  const m = String(s ?? "").trim().match(/^(\d+)y$/);
  if (m) return Number(m[1]);
  const d = residualDays(s);
  return d === null ? null : Math.round((d / 365) * 10) / 10;
}

/** Hex serial numbers compared without case and leading zeros. */
export function sameSerial(a, b) {
  const norm = (x) => String(x ?? "").replace(/[^0-9a-f]/gi, "").replace(/^0+/, "").toUpperCase();
  return norm(a) !== "" && norm(a) === norm(b);
}

function certDates(cert) {
  const from = cert.validFromDate ?? new Date(cert.validFrom);
  const to = cert.validToDate ?? new Date(cert.validTo);
  return { from, to };
}

/** A PEM certificate's serial and dates: { serial, validFrom (ISO), validTo (ISO), hours, subject }. */
export function certInfo(pem) {
  const cert = new X509Certificate(pem);
  const { from, to } = certDates(cert);
  return {
    serial: cert.serialNumber,
    validFrom: from.toISOString(),
    validTo: to.toISOString(),
    hours: Math.round(((to - from) / 3600000) * 10) / 10,
    subject: cert.subject,
  };
}

// ---------------------------------------------------------------------------
// Part 4: the audit policy and the audit log

function has(list, v) {
  return Array.isArray(list) && list.includes(v);
}

function resourceMatches(rule, req) {
  if (req.nonResourceURL) return false;
  if (Array.isArray(rule.namespaces) && rule.namespaces.length > 0 && !has(rule.namespaces, req.namespace ?? "")) return false;
  if (!Array.isArray(rule.resources) || rule.resources.length === 0) return true;
  const combined = req.subresource ? `${req.resource}/${req.subresource}` : req.resource;
  for (const gr of rule.resources) {
    if ((gr.group ?? "") !== (req.group ?? "")) continue;
    if (!Array.isArray(gr.resources) || gr.resources.length === 0) return true;
    for (const res of gr.resources) {
      if (Array.isArray(gr.resourceNames) && gr.resourceNames.length > 0 && !has(gr.resourceNames, req.name)) continue;
      if (res === combined || res === "*") return true;
      if (req.subresource && (res === `*/${req.subresource}` || res === `${req.resource}/*`)) return true;
    }
  }
  return false;
}

function nonResourceMatches(rule, req) {
  if (!req.nonResourceURL) return false;
  return rule.nonResourceURLs.some((u) => u === req.nonResourceURL || (u.endsWith("*") && req.nonResourceURL.startsWith(u.slice(0, -1))));
}

/**
 * True when an audit policy rule matches a request, by the API server's rule: every field the
 * rule sets must match. users, userGroups (any group), verbs; then namespaces and resources
 * for a resource request, or nonResourceURLs for a non-resource request.
 */
export function ruleMatches(rule, req) {
  if (Array.isArray(rule.users) && rule.users.length > 0 && !has(rule.users, req.user)) return false;
  if (Array.isArray(rule.userGroups) && rule.userGroups.length > 0 && !(req.groups ?? []).some((g) => has(rule.userGroups, g))) return false;
  if (Array.isArray(rule.verbs) && rule.verbs.length > 0 && !has(rule.verbs, req.verb)) return false;
  if ((Array.isArray(rule.namespaces) && rule.namespaces.length > 0) || (Array.isArray(rule.resources) && rule.resources.length > 0)) return resourceMatches(rule, req);
  if (Array.isArray(rule.nonResourceURLs) && rule.nonResourceURLs.length > 0) return nonResourceMatches(rule, req);
  return true;
}

/** The level the first matching rule gives a request, or "None" when no rule matches. */
export function policyLevel(policy, req) {
  for (const rule of policy?.rules ?? []) {
    if (ruleMatches(rule, req)) return rule.level;
  }
  return "None";
}

/** The three requests part 4 asks the policy about. */
export const POLICY_QUESTIONS = {
  secrets: { user: "amina", groups: ["kapra-devs", "system:authenticated"], verb: "get", namespace: NS, group: "", resource: "secrets", name: "db-password" },
  deploymentDelete: { user: "amina", groups: ["kapra-devs", "system:authenticated"], verb: "delete", namespace: NS, group: "apps", resource: "deployments", name: "daftar-api" },
  proxyWatch: { user: "system:kube-proxy", groups: ["system:authenticated"], verb: "watch", namespace: "", group: "", resource: "services" },
};

/** An RFC 3339 time with any number of fraction digits, in milliseconds. */
export function tsMs(ts) {
  if (!ts) return NaN;
  return Date.parse(String(ts).replace(/(\.\d{3})\d+/, "$1"));
}

/** Parses audit log text (one JSON event per line); lines that are not JSON are skipped. */
export function parseAuditLines(text) {
  const out = [];
  for (const line of String(text).split("\n")) {
    const s = line.trim();
    if (!s.startsWith("{")) continue;
    try { out.push(JSON.parse(s)); } catch { /* a line cut by rotation */ }
  }
  return out;
}

/** The startedAt time of a container from `crictl inspect` JSON, in milliseconds. */
export function containerStartedMs(inspectJson) {
  const j = typeof inspectJson === "string" ? JSON.parse(inspectJson) : inspectJson;
  return tsMs(j?.status?.startedAt);
}

/**
 * What part 4 needs from the audit events, given the last API server start (ms):
 * { foundBeforeFix, delete, rsDelete, secretGet }, where delete, rsDelete and secretGet are
 * { time, user, code, level, bodyLogged, name } or null. Only ResponseComplete events count.
 */
export function analyzeAudit(events, startMs) {
  const done = events.filter((e) => (e.stage ?? "ResponseComplete") === "ResponseComplete");
  const t = (e) => tsMs(e.stageTimestamp ?? e.requestReceivedTimestamp);
  const byTime = (a, b) => t(a) - t(b);
  const pick = (e) => e && {
    time: e.stageTimestamp ?? e.requestReceivedTimestamp ?? null,
    user: e.user?.username ?? null,
    code: e.responseStatus?.code ?? null,
    level: e.level ?? null,
    name: e.objectRef?.name ?? null,
    bodyLogged: Object.hasOwn(e, "requestObject") || Object.hasOwn(e, "responseObject"),
  };
  const deployDeletes = done.filter((e) => e.verb === "delete" && e.objectRef?.resource === "deployments" && !e.objectRef?.subresource).sort(byTime);
  const foundBeforeFix = deployDeletes.some((e) => e.user?.username === "amina" && t(e) < startMs);
  const first = deployDeletes.find((e) => e.objectRef?.namespace === NS && e.objectRef?.name === "daftar-api" && t(e) >= startMs) ?? null;
  let rs = null;
  if (first) {
    rs = done
      .filter((e) => e.verb === "delete" && e.objectRef?.resource === "replicasets" && e.objectRef?.namespace === NS && String(e.objectRef?.name ?? "").startsWith("daftar-api-") && t(e) >= t(first))
      .sort(byTime)[0] ?? null;
  }
  const secretReads = done
    .filter((e) => e.objectRef?.resource === "secrets" && e.objectRef?.name === "db-password" && e.objectRef?.namespace === NS && e.user?.username === "amina" && e.verb === "get" && t(e) >= startMs)
    .sort(byTime);
  return { foundBeforeFix, delete: pick(first), rsDelete: pick(rs), secretGet: pick(secretReads.at(-1) ?? null) };
}

// ---------------------------------------------------------------------------
// Files, Git and the record

/** The .gitignore lines from REQUIRED_IGNORES that a .gitignore text lacks. */
export function missingIgnores(text) {
  const lines = new Set(String(text).split("\n").map((s) => s.trim()));
  return REQUIRED_IGNORES.filter((l) => !lines.has(l));
}

function git(dir, args) {
  const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  if (r.error) return { code: 127, stdout: "", stderr: String(r.error.message) };
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** null when Git can be used in dir, else the reason it cannot. */
export function gitUnavailable(dir) {
  const r = git(dir, ["rev-parse", "--is-inside-work-tree"]);
  if (r.code === 127) return "git is not installed";
  if (r.code !== 0 || r.stdout.trim() !== "true") return "not a Git repository";
  return null;
}

/** Tracked files under dir whose names must never be committed (paths relative to dir). */
export function trackedSensitiveFiles(dir) {
  const r = git(dir, ["ls-files", "--", "."]);
  if (r.code !== 0) throw new Error(`git ls-files failed: ${r.stderr.trim()}`);
  return r.stdout.split("\n").map((s) => s.trim()).filter(Boolean).filter((f) => SENSITIVE_FILE.test(f));
}

/**
 * Was the guess in `file` committed before the run? { ok, message }.
 * ok when the file has a commit, has no change since that commit, and, once facts.json has
 * a commit that adds facts named `<prefix>.*`, the guess commit comes before it in history.
 */
export function guessCommittedBeforeRun(file, factsFile, prefix) {
  const dir = path.dirname(file);
  const base = path.basename(file);
  const last = git(dir, ["log", "-1", "--format=%H", "--", base]).stdout.trim();
  if (!last) return { ok: false, message: `${base} has no commit: your guess must be committed before the run (git add, git commit)` };
  if (git(dir, ["status", "--porcelain", "--", base]).stdout.trim()) {
    return { ok: false, message: `${base} changed after its last commit: your guess must be committed before the run` };
  }
  if (factsFile && fs.existsSync(factsFile) && !gitUnavailable(path.dirname(factsFile))) {
    const fdir = path.dirname(factsFile);
    const firstFacts = git(fdir, ["log", "--reverse", "--format=%H", `-S${prefix}.`, "--", path.basename(factsFile)]).stdout.trim().split("\n")[0];
    if (firstFacts) {
      const before = firstFacts !== last && git(dir, ["merge-base", "--is-ancestor", last, firstFacts]).code === 0;
      if (!before) return { ok: false, message: `your guess must be committed before the run: the last commit of ${base} is not older than the first commit of ${prefix} facts` };
    }
  }
  return { ok: true, message: "" };
}

/** Reads a part's prediction.json; { value, error }. */
export function readGuess(file, key) {
  if (!fs.existsSync(file)) return { value: null, error: `${path.basename(file)} is missing` };
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    return { value: j?.[key] ?? null, error: null };
  } catch (err) {
    return { value: null, error: `${path.basename(file)} is not valid JSON (${err.message})` };
  }
}

/** Collects printed lines so run.mjs --record can write them to results.md. */
export function reporter() {
  const lines = [];
  return {
    lines,
    say(line = "") {
      console.log(line);
      lines.push(line);
    },
  };
}

/** Writes results.md for run.mjs --record. The lines must hold no token, key or Secret value. */
export function writeResults(dir, title, command, lines) {
  for (const l of lines) if (TOKEN_PATTERN.test(l)) throw new Error("writeResults(): a line looks like a bootstrap token; nothing written");
  const text = [
    `# ${title}`,
    "",
    `Recorded by \`${command} --record\` on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "```text",
    `$ ${command}`,
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(dir, "results.md"), text);
}
