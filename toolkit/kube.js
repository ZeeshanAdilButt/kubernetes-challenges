// toolkit/kube.js: run kubectl, kind, docker and helm for the challenges, with the context guard.
// Node 24 ESM, no dependencies.
//
// Safety rules this file enforces:
//   - guard(N) passes only when `kubectl config current-context` is exactly kind-kc-c<N>.
//     It decides from the kubeconfig alone and sends no request to any cluster first.
//   - After guard(N), every kubectl and helm call is pinned to that context with --context,
//     so switching contexts in another terminal halfway through a run cannot redirect it.
//   - guardContexts(names) clears a fixed list of kind-kc-c<N> contexts (challenge 11 and lab 23.5);
//     every call must then name its context.
//   - kubectl() refuses to run before a guard has passed, except for local-only subcommands
//     (kubectl kustomize, kubectl version --client, kubectl config reads).
//   - dockerExec() runs only in the node containers of the guarded cluster (kc-c<N>-...).
//
// Sync helpers (kubectl, kubectlRun, docker, kind, helm) block the event loop. While a load
// generator runs in the same process (toolkit/load.js startLoad), use the Async versions.
//
// The binaries can be replaced for tests with KC_KUBECTL, KC_KIND, KC_DOCKER and KC_HELM.

import { execFile, spawn, spawnSync } from "node:child_process";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import path from "node:path";

const MAX_BUFFER = 256 * 1024 * 1024;

function bin(name) {
  return process.env[`KC_${name.toUpperCase()}`] || name;
}

// ---------------------------------------------------------------------------
// Errors and the uncaught GuardError printer

export class GuardError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "GuardError";
    Object.assign(this, details);
  }
}

export class CommandError extends Error {
  constructor(tool, args, result) {
    const detail = (result.stderr || result.stdout || "").trim();
    super(`${tool} ${args.join(" ")} failed (exit ${result.code})${detail ? `: ${detail}` : ""}`);
    this.name = "CommandError";
    this.code = result.code;
    this.stdout = result.stdout;
    this.stderr = result.stderr;
  }
}

// A script that does not catch a GuardError prints only the guard message and exits 1,
// with no stack trace. Other errors keep Node's usual shape (stack, exit 1). When another
// listener is present (node:test has one), it handles everything but the GuardError.
function onFatal(err) {
  if (err instanceof GuardError) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
  if (process.listenerCount("uncaughtException") + process.listenerCount("unhandledRejection") > 2) return;
  process.stderr.write(`${err && err.stack ? err.stack : String(err)}\n`);
  process.exit(1);
}
if (!globalThis.__kcFatalInstalled) {
  globalThis.__kcFatalInstalled = true;
  process.on("uncaughtException", onFatal);
  process.on("unhandledRejection", onFatal);
}

// ---------------------------------------------------------------------------
// Running commands

function runSync(tool, args, opts = {}) {
  const started = Date.now();
  const r = spawnSync(bin(tool), args, {
    input: opts.input,
    encoding: "utf8",
    maxBuffer: MAX_BUFFER,
    timeout: opts.timeoutMs,
    env: opts.env ?? process.env,
  });
  const ms = Date.now() - started;
  if (r.error) {
    const missing = r.error.code === "ENOENT";
    return { code: missing ? 127 : 1, stdout: r.stdout ?? "", stderr: missing ? `${tool}: command not found` : String(r.error.message), ms };
  }
  return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "", ms };
}

function runAsync(tool, args, opts = {}) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = execFile(bin(tool), args, { encoding: "utf8", maxBuffer: MAX_BUFFER, timeout: opts.timeoutMs }, (err, stdout, stderr) => {
      const ms = Date.now() - started;
      if (err && err.code === "ENOENT") return resolve({ code: 127, stdout: "", stderr: `${tool}: command not found`, ms });
      const code = err ? (typeof err.code === "number" ? err.code : 1) : 0;
      resolve({ code, stdout: stdout ?? "", stderr: stderr ?? (err ? String(err.message) : ""), ms });
    });
    if (opts.input !== undefined) child.stdin.end(opts.input);
  });
}

