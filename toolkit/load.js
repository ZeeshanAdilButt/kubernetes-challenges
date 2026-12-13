// toolkit/load.js: a small HTTP load generator that counts failures. Node 24, no dependencies,
// no imports from the rest of the toolkit, so it also runs alone inside a Pod (mounted from a
// ConfigMap, image node:24-alpine).
//
// Command line (a fixed rate, one new connection per request):
//   node toolkit/load.js <url> --rate <per second> --seconds <n> [--timeout-ms 3000] [--quiet]
// It prints the sent, ok and failed counts and the failures by kind, then one line
// `result {...}` with the same numbers as JSON, for scripts that read a Pod's log.
//
// From a script (the closed-loop workers challenge 5 specifies):
//   import { startLoad, summaryLine, versionsLine } from "../../../toolkit/load.js";
//   const load = startLoad("http://127.0.0.1:8080/", { workers: 8, everyMs: 100, slowMs: 200, timeoutMs: 3000 });
//   ...
//   const counts = await load.stop();
//   console.log(summaryLine(counts, "trial 1:"));   // trial 1: requests 812   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)
//   console.log(versionsLine(counts));              // versions: 1.0.0 300, 1.0.1 106
//
// A request fails when the connection is refused (ECONNREFUSED), reset (ECONNRESET,
// socket hang up, EPIPE), it takes longer than timeoutMs, or the answer is 500 or more.
// Any other network error (no route, DNS) counts as "other". Every failure keeps the
// second, since the start, at which it happened.

import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import { fileURLToPath } from "node:url";

/** Empty counts. */
export function newCounts() {
  return {
    total: 0,
    ok: 0,
    failed: 0,
    refused: 0,
    reset: 0,
    timeout: 0,
    http5xx: 0,
    other: 0,
    statuses: {},
    versions: {},
    failures: [],
    firstFailureS: null,
    lastFailureS: null,
    seconds: 0,
  };
}

/** The failure kind of a result: null (ok), "refused", "reset", "timeout", "http5xx" or "other". */
export function classify(result) {
  if (result.error) {
    const code = result.error.code ?? "";
    const msg = String(result.error.message ?? "");
    if (code === "ECONNREFUSED") return "refused";
    if (code === "ECONNRESET" || code === "EPIPE" || /socket hang up/i.test(msg)) return "reset";
    if (code === "ETIMEDOUT" || code === "ESOCKETTIMEDOUT" || code === "KC_TIMEOUT") return "timeout";
    return "other";
  }
  if (result.status >= 500) return "http5xx";
  return null;
}

/** Adds one result to the counts. `atS` is the second since the start. */
export function record(counts, result, atS) {
  counts.total += 1;
  if (result.status !== undefined) counts.statuses[result.status] = (counts.statuses[result.status] ?? 0) + 1;
  if (result.version) counts.versions[result.version] = (counts.versions[result.version] ?? 0) + 1;
  const kind = classify(result);
  if (!kind) {
    counts.ok += 1;
    return counts;
  }
  counts.failed += 1;
  counts[kind] += 1;
  const s = Math.round(atS * 10) / 10;
  counts.failures.push({ s, kind, ...(result.status !== undefined ? { status: result.status } : {}), ...(result.error?.code ? { code: result.error.code } : {}) });
  if (counts.firstFailureS === null) counts.firstFailureS = s;
  counts.lastFailureS = s;
  return counts;
}

/**
 * One GET on a new connection. Resolves (never rejects) to { status, version, ms } or
 * { error, ms }. The version comes from the x-web-version header, else from the
 * "version" field of a JSON answer.
 */
export function requestOnce(url, timeoutMs = 3000) {
  const started = Date.now();
  const u = typeof url === "string" ? new URL(url) : url;
  const lib = u.protocol === "https:" ? https : http;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (r) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...r, ms: Date.now() - started });
    };
    const req = lib.request(u, { method: "GET", agent: false, headers: { connection: "close", "user-agent": "kc-load" } }, (res) => {
      const chunks = [];
      res.on("data", (d) => chunks.push(d));
      res.on("aborted", () => finish({ error: Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }) }));
      res.on("error", (error) => finish({ error }));
      res.on("end", () => {
        let version = res.headers["x-web-version"];
        if (!version && String(res.headers["content-type"] ?? "").includes("json")) {
          try { version = JSON.parse(Buffer.concat(chunks).toString("utf8")).version; } catch { version = undefined; }
        }
        finish({ status: res.statusCode, version: version ? String(version) : undefined });
      });
    });
    const timer = setTimeout(() => {
      finish({ error: Object.assign(new Error(`no answer within ${timeoutMs} ms`), { code: "KC_TIMEOUT" }) });
      req.destroy();
    }, timeoutMs);
    req.on("error", (error) => finish({ error }));
    req.end();
  });
}

