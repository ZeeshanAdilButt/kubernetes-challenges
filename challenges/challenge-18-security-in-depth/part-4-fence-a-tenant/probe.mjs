// probe.mjs: challenge 18 part 4 (given). Challenge 8's probe helper, with the label
// kc.challenge: "18", the Pod name prefix c18-probe- and challenge 18's probe resources.
//
//   node probe.mjs --from <namespace>/<app-label> --to <host>:<port>
//   node probe.mjs --from <namespace>/<app-label> --lookup <host>
//   node probe.mjs --from <namespace>/<app-label> --http <host>:<port><path>
//
// It starts one short-lived Pod c18-probe-<6 letters> in <namespace>, labelled app=<app-label>,
// that meets the restricted Pod Security level, tries three times (1 s apart) and prints each
// try, then allowed or blocked. Exit 0 allowed, 2 blocked, 1 when the probe itself failed
// (Pod refused, image missing, timeout). Run probes one at a time, never in parallel.
//
// run.mjs imports probe({ from, to | lookup | http }), which returns
// { result: "allowed" | "blocked", reason, httpStatus, lastError } and throws on a probe error.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { guard, guardState, kubectlRun, sleep } from "../../../toolkit/kube.js";

export const PREFIX = "c18-probe-";
export const LABELS = { "kc.probe": "true", "kc.challenge": "18" };
export const RESOURCES = { requests: { cpu: "50m", memory: "32Mi" }, limits: { cpu: "200m", memory: "64Mi" } };

// The script that runs inside the Pod (CommonJS, Node 24): argv is mode, host, port, path.
export const POD_SCRIPT = String.raw`
const dns = require("node:dns");
const net = require("node:net");
const [mode, host, port, urlPath] = process.argv.slice(1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function connect(ip) {
  return new Promise((resolve) => {
    const s = net.connect({ host: ip, port: Number(port) });
    const t = setTimeout(() => { s.destroy(); resolve("no answer in 3 s"); }, 3000);
    s.once("connect", () => { clearTimeout(t); s.destroy(); resolve("connected"); });
    s.once("error", (e) => { clearTimeout(t); resolve("no connection (" + (e.code || e.message) + ")"); });
  });
}
async function get() {
  try {
    const res = await fetch("http://" + host + ":" + port + (urlPath || "/"), { signal: AbortSignal.timeout(3000) });
    return { ok: true, text: "HTTP " + res.status };
  } catch (e) {
    if (e && (e.name === "TimeoutError" || e.name === "AbortError")) return { ok: false, text: "no answer in 3 s" };
    const code = (e && e.cause && e.cause.code) || (e && e.message) || "error";
    return { ok: false, text: "no connection (" + code + ")" };
  }
}
(async () => {
  let failed = "connection";
  for (let n = 1; n <= 3; n++) {
    const resolver = new dns.promises.Resolver({ timeout: 2000, tries: 1 });
    let ips = null;
    try { ips = await resolver.resolve4(host); } catch (e) { ips = null; }
    if (!ips || ips.length === 0) {
      console.log("try " + n + ": name lookup failed");
      failed = "lookup";
    } else if (mode === "lookup") {
      console.log("try " + n + ": resolved " + ips[0]);
      console.log("allowed");
      return;
    } else if (mode === "to") {
      const r = await connect(ips[0]);
      console.log("try " + n + ": " + r);
      if (r === "connected") { console.log("allowed"); return; }
      failed = "connection";
    } else {
      const r = await get();
      console.log("try " + n + ": " + r.text);
      if (r.ok) { console.log("allowed: " + r.text); return; }
      failed = "connection";
    }
    if (n < 3) await sleep(1000);
  }
  console.log(failed === "lookup" ? "blocked: name lookup failed" : "blocked: no connection");
})();
`;

export class ProbeError extends Error {}

/** Parses "<namespace>/<app-label>" and the target into the probe's parts. */
export function probePlan({ from, to, lookup, http }) {
  const m = String(from ?? "").match(/^([a-z0-9-]+)\/([a-z0-9.-]+)$/);
  if (!m) throw new ProbeError(`--from must be <namespace>/<app-label>, got ${JSON.stringify(from)}`);
  const [namespace, app] = [m[1], m[2]];
  if ([to, lookup, http].filter(Boolean).length !== 1) throw new ProbeError("give exactly one of --to <host>:<port>, --lookup <host>, --http <host>:<port><path>");
  if (lookup) return { namespace, app, mode: "lookup", host: lookup, port: "", path: "", target: lookup };
  const target = to ?? http;
  const t = String(target).match(/^([A-Za-z0-9.-]+):(\d+)(\/.*)?$/);
  if (!t) throw new ProbeError(`target must be <host>:<port>${http ? "<path>" : ""}, got ${JSON.stringify(target)}`);
  if (to && t[3]) throw new ProbeError("--to takes <host>:<port> without a path; use --http for a path");
  return { namespace, app, mode: to ? "to" : "http", host: t[1], port: t[2], path: t[3] ?? "/", target };
}