/**
 * Runs a tool with no guard and returns { code, stdout, stderr, ms }. Only for toolkit
 * scripts that make the context themselves (cluster.mjs) or read local facts (check-setup.mjs).
 * Challenge scripts use kubectl(), kubectlRun() and the others.
 */
export function unguardedRun(tool, args, opts = {}) {
  return runSync(tool, args, opts);
}

// ---------------------------------------------------------------------------
// The context guard

let guarded = null; // { contexts: [...], clusters: [...], pinned: "kind-kc-cN" | null }

/** The guard state, for tests and for scripts that print it. */
export function guardState() {
  return guarded ? { ...guarded } : null;
}

/** Forget the guard (tests only). */
export function resetGuard() {
  guarded = null;
}

/**
 * The cluster name for a challenge: 5, "5", "kc-c5" and "kind-kc-c5" all give "kc-c5".
 * With no argument, the number comes from the calling script's folder
 * (challenges/challenge-5-.../ or challenges/lab-23-2-.../ gives kc-c5 or kc-c23).
 */
export function clusterFor(n, scriptPath = process.argv[1] ?? "") {
  if (n === undefined || n === null || n === "") {
    const m = scriptPath.split(path.sep).join("/").match(/\/(?:challenge|lab)-(\d+)-/);
    if (!m) throw new Error(`guard(): cannot tell the challenge from ${scriptPath || "this script"}; call guard(N) with the number`);
    return `kc-c${Number(m[1])}`;
  }
  if (typeof n === "number" && Number.isInteger(n) && n >= 0) return `kc-c${n}`;
  const s = String(n).trim();
  if (/^\d+$/.test(s)) return `kc-c${Number(s)}`;
  const m = s.match(/^(?:kind-)?(kc-c\d+b?)$/);
  if (m) return m[1];
  throw new Error(`guard(): ${JSON.stringify(n)} is not a challenge number or a kc-c<N> cluster name`);
}

export function guardMessage(current, expected) {
  return [
    "context guard: stopped",
    `  current kubectl context: ${current || "none"}`,
    `  this script runs only against: ${expected}`,
    `  switch with: kubectl config use-context ${expected}`,
  ].join("\n");
}

/** The current kubectl context, or "" when none is set. Reads the kubeconfig only. */
export function currentContext() {
  const r = runSync("kubectl", ["config", "current-context"]);
  if (r.code === 127) throw new GuardError("context guard: stopped\n  kubectl is not installed or not on the PATH (node toolkit/check-setup.mjs)", { current: "", expected: "" });
  if (r.code !== 0) return "";
  return r.stdout.trim();
}

/**
 * Stops unless the current context is exactly kind-kc-c<N>. Throws GuardError (with
 * .current and .expected) and prints nothing on refusal; prints "context guard: ok (...)"
 * when it passes. Returns the context name.
 */
export function guard(n, opts = {}) {
  const cluster = clusterFor(n);
  const expected = `kind-${cluster}`;
  const current = currentContext();
  if (current !== expected) {
    guarded = null;
    throw new GuardError(guardMessage(current, expected), { current, expected });
  }
  guarded = { contexts: [expected], clusters: [cluster], pinned: expected };
  if (!opts.quiet) console.log(`context guard: ok (${expected})`);
  return expected;
}

/**
 * Clears several contexts of one challenge, for scripts that work on two clusters
 * (kind-kc-c11 and kind-kc-c11b). Every name must start with the first name, and every
 * name in `require` (default: all) must exist in the kubeconfig. Never reads or changes
 * the current context. After it, kubectl() needs { context } on every call.
 * Returns the names that exist.
 */