function copyCounts(c) {
  return { ...c, statuses: { ...c.statuses }, versions: { ...c.versions }, failures: c.failures.map((f) => ({ ...f })) };
}

/** The request targets for startLoad: the url, alternating with /slow?ms=<slowMs> on the same host when slowMs > 0. */
export function loadTargets(url, opts = {}) {
  const base = new URL(url);
  if (Array.isArray(opts.paths) && opts.paths.length) return opts.paths.map((p) => new URL(p, base));
  const slowMs = opts.slowMs ?? 200;
  if (!slowMs) return [base];
  return [base, new URL(`/slow?ms=${slowMs}`, base)];
}

/**
 * Closed-loop load: `workers` loops, each starting one request every `everyMs` and waiting
 * for the answer before the next, so a slow answer lowers the real rate.
 * Options: workers (8), everyMs (100), slowMs (200; 0 means the url only), timeoutMs (3000),
 * paths (an explicit list of paths to cycle through instead).
 * Returns { startedAt, snapshot(), stop() }; stop() resolves to the counts.
 */
export function startLoad(url, opts = {}) {
  const workers = opts.workers ?? 8;
  const everyMs = opts.everyMs ?? 100;
  const timeoutMs = opts.timeoutMs ?? 3000;
  const targets = loadTargets(url, opts);
  const counts = newCounts();
  const startedAt = Date.now();
  let stopping = false;
  const sleepers = new Set();

  const pause = (ms) => new Promise((resolve) => {
    const s = { resolve, timer: setTimeout(() => { sleepers.delete(s); resolve(); }, ms) };
    sleepers.add(s);
  });

  async function worker(w) {
    let i = w;
    while (!stopping) {
      const began = Date.now();
      const target = targets[i % targets.length];
      i += 1;
      const r = await requestOnce(target, timeoutMs);
      record(counts, r, (Date.now() - startedAt) / 1000);
      const wait = everyMs - (Date.now() - began);
      if (wait > 0 && !stopping) await pause(wait);
    }
  }

  const loops = Array.from({ length: workers }, (_, w) => worker(w));
  return {
    startedAt,
    targetPerSecond: Math.round((workers * 1000) / everyMs),
    snapshot() {
      return { ...copyCounts(counts), seconds: Math.round((Date.now() - startedAt) / 100) / 10 };
    },
    async stop() {
      stopping = true;
      for (const s of sleepers) { clearTimeout(s.timer); s.resolve(); }
      sleepers.clear();
      await Promise.all(loops);
      counts.seconds = Math.round((Date.now() - startedAt) / 100) / 10;
      return copyCounts(counts);
    },
  };
}

/**
 * Open-loop load at a fixed rate (the command line): one request every 1000/rate ms
 * for `seconds`, whatever the answers do. Resolves to the counts (with `sent`).
 */
export async function runRate(url, opts = {}) {
  const rate = opts.rate ?? 10;
  const seconds = opts.seconds ?? 10;
  const timeoutMs = opts.timeoutMs ?? 3000;
  const onProgress = opts.onProgress;
  const target = new URL(url);
  const counts = newCounts();
  const startedAt = Date.now();
  const total = Math.round(rate * seconds);
  const inflight = new Set();
  let nextReport = 10;
  for (let i = 0; i < total; i += 1) {
    const due = startedAt + (i * 1000) / rate;
    const wait = due - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const p = requestOnce(target, timeoutMs).then((r) => {
      record(counts, r, (Date.now() - startedAt) / 1000);
      inflight.delete(p);
    });
    inflight.add(p);
    const elapsed = (Date.now() - startedAt) / 1000;
    if (onProgress && elapsed >= nextReport) {
      onProgress({ ...copyCounts(counts), seconds: Math.round(elapsed) });
      nextReport += 10;
    }
  }
  await Promise.all([...inflight]);
  counts.seconds = Math.round((Date.now() - startedAt) / 100) / 10;
  const out = copyCounts(counts);
  out.sent = out.total;
  return out;
}

