// Lab 26.2: probe.mjs, one connection test from a throwaway Pod (challenge 8 part 3's helper, with guard(26)).
//
//   node probe.mjs --from <namespace>/<app-label> --to <host>:<port>
//   node probe.mjs --from <namespace>/<app-label> --lookup <host>
//   node probe.mjs --from <namespace>/<app-label> --http <host>:<port><path>
//
// It starts Pod l26-probe-<6 letters> in <namespace> with the label app=<app-label>, so the
// policies treat it exactly like any Pod with that label. The Pod meets the restricted level
// (user 10001, no privilege escalation, no capabilities, RuntimeDefault seccomp, read-only root,
// no token) and uses the daftar-api:1.0.0 image, so no extra image is pulled. It tries three
// times, 1 s apart, and stops at the first success. The last line is "allowed" (for --http
// "allowed: HTTP <status>"), "blocked: name lookup failed" or "blocked: no connection".
// Exit 0 allowed, 2 blocked, 1 probe error (Pod refused, image missing, timeout).
//
// Run probes one at a time, never in parallel: a probe labelled app=daftar-api is briefly
// selected by the api's Service. probe() returns only after its Pod has finished.
//
// run.mjs imports probe({ from, to | lookup | http }), which resolves to
// { result: "allowed" | "blocked", reason, httpStatus, lastError, log } and throws on a probe error.

import { guard, kubectlJson, kubectlRun, sleep } from "../../toolkit/kube.js";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
const MAIN = isMain();
if (MAIN) guard(26, { quiet: true });

// The script the probe Pod runs: node -e <IN_POD> <mode> <host> <port> <path>
const IN_POD = String.raw`
const dns = require("node:dns");
const net = require("node:net");
const [mode, host, port, path] = process.argv.slice(1);
const resolver = new dns.promises.Resolver({ timeout: 2000, tries: 1 });
const fqdn = host.endsWith(".") ? host : host + ".";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function connect(ip) {
  return new Promise((resolve) => {
    const s = net.connect({ host: ip, port: Number(port) });
    const done = (text, ok) => { clearTimeout(t); s.destroy(); resolve({ text, ok }); };
    const t = setTimeout(() => done("no answer in 3 s", false), 3000);
    s.once("connect", () => done("connected", true));
    s.once("error", (e) => done("no connection (" + (e.code || e.message) + ")", false));
  });
}
async function get() {
  try {
    const r = await fetch("http://" + host + ":" + port + path, { signal: AbortSignal.timeout(3000) });
    return { text: "HTTP " + r.status, ok: true, status: r.status };
  } catch (e) {
    if (e.name === "TimeoutError" || e.name === "AbortError") return { text: "no answer in 3 s", ok: false };
    const code = (e.cause && (e.cause.code || e.cause.message)) || e.message;
    return { text: "no connection (" + code + ")", ok: false };
  }
}
(async () => {
  let reason = "name lookup failed";
  for (let n = 1; n <= 3; n += 1) {
    if (n > 1) await wait(1000);
    let ip;
    try { ip = (await resolver.resolve4(fqdn))[0]; } catch { ip = null; }
    if (!ip) { console.log("try " + n + ": name lookup failed"); reason = "name lookup failed"; continue; }
    if (mode === "lookup") { console.log("try " + n + ": " + host + " is " + ip); console.log("allowed"); process.exit(0); }
    const r = mode === "http" ? await get() : await connect(ip);
    console.log("try " + n + ": " + r.text);
    if (r.ok) { console.log(mode === "http" ? "allowed: HTTP " + r.status : "allowed"); process.exit(0); }
    reason = "no connection";
  }
  console.log("blocked: " + reason);
  process.exit(2);
})();
`;

const RESOURCES = { requests: { cpu: "10m", memory: "48Mi" }, limits: { cpu: "100m", memory: "96Mi" } };

/** Parses "<namespace>/<app-label>". */
function parseFrom(from) {
  const m = String(from ?? "").match(/^([a-z0-9-]+)\/([a-z0-9-]+)$/);
  if (!m) throw new Error(`--from ${from} is not <namespace>/<app-label>, for example kapra/daftar-web`);
  return { namespace: m[1], app: m[2] };
}

/** The mode, host, port and path of a target, and the text printed for it. */
function parseTarget({ to, lookup, http }) {
  if (lookup) return { mode: "lookup", host: lookup, port: "0", path: "/", label: lookup };
  const value = to ?? http;
  const m = String(value ?? "").match(/^([a-z0-9.-]+):(\d+)(\/.*)?$/);
  if (!m) throw new Error(`${to ? "--to" : "--http"} ${value} is not <host>:<port>${to ? "" : "<path>"}`);
  if (to) return { mode: "to", host: m[1], port: m[2], path: "/", label: `${m[1]}:${m[2]}` };
  const p = m[3] ?? "/";
  return { mode: "http", host: m[1], port: m[2], path: p, label: `http://${m[1]}:${m[2]}${p}` };
}