export function guardContexts(names, opts = {}) {
  if (!Array.isArray(names) || names.length === 0) throw new Error("guardContexts(): pass a list such as [\"kind-kc-c11\", \"kind-kc-c11b\"]");
  const prefix = names[0];
  for (const name of names) {
    if (!/^kind-kc-c\d+b?$/.test(name) || !name.startsWith(prefix)) {
      guarded = null;
      throw new GuardError(`context guard: stopped\n  ${name} is not a context of this challenge: this script runs only against contexts starting with ${prefix}`, { current: name, expected: prefix });
    }
  }
  const require = opts.require ?? names;
  const r = runSync("kubectl", ["config", "get-contexts", "-o", "name"]);
  if (r.code === 127) throw new GuardError("context guard: stopped\n  kubectl is not installed or not on the PATH (node toolkit/check-setup.mjs)");
  const present = new Set(r.code === 0 ? r.stdout.split("\n").map((s) => s.trim()).filter(Boolean) : []);
  for (const name of require) {
    if (!names.includes(name)) throw new Error(`guardContexts(): ${name} is in require but not in the list`);
    if (!present.has(name)) {
      const cluster = name.replace(/^kind-/, "");
      const flags = opts.createFlags ?? (cluster.endsWith("b") ? " --nodes 3" : "");
      guarded = null;
      throw new GuardError(`context ${name} not found. Create the cluster first: node toolkit/cluster.mjs create ${cluster}${flags}`, { current: "", expected: name });
    }
  }
  const found = names.filter((n) => present.has(n));
  guarded = { contexts: [...names], clusters: names.map((n) => n.replace(/^kind-/, "")), pinned: null };
  if (!opts.quiet) console.log(`context guard: ok (${found.join(", ")})`);
  return found;
}

function isLocalOnly(args) {
  const [a, b] = args;
  if (a === "kustomize") return true;
  if (a === "version" && args.includes("--client")) return true;
  if (a === "config" && ["current-context", "get-contexts", "view"].includes(b)) return true;
  return false;
}

/** The arguments with --context added, after checking the guard allows that context. */
export function withContext(args, opts = {}) {
  if (isLocalOnly(args)) return args;
  if (!guarded) throw new GuardError("context guard: stopped\n  this script called kubectl before guard(N); call guard(N) first");
  const ctx = opts.context ?? guarded.pinned;
  if (!ctx) throw new GuardError(`context guard: stopped\n  pass { context } to every call; this script cleared ${guarded.contexts.join(", ")}`);
  if (!guarded.contexts.includes(ctx)) throw new GuardError(`context guard: stopped\n  context ${ctx} was not cleared by the guard (cleared: ${guarded.contexts.join(", ")})`);
  return ["--context", ctx, ...args];
}

// ---------------------------------------------------------------------------
// kubectl

/** Runs kubectl and returns stdout (trailing newline removed). Throws CommandError on a non-zero exit. */
export function kubectl(args, opts = {}) {
  const full = withContext(args, opts);
  const r = runSync("kubectl", full, opts);
  if (r.code !== 0) throw new CommandError("kubectl", args, r);
  return r.stdout.trimEnd();
}

/** kubectl with -o json, parsed. */
export function kubectlJson(args, opts = {}) {
  return JSON.parse(kubectl([...args, "-o", "json"], opts));
}

/**
 * Runs kubectl and returns { code, stdout, stderr, ms }. It does not throw when kubectl
 * fails, so scripts can measure refusals and read -v=6 lines from stderr. `allowFail` is
 * accepted for readability; the guard still applies.
 */
export function kubectlRun(args, opts = {}) {
  const full = withContext(args, opts);
  return runSync("kubectl", full, opts);
}

/** Async kubectl: resolves to stdout, rejects with CommandError. Safe to use while load runs. */
export async function kubectlAsync(args, opts = {}) {
  const full = withContext(args, opts);
  const r = await runAsync("kubectl", full, opts);
  if (r.code !== 0) throw new CommandError("kubectl", args, r);
  return r.stdout.trimEnd();
}

/** Async kubectlRun: resolves to { code, stdout, stderr, ms }. */
export async function kubectlRunAsync(args, opts = {}) {
  const full = withContext(args, opts);
  return runAsync("kubectl", full, opts);
}

/** Starts a long-running kubectl (a watch, logs -f) and returns the ChildProcess. */
export function kubectlSpawn(args, opts = {}) {
  const full = withContext(args, opts);
  return spawn(bin("kubectl"), full, { stdio: ["ignore", "pipe", "pipe"] });
}