/** `[label ]requests <total>   failed <failed>   (refused <a>, reset <b>, timeout <c>, 5xx <d>)` */
export function summaryLine(counts, label = "") {
  const other = counts.other ? `, other ${counts.other}` : "";
  return `${label ? `${label} ` : ""}requests ${counts.total}   failed ${counts.failed}   (refused ${counts.refused}, reset ${counts.reset}, timeout ${counts.timeout}, 5xx ${counts.http5xx}${other})`;
}

/** `versions: 1.0.0 300, 1.0.1 106` in the order each version was first seen. */
export function versionsLine(counts) {
  const v = Object.entries(counts.versions ?? {});
  return `versions: ${v.length ? v.map(([k, n]) => `${k} ${n}`).join(", ") : "none"}`;
}

/** The lines the command line prints at the end. */
export function reportLines(counts) {
  return [
    `sent ${counts.total}   ok ${counts.ok}   failed ${counts.failed}`,
    `failures by kind: refused ${counts.refused}, reset ${counts.reset}, timeout ${counts.timeout}, 5xx ${counts.http5xx}, other ${counts.other}`,
    ...(counts.failed ? [`first failure at ${counts.firstFailureS} s, last at ${counts.lastFailureS} s`] : []),
    `result ${JSON.stringify({ sent: counts.total, ok: counts.ok, failed: counts.failed, refused: counts.refused, reset: counts.reset, timeout: counts.timeout, http5xx: counts.http5xx, other: counts.other, statuses: counts.statuses, versions: counts.versions, firstFailureS: counts.firstFailureS, lastFailureS: counts.lastFailureS, seconds: counts.seconds })}`,
  ];
}

export const USAGE = "usage: node toolkit/load.js <url> --rate <per second> --seconds <n> [--timeout-ms 3000] [--quiet]";

/** Parses the command line. Throws Error(message) on a bad argument. */
export function parseLoadArgs(argv) {
  const out = { url: null, rate: null, seconds: null, timeoutMs: 3000, quiet: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const value = () => {
      const v = a.includes("=") ? a.slice(a.indexOf("=") + 1) : argv[++i];
      if (v === undefined) throw new Error(`${a.split("=")[0]} needs a value`);
      return v;
    };
    const flag = a.split("=")[0];
    if (flag === "--rate") out.rate = Number(value());
    else if (flag === "--seconds") out.seconds = Number(value());
    else if (flag === "--timeout-ms") out.timeoutMs = Number(value());
    else if (flag === "--quiet") out.quiet = true;
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else if (out.url === null) out.url = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  if (!out.url) throw new Error("the url is missing");
  let u;
  try { u = new URL(out.url); } catch { throw new Error(`${out.url} is not a URL (write it with http://)`); }
  if (!["http:", "https:"].includes(u.protocol)) throw new Error(`${out.url} is not an http or https URL`);
  if (!(out.rate > 0 && out.rate <= 1000)) throw new Error("--rate must be a number from 1 to 1000 (requests a second)");
  if (!(out.seconds > 0 && out.seconds <= 3600)) throw new Error("--seconds must be a number from 1 to 3600");
  if (!(out.timeoutMs > 0)) throw new Error("--timeout-ms must be a positive number");
  return out;
}

async function main(argv) {
  let args;
  try {
    args = parseLoadArgs(argv);
  } catch (err) {
    console.error(`load.js: ${err.message}\n${USAGE}`);
    return 2;
  }
  console.log(`load: GET ${args.url} at ${args.rate} requests a second for ${args.seconds} s, new connection per request, timeout ${args.timeoutMs} ms`);
  const counts = await runRate(args.url, {
    ...args,
    onProgress: args.quiet ? undefined : (c) => console.log(`${String(c.seconds).padStart(4)} s: sent ${c.total}   failed ${c.failed}`),
  });
  for (const line of reportLines(counts)) console.log(line);
  return 0;
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