function podManifest(name, namespace, app, t) {
  return {
    apiVersion: "v1",
    kind: "Pod",
    metadata: { name, namespace, labels: { app, "kc.probe": "true", "kc.lab": "26-2" } },
    spec: {
      automountServiceAccountToken: false,
      restartPolicy: "Never",
      activeDeadlineSeconds: 60,
      securityContext: { runAsNonRoot: true, runAsUser: 10001, runAsGroup: 10001, seccompProfile: { type: "RuntimeDefault" } },
      containers: [{
        name: "probe",
        image: "daftar-api:1.0.0",
        imagePullPolicy: "IfNotPresent",
        command: ["node", "-e", IN_POD, t.mode, t.host, t.port, t.path],
        securityContext: { allowPrivilegeEscalation: false, capabilities: { drop: ["ALL"] }, readOnlyRootFilesystem: true },
        resources: RESOURCES,
      }],
    },
  };
}

class ProbeError extends Error {}

/**
 * Runs one probe and resolves to { result, reason, httpStatus, lastError, log }.
 * Prints the probe line and the Pod's log unless { quiet: true }. Throws ProbeError on a probe error.
 */
export async function probe(opts) {
  const { namespace, app } = parseFrom(opts.from);
  const t = parseTarget(opts);
  const print = opts.quiet ? () => {} : (l) => console.log(l);
  const letters = Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join("");
  const name = `l26-probe-${letters}`;
  print(`probe ${namespace}/${app} -> ${t.label}`);
  const created = kubectlRun(["create", "-f", "-"], { input: JSON.stringify(podManifest(name, namespace, app, t)), allowFail: true });
  if (created.code !== 0) throw new ProbeError(`the probe Pod was refused: ${(created.stderr || created.stdout).trim()}`);
  try {
    const deadline = Date.now() + 90000;
    let pod;
    for (;;) {
      pod = kubectlJson(["get", "pod", name, "-n", namespace]);
      const phase = pod.status?.phase;
      if (phase === "Succeeded" || phase === "Failed") break;
      const waiting = (pod.status?.containerStatuses ?? [])[0]?.state?.waiting?.reason;
      if (waiting === "ErrImageNeverPull" || waiting === "ErrImagePull" || waiting === "ImagePullBackOff") {
        throw new ProbeError(`the probe Pod cannot start (${waiting}): load the image with kind load docker-image daftar-api:1.0.0 --name kc-c26`);
      }
      if (Date.now() > deadline) throw new ProbeError(`the probe Pod ${name} did not finish within 90 s`);
      await sleep(1000);
    }
    const log = kubectlRun(["logs", name, "-n", namespace], { allowFail: true }).stdout.trimEnd();
    for (const l of log.split("\n").filter(Boolean)) print(l);
    const all = log.split("\n").filter(Boolean);
    const last = all[all.length - 1] ?? "";
    const tries = all.filter((l) => /^try \d+: /.test(l));
    const lastError = tries.length ? tries[tries.length - 1].replace(/^try \d+: /, "") : "";
    if (last.startsWith("allowed")) {
      const m = last.match(/HTTP (\d+)/);
      return { result: "allowed", reason: "", httpStatus: m ? Number(m[1]) : null, lastError, log };
    }
    if (last.startsWith("blocked: ")) {
      return { result: "blocked", reason: last.slice("blocked: ".length), httpStatus: null, lastError, log };
    }
    const why = pod.status?.reason ? ` (${pod.status.reason})` : "";
    throw new ProbeError(`the probe Pod ${name} ended ${pod.status?.phase}${why} without a result${log ? `:\n${log}` : ""}`);
  } finally {
    kubectlRun(["delete", "pod", name, "-n", namespace, "--wait=false", "--ignore-not-found"], { allowFail: true });
  }
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (!["--from", "--to", "--lookup", "--http"].includes(flag)) throw new Error(`unknown option ${flag}`);
    const value = argv[i + 1];
    if (value === undefined) throw new Error(`${flag} needs a value`);
    out[flag.slice(2)] = value;
    i += 1;
  }
  if (!out.from) throw new Error("--from <namespace>/<app-label> is missing");
  if ([out.to, out.lookup, out.http].filter(Boolean).length !== 1) throw new Error("give one of --to <host>:<port>, --lookup <host> or --http <host>:<port><path>");
  return out;
}

if (MAIN) {
  console.log("context kind-kc-c26: ok");
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`probe.mjs: ${err.message}`);
    process.exit(1);
  }
  probe(args).then(
    (r) => { process.exitCode = r.result === "allowed" ? 0 : 2; },
    (err) => { console.error(`probe.mjs: ${err.message}`); process.exitCode = 1; },
  );
}