/**
 * kubectl port-forward <target> :<remotePort>, with a free local port chosen by kubectl.
 * Resolves to { port, url, stop() } once kubectl prints its "Forwarding from" line.
 */
export function portForward(target, remotePort, opts = {}) {
  const args = ["port-forward", target, `:${remotePort}`];
  if (opts.namespace) args.push("-n", opts.namespace);
  const child = kubectlSpawn(args, opts);
  const timeoutMs = opts.timeoutMs ?? 20000;
  return new Promise((resolve, reject) => {
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`kubectl port-forward ${target} gave no local port within ${timeoutMs / 1000} s${err ? `: ${err.trim()}` : ""}`));
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (d) => { err += d; });
    child.stdout.on("data", (d) => {
      const m = d.match(/Forwarding from 127\.0\.0\.1:(\d+)/);
      if (!m) return;
      clearTimeout(timer);
      const port = Number(m[1]);
      resolve({
        port,
        url: `http://127.0.0.1:${port}`,
        child,
        stop: () => new Promise((done) => {
          if (child.exitCode !== null) return done();
          child.once("exit", () => done());
          child.kill();
        }),
      });
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`kubectl port-forward ${target} exited (${code})${err ? `: ${err.trim()}` : ""}`));
    });
  });
}

/**
 * Deletes the objects of the given kinds that carry a label selector, in one namespace.
 * Refuses an empty selector and never deletes across all namespaces.
 */
export function cleanupLabelled(selector, opts = {}) {
  if (!selector || !/=/.test(selector)) throw new Error("cleanupLabelled(): pass a label selector such as kc.challenge=5");
  const kinds = opts.kinds ?? ["deployments", "statefulsets", "jobs", "pods", "services", "configmaps", "secrets"];
  const args = ["delete", kinds.join(","), "-l", selector, "--ignore-not-found", `--wait=${opts.wait ? "true" : "false"}`];
  if (opts.namespace) args.push("-n", opts.namespace);
  return kubectl(args, opts);
}

// ---------------------------------------------------------------------------
// helm, kind, docker

/** helm with --kube-context pinned like kubectl. Returns stdout; throws on failure. */
export function helm(args, opts = {}) {
  const r = helmRun(args, opts);
  if (r.code !== 0) throw new CommandError("helm", args, r);
  return r.stdout.trimEnd();
}

export function helmRun(args, opts = {}) {
  const local = ["version", "lint", "template", "package", "dependency", "repo", "show", "pull", "push", "registry", "env", "search", "create", "plugin"].includes(args[0]);
  let full = args;
  if (!local) {
    const withCtx = withContext(["helm-call"], opts); // checks the guard and gives the context
    full = ["--kube-context", withCtx[1], ...args];
  }
  return runSync("helm", full, opts);
}

/** kind, returns stdout; throws on failure. */
export function kind(args, opts = {}) {
  const r = runSync("kind", args, opts);
  if (r.code !== 0) throw new CommandError("kind", args, r);
  return r.stdout.trimEnd();
}

export function kindRun(args, opts = {}) {
  return runSync("kind", args, opts);
}

/** docker, returns stdout; throws on failure. */
export function docker(args, opts = {}) {
  const r = runSync("docker", args, opts);
  if (r.code !== 0) throw new CommandError("docker", args, r);
  return r.stdout.trimEnd();
}

export function dockerRun(args, opts = {}) {
  return runSync("docker", args, opts);
}

export async function dockerAsync(args, opts = {}) {
  const r = await runAsync("docker", args, opts);
  if (r.code !== 0) throw new CommandError("docker", args, r);
  return r.stdout.trimEnd();
}

export function dockerRunAsync(args, opts = {}) {
  return runAsync("docker", args, opts);
}

/** Checks that a container is a node of the guarded cluster. Throws otherwise. */
export function checkNodeContainer(container) {
  const clusters = guarded ? guarded.clusters : [];
  if (!clusters.some((c) => typeof container === "string" && container.startsWith(`${c}-`))) {
    const which = clusters.length ? clusters.join(" or ") : "the guarded cluster (call guard(N) first)";
    throw new GuardError(`dockerExec: refusing container ${container}: this script may only use the nodes of ${which}`);
  }
}