/** The probe Pod as a JSON object. */
export function probePod(plan, name) {
  return {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name, namespace: plan.namespace, labels: { app: plan.app, ...LABELS } },
    spec: {
      restartPolicy: "Never",
      activeDeadlineSeconds: 60,
      automountServiceAccountToken: false,
      securityContext: { runAsNonRoot: true, runAsUser: 10001, runAsGroup: 10001, seccompProfile: { type: "RuntimeDefault" } },
      containers: [{
        name: "probe",
        image: "daftar-api:1.0.0",
        imagePullPolicy: "IfNotPresent",
        command: ["node", "-e", POD_SCRIPT, plan.mode, plan.host, plan.port, plan.path],
        resources: RESOURCES,
        securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] }, readOnlyRootFilesystem: true },
      }],
    },
  };
}

/** Reads the probe Pod's log: { result, reason, httpStatus, lastError }. */
export function parseProbeLog(log) {
  const lines = String(log).split("\n").map((l) => l.trim()).filter(Boolean);
  const last = lines[lines.length - 1] ?? "";
  const tries = lines.filter((l) => /^try \d+: /.test(l));
  const lastTry = tries.length ? tries[tries.length - 1].replace(/^try \d+: /, "") : null;
  const status = (last.match(/^allowed: HTTP (\d+)$/) ?? [])[1];
  if (last === "allowed" || status) return { result: "allowed", reason: "", httpStatus: status ? Number(status) : null, lastError: null };
  if (last.startsWith("blocked: ")) return { result: "blocked", reason: last.slice("blocked: ".length), httpStatus: null, lastError: lastTry };
  throw new ProbeError(`the probe printed no result${last ? ` (last line: ${last})` : ""}`);
}

const randomLetters = (n) => Array.from({ length: n }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("");

/** Runs one probe and returns after its Pod has finished and been deleted. Needs guard(18) first. */
export async function probe(opts, { print = () => {} } = {}) {
  if (!guardState()) throw new ProbeError("probe(): call guard(18) first");
  const plan = probePlan(opts);
  const name = `${PREFIX}${randomLetters(6)}`;
  print(`probe ${plan.namespace}/${plan.app} -> ${plan.target}`);
  const created = kubectlRun(["create", "-f", "-"], { input: JSON.stringify(probePod(plan, name)) });
  if (created.code !== 0) throw new ProbeError(`the probe Pod was refused: ${created.stderr.trim()}`);
  try {
    let phase = "";
    const deadline = Date.now() + 75000;
    while (Date.now() < deadline) {
      const r = kubectlRun(["get", "pod", name, "-n", plan.namespace, "-o", "jsonpath={.status.phase}"]);
      phase = r.stdout.trim();
      if (phase === "Succeeded" || phase === "Failed") break;
      await sleep(1000);
    }
    const logs = kubectlRun(["logs", name, "-n", plan.namespace]);
    const text = logs.code === 0 ? logs.stdout : "";
    for (const line of text.split("\n").filter(Boolean)) print(line);
    if (phase !== "Succeeded") {
      const why = kubectlRun(["get", "pod", name, "-n", plan.namespace, "-o", "jsonpath={.status.reason} {.status.containerStatuses[0].state.waiting.reason} {.status.containerStatuses[0].state.terminated.reason}"]).stdout.trim();
      throw new ProbeError(`the probe Pod did not finish (phase ${phase || "unknown"}${why ? `, ${why}` : ""}): is daftar-api:1.0.0 loaded into kc-c18?`);
    }
    return parseProbeLog(text);
  } finally {
    kubectlRun(["delete", "pod", name, "-n", plan.namespace, "--ignore-not-found", "--wait=false"]);
  }
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!["--from", "--to", "--lookup", "--http"].includes(key) || argv[i + 1] === undefined) {
      throw new ProbeError("usage: node probe.mjs --from <namespace>/<app-label> (--to <host>:<port> | --lookup <host> | --http <host>:<port><path>)");
    }
    out[key.slice(2)] = argv[i + 1];
  }
  return out;
}

async function main() {
  guard(18);
  try {
    const r = await probe(parseArgs(process.argv.slice(2)), { print: (l) => console.log(l) });
    process.exitCode = r.result === "allowed" ? 0 : 2;
  } catch (err) {
    if (!(err instanceof ProbeError)) throw err;
    console.error(`probe.mjs: ${err.message}`);
    process.exitCode = 1;
  }
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