/**
 * docker exec <container> <args...> in a node of the guarded cluster.
 * Returns { code, stdout, stderr }; throws on a non-zero exit unless { allowFail: true }.
 */
export function dockerExec(container, args, opts = {}) {
  checkNodeContainer(container);
  const execArgs = ["exec"];
  if (opts.input !== undefined) execArgs.push("-i");
  execArgs.push(container, ...args);
  const r = runSync("docker", execArgs, opts);
  if (r.code !== 0 && !opts.allowFail) throw new CommandError("docker", execArgs, r);
  return { code: r.code, stdout: r.stdout, stderr: r.stderr };
}

export async function dockerExecAsync(container, args, opts = {}) {
  checkNodeContainer(container);
  const execArgs = ["exec", container, ...args];
  const r = await runAsync("docker", execArgs, opts);
  if (r.code !== 0 && !opts.allowFail) throw new CommandError("docker", execArgs, r);
  return { code: r.code, stdout: r.stdout, stderr: r.stderr };
}

// ---------------------------------------------------------------------------
// Waiting

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Calls fn (sync or async) every intervalMs until it returns a truthy value, and returns
 * that value. Throws Error(message) after timeoutMs. An exception from fn counts as "not yet".
 */
export async function waitFor(fn, timeoutMs, opts = {}) {
  const intervalMs = opts.intervalMs ?? 1000;
  const deadline = Date.now() + timeoutMs;
  let lastError;
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (err) {
      lastError = err;
    }
    if (Date.now() + intervalMs > deadline) break;
    await sleep(intervalMs);
  }
  const base = opts.message ?? `timed out after ${Math.round(timeoutMs / 1000)} s`;
  throw new Error(lastError && opts.showError !== false ? `${base} (last error: ${lastError.message})` : base);
}

/** Polls `kubectl get --raw /readyz` every second; returns the seconds waited. */
export async function waitForApi(timeoutS = 120, opts = {}) {
  const started = Date.now();
  await waitFor(async () => {
    const r = await kubectlRunAsync(["get", "--raw", "/readyz", "--request-timeout=2s"], opts);
    return r.code === 0 && r.stdout.trim() === "ok";
  }, timeoutS * 1000, { intervalMs: 1000, showError: false, message: `the API server did not answer /readyz within ${timeoutS} s` });
  return Math.round((Date.now() - started) / 100) / 10;
}

// ---------------------------------------------------------------------------
// Static Pod manifests (challenge 17, lab 24.3)

const MANIFESTS = "/etc/kubernetes/manifests";
const MANIFESTS_OFF = "/etc/kubernetes/manifests-off";

/**
 * Moves static Pod files out of the kubelet's folder in a node, then polls
 * `crictl ps -q --name <component>` every 2 s, up to timeoutS (90), until each moved
 * component has no running container. Returns the seconds it took.
 */
export async function moveManifestsOut(container, files, opts = {}) {
  if (!Array.isArray(files) || files.length === 0) throw new Error("moveManifestsOut(): pass the file names, for example [\"kube-scheduler.yaml\"]");
  for (const f of files) if (!/^[a-z0-9-]+\.yaml$/.test(f)) throw new Error(`moveManifestsOut(): ${f} is not a manifest file name`);
  const timeoutS = opts.timeoutS ?? 90;
  dockerExec(container, ["mkdir", "-p", MANIFESTS_OFF]);
  dockerExec(container, ["mv", ...files.map((f) => `${MANIFESTS}/${f}`), `${MANIFESTS_OFF}/`]);
  const components = files.map((f) => f.replace(/\.yaml$/, ""));
  const started = Date.now();
  let running = components;
  await waitFor(async () => {
    const still = [];
    for (const c of components) {
      const r = await dockerExecAsync(container, ["crictl", "ps", "-q", "--name", c], { allowFail: true });
      if (r.code !== 0 || r.stdout.trim() !== "") still.push(c);
    }
    running = still;
    return still.length === 0;
  }, timeoutS * 1000, { intervalMs: 2000, showError: false, message: `still running after ${timeoutS} s` }).catch((err) => {
    throw new Error(`moveManifestsOut: ${running.join(", ")} ${err.message}`);
  });
  return Math.round((Date.now() - started) / 100) / 10;
}

/** Moves every file in manifests-off back into the kubelet's folder. Returns the file names. */
export function moveManifestsBack(container) {
  const r = dockerExec(container, ["ls", "-1", MANIFESTS_OFF], { allowFail: true });
  if (r.code !== 0) return [];
  const files = r.stdout.split("\n").map((s) => s.trim()).filter((s) => s.endsWith(".yaml"));
  if (files.length) dockerExec(container, ["mv", ...files.map((f) => `${MANIFESTS_OFF}/${f}`), `${MANIFESTS}/`]);
  return files;
}

// ---------------------------------------------------------------------------
// Small pure helpers

/**
 * Compares two resourceVersion strings by the rule of chapter 13.8: the longer one is newer,
 * and equal lengths compare as strings. Returns -1, 0 or 1. (Clients should only test for
 * equality; this ordering is the etcd-backed behaviour the chapter measures, not an API promise.)
 */
export function compareResourceVersions(a, b) {
  const x = String(a);
  const y = String(b);
  if (x.length !== y.length) return x.length < y.length ? -1 : 1;
  if (x === y) return 0;
  return x < y ? -1 : 1;
}

/** "250m" -> 250, "0.5" -> 500, "2" -> 2000, undefined -> 0. */
export function parseCpuMillis(q) {
  if (q === undefined || q === null || q === "") return 0;
  if (typeof q === "number") return Math.round(q * 1000);
  const s = String(q).trim();
  const m = s.match(/^([0-9]*\.?[0-9]+)(m|u|n)?$/);
  if (!m) throw new Error(`parseCpuMillis(): cannot read CPU quantity ${JSON.stringify(q)}`);
  const v = Number(m[1]);
  if (m[2] === "m") return Math.round(v);
  if (m[2] === "u") return Math.ceil(v / 1000);
  if (m[2] === "n") return Math.ceil(v / 1e6);
  return Math.round(v * 1000);
}

const MEM_UNITS = { "": 1, k: 1e3, M: 1e6, G: 1e9, T: 1e12, Ki: 1024, Mi: 1024 ** 2, Gi: 1024 ** 3, Ti: 1024 ** 4 };

/** "64Mi" -> 67108864, "1G" -> 1e9. */
export function parseMemBytes(q) {
  if (q === undefined || q === null || q === "") return 0;
  const m = String(q).trim().match(/^([0-9]*\.?[0-9]+)(Ki|Mi|Gi|Ti|k|M|G|T)?$/);
  if (!m) throw new Error(`parseMemBytes(): cannot read memory quantity ${JSON.stringify(q)}`);
  return Math.round(Number(m[1]) * MEM_UNITS[m[2] ?? ""]);
}

/**
 * The effective CPU request of a Pod in millicores, by the rule of the sidecar page:
 * max(sum of app containers + all sidecars, the largest init step), where an init step is
 * a regular init container's request plus the sidecars started before it, or the running
 * sum of sidecars when a sidecar starts. Pod overhead is added.
 */
export function podCpuRequestMillis(pod) {
  const spec = pod.spec ?? {};
  const req = (c) => parseCpuMillis(c.resources?.requests?.cpu ?? c.resources?.limits?.cpu);
  let sidecars = 0;
  let initPeak = 0;
  for (const c of spec.initContainers ?? []) {
    if (c.restartPolicy === "Always") {
      sidecars += req(c);
      initPeak = Math.max(initPeak, sidecars);
    } else {
      initPeak = Math.max(initPeak, req(c) + sidecars);
    }
  }
  const app = (spec.containers ?? []).reduce((s, c) => s + req(c), 0) + sidecars;
  return Math.max(app, initPeak) + parseCpuMillis(spec.overhead?.cpu);
}

/** Sums the CPU requests (millicores) of the non-terminal Pods on a node. */
export function requestedCpuMillis(node, opts = {}) {
  const list = kubectlJson(["get", "pods", "-A", "--field-selector", `spec.nodeName=${node}`], opts);
  return list.items
    .filter((p) => !["Succeeded", "Failed"].includes(p.status?.phase))
    .reduce((s, p) => s + podCpuRequestMillis(p), 0);
}

/** The used part of a `docker stats` MemUsage value in MiB: "123.4MiB / 7.6GiB" -> 123.4. */
export function memUsageMiB(s) {
  const m = String(s).trim().match(/^([0-9.]+)\s*([KMGT]i?B|B|kB)/i);
  if (!m) throw new Error(`memUsageMiB(): cannot read ${JSON.stringify(s)}`);
  const v = Number(m[1]);
  const unit = m[2].toLowerCase();
  const f = { b: 1 / 1024 ** 2, kib: 1 / 1024, kb: 1000 / 1024 ** 2, mib: 1, mb: 1e6 / 1024 ** 2, gib: 1024, gb: 1e9 / 1024 ** 2, tib: 1024 ** 2, tb: 1e12 / 1024 ** 2 }[unit];
  return Math.round(v * f * 10) / 10;
}

/** The median of a list of numbers (the mean of the two middle values for an even count). */
export function median(values) {
  const v = values.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// ---------------------------------------------------------------------------
// HTTP and the load balancer address

/**
 * One GET on a new connection (agent: false, Connection: close).
 * Resolves to { status, headers, body, json } (json is null when the body is not JSON);
 * rejects with an Error whose .code is ECONNREFUSED, ECONNRESET, ETIMEDOUT and so on.
 */
export function httpGet(url, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 3000;
  const u = new URL(url);
  const lib = u.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request(u, { method: opts.method ?? "GET", agent: false, headers: { connection: "close", ...(opts.headers ?? {}) } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { body += d; });
      res.on("end", () => {
        clearTimeout(timer);
        let json = null;
        try { json = JSON.parse(body); } catch { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, body, json });
      });
      res.on("error", (err) => { clearTimeout(timer); reject(err); });
    });
    const timer = setTimeout(() => {
      const err = new Error(`GET ${url}: no answer within ${timeoutMs} ms`);
      err.code = "ETIMEDOUT";
      req.destroy(err);
    }, timeoutMs);
    req.on("error", (err) => { clearTimeout(timer); reject(err); });
    req.end(opts.body);
  });
}

/** Resolves true when a TCP connection to host:port opens within timeoutMs. */
export function canConnect(host, port, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const s = net.connect({ host: host.replace(/^\[|\]$/g, ""), port });
    const done = (ok) => { clearTimeout(t); s.destroy(); resolve(ok); };
    const t = setTimeout(() => done(false), timeoutMs);
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
  });
}

async function getJson(args, opts) {
  const r = await kubectlRunAsync([...args, "-o", "json"], opts);
  if (r.code !== 0) return null;
  try { return JSON.parse(r.stdout); } catch { return null; }
}

/** Finds the Service (type LoadBalancer) or Gateway called `name`. */
async function findAddressTarget(name, opts) {
  const found = [];
  const wantService = opts.kind !== "gateway";
  const wantGateway = opts.kind !== "service";
  if (wantService) {
    const list = opts.namespace
      ? { items: [await getJson(["get", "service", name, "-n", opts.namespace], opts)].filter(Boolean) }
      : await getJson(["get", "services", "-A", "--field-selector", `metadata.name=${name}`], opts);
    for (const s of list?.items ?? []) {
      if (s.spec?.type !== "LoadBalancer") throw new Error(`serviceAddress(): Service ${s.metadata.namespace}/${name} is type ${s.spec?.type}, not LoadBalancer`);
      const ing = s.status?.loadBalancer?.ingress?.[0];
      found.push({ kind: "service", namespace: s.metadata.namespace, ip: ing?.ip ?? ing?.hostname ?? null, port: opts.port ?? s.spec.ports?.[0]?.port });
    }
  }
  if (wantGateway && found.length === 0) {
    const list = opts.namespace
      ? { items: [await getJson(["get", "gateways.gateway.networking.k8s.io", name, "-n", opts.namespace], opts)].filter(Boolean) }
      : await getJson(["get", "gateways.gateway.networking.k8s.io", "-A"], opts);
    for (const g of (list?.items ?? []).filter((x) => x.metadata?.name === name)) {
      found.push({ kind: "gateway", namespace: g.metadata.namespace, ip: g.status?.addresses?.[0]?.value ?? null, port: opts.port ?? g.spec?.listeners?.[0]?.port ?? 80 });
    }
  }
  if (found.length > 1) throw new Error(`serviceAddress(): ${name} exists in namespaces ${found.map((f) => f.namespace).join(", ")}; pass { namespace }`);
  return found[0] ?? null;
}

/**
 * On Docker Desktop the load balancer IP is not reachable from the laptop, and
 * cloud-provider-kind publishes a localhost port on its kindccm container instead.
 * Finds that container by its IP on the kind network (or by a label naming the
 * namespace/name) and returns the host port for the target port.
 */
export async function localhostPort(target) {
  const ids = await dockerRunAsync(["ps", "-q", "--filter", "name=kindccm"]);
  if (ids.code !== 0 || !ids.stdout.trim()) return null;
  const inspect = await dockerRunAsync(["inspect", ...ids.stdout.trim().split(/\s+/)]);
  if (inspect.code !== 0) return null;
  let containers;
  try { containers = JSON.parse(inspect.stdout); } catch { return null; }
  return pickMappedPort(containers, target);
}

/** Pure part of localhostPort, exported for tests. */
export function pickMappedPort(containers, target) {
  const key = `${target.port}/tcp`;
  const byIp = containers.filter((c) => Object.values(c.NetworkSettings?.Networks ?? {}).some((n) => n.IPAddress === target.ip || n.GlobalIPv6Address === target.ip));
  const byLabel = containers.filter((c) => Object.values(c.Config?.Labels ?? {}).some((v) => typeof v === "string" && target.namespace && v.includes(`${target.namespace}/`) && v.endsWith(`/${target.name ?? ""}`)));
  for (const c of [...byIp, ...byLabel]) {
    const binding = (c.NetworkSettings?.Ports?.[key] ?? []).find((b) => b.HostPort);
    if (binding) {
      const host = !binding.HostIp || binding.HostIp === "0.0.0.0" || binding.HostIp === "::" ? "127.0.0.1" : binding.HostIp;
      return { host, port: Number(binding.HostPort), container: (c.Name ?? "").replace(/^\//, "") };
    }
  }
  return null;
}

/**
 * The address the laptop can reach a LoadBalancer Service or a Gateway on:
 * { host, port, via: "address" | "localhost", url, namespace, kind }.
 * First the load balancer IP and port, when it answers; else the localhost port
 * cloud-provider-kind maps on Docker Desktop. Waits up to timeoutMs (120 s).
 * Options: namespace (default: search all namespaces), context, kind ("service" or
 * "gateway"), port (default: the first Service port or listener port), timeoutMs.
 */
export async function serviceAddress(name, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 120000;
  const intervalMs = opts.intervalMs ?? 2000;
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const target = await findAddressTarget(name, opts);
    if (target?.ip) {
      target.name = name;
      if (await canConnect(target.ip, target.port, 3000)) {
        const host = target.ip.includes(":") ? `[${target.ip}]` : target.ip;
        return { host: target.ip, port: target.port, via: "address", url: `http://${host}:${target.port}`, namespace: target.namespace, kind: target.kind };
      }
      const mapped = await localhostPort(target);
      if (mapped && (await canConnect(mapped.host, mapped.port, 3000))) {
        return { host: mapped.host, port: mapped.port, via: "localhost", url: `http://${mapped.host}:${mapped.port}`, namespace: target.namespace, kind: target.kind };
      }
    }
    if (Date.now() + intervalMs > deadline) break;
    await sleep(intervalMs);
  }
  throw new Error(`no load balancer address after ${Math.round(timeoutMs / 1000)} s: is cloud-provider-kind running with sudo or an administrator terminal?`);
}
