// daftar-api: the small service from Docker in Practice, extended for Kubernetes in Practice.
// Node 24 ESM, no dependencies. Listens on port 8080.
//
// Routes
//   GET  /health        200 {"status":"ok"} (after GET /break: 500, like every route)
//   GET  /ready         200, or 503 before WARMUP_MS has passed and while draining
//   GET  /              {"app":"daftar-api","version":...,"hostname":...,"requests":<served>}
//   POST /drain         /ready answers 503 from now on; the server keeps serving
//   GET  /alloc?mb=N    holds N more MB (at most 2048 per call, 4096 in all) until the process ends
//   GET  /burn?ms=N     spins the CPU for N ms (at most 10000)
//   GET  /slow?ms=N     answers after N ms (at most 60000)
//   GET  /break         every later request answers 500
//   GET  /pid           {"pid":...,"ppid":...}
//   GET  /config        {"logLevel","configFile","config","dbPasswordSet"}: the file is read again
//                       on every call; never the value of DB_PASSWORD
//   GET  /items         200 with a JSON array of {sku, name, price} from the table products
//                       (challenge 7's schema), 200 [] when Postgres answers and the table does
//                       not exist yet, 503 when the database cannot be reached, refuses the
//                       login, or DB_URL is not set. It never creates the table: the
//                       migration Jobs own the schema
//   anything else       404 {"error":"not found"}
//
// Settings (environment)
//   PORT             8080
//   VERSION          the version GET / reports (default 1.0.0)
//   WARMUP_MS        0: /ready answers 503 for this long after the server listens
//   BOOT_DELAY_MS    0: wait this long before listening at all
//   DRAIN_MS         500: on SIGTERM, the longest it waits for in-flight requests
//   LOG_LEVEL        info: debug, info, warn or error. Request lines are debug for /health and
//                    /ready, warn for 4xx, error for 5xx, info for the rest
//   CONFIG_FILE      /etc/daftar/config.json: JSON read at start, on SIGHUP and on GET /config
//   DB_URL           postgres://user:password@host:5432/db (no TLS)
//   DB_PASSWORD      used when DB_URL holds no password; never logged or returned
//
// Logs: one JSON line per request on stdout: {"method","path","status","ms","level","time"}.
// The path keeps its query string.
//
// Signals: SIGTERM and SIGINT stop accepting connections, let in-flight requests finish and
// exit 0 (or exit 1 if they are still running after DRAIN_MS). SIGHUP reads CONFIG_FILE again.

import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { parseDbUrl, query } from "./pg.mjs";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

// The table of challenge 7 and chapter 8.5: products (sku text PRIMARY KEY, name text NOT NULL,
// price integer NOT NULL). The migration Jobs create it; the api only reads it.
const SELECT_ITEMS = "SELECT sku, name, price FROM products ORDER BY sku";

function num(v, def) {
  const n = Number(v);
  return v === undefined || v === "" || Number.isNaN(n) || n < 0 ? def : n;
}

function readConfigFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Builds the service. `env` is read at request time for LOG_LEVEL and DB_PASSWORD.
 * Options: write(line) for the log (default stdout), exit(code) for the end of a drain.
 */
export function createApp(env = process.env, opts = {}) {
  const write = opts.write ?? ((line) => process.stdout.write(`${line}\n`));
  const exit = opts.exit ?? ((code) => process.exit(code));
  const settings = {
    port: num(env.PORT, 8080),
    version: env.VERSION || "1.0.0",
    warmupMs: num(env.WARMUP_MS, 0),
    bootDelayMs: num(env.BOOT_DELAY_MS, 0),
    drainMs: num(env.DRAIN_MS, 500),
    configFile: env.CONFIG_FILE || "/etc/daftar/config.json",
  };
  const state = { served: 0, listeningAt: null, draining: false, broken: false, held: [], inflight: 0, config: null, shuttingDown: false };

  const levelNow = () => (LEVELS[String(env.LOG_LEVEL ?? "").toLowerCase()] ? String(env.LOG_LEVEL).toLowerCase() : "info");
  const log = (level, fields) => {
    if (LEVELS[level] < LEVELS[levelNow()]) return;
    write(JSON.stringify({ ...fields, level, time: new Date().toISOString() }));
  };

  const loadConfig = (why) => {
    state.config = readConfigFile(settings.configFile);
    log("info", { msg: `config ${why}`, configFile: settings.configFile, loaded: state.config !== null });
  };

  const send = (req, res, status, body, started, type = "application/json") => {
    const text = type === "application/json" ? `${JSON.stringify(body)}\n` : String(body);
    const headers = { "content-type": type, "content-length": Buffer.byteLength(text), "x-app-version": settings.version };
    if (state.draining || state.shuttingDown) headers.connection = "close";
    res.writeHead(status, headers);
    res.end(text);
    const path = req.url;
    const pathname = path.split("?")[0];
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : pathname === "/health" || pathname === "/ready" ? "debug" : "info";
    log(level, { method: req.method, path, status, ms: Date.now() - started });
  };

  async function items() {
    if (!env.DB_URL) return [503, { error: "DB_URL is not set" }];
    let conn;
    try {
      conn = parseDbUrl(env.DB_URL, env.DB_PASSWORD);
    } catch (err) {
      return [503, { error: err.message }];
    }
    try {
      const r = await query(conn, SELECT_ITEMS, { timeoutMs: 3000 });
      return [200, r.rows];
    } catch (err) {
      // 42P01: Postgres answered and the table does not exist yet (no migration has run).
      if (err.code === "42P01") return [200, []];
      if (err.name === "PgError") return [503, { error: err.message, code: err.code }];
      return [503, { error: `database unreachable: ${err.code || err.message}` }];
    }
  }

  async function handle(req, res) {
    const started = Date.now();
    state.served += 1;
    const url = new URL(req.url, "http://daftar-api");
    const p = url.pathname;
    const get = req.method === "GET" || req.method === "HEAD";

    if (state.broken) return send(req, res, 500, { error: "broken by GET /break" }, started);

    if (get && p === "/health") return send(req, res, 200, { status: "ok" }, started);
    if (get && p === "/ready") {
      if (state.draining) return send(req, res, 503, { ready: false, reason: "draining" }, started);
      if (state.listeningAt === null || Date.now() - state.listeningAt < settings.warmupMs) return send(req, res, 503, { ready: false, reason: "warming up" }, started);
      return send(req, res, 200, { ready: true }, started);
    }
    if (get && p === "/") return send(req, res, 200, { app: "daftar-api", version: settings.version, hostname: os.hostname(), requests: state.served }, started);
    if (p === "/drain") {
      if (req.method !== "POST") return send(req, res, 405, { error: "use POST /drain" }, started);
      state.draining = true;
      return send(req, res, 200, { draining: true }, started);
    }
    if (get && p === "/alloc") {
      const totalMb = state.held.length;
      const mb = Math.floor(Math.max(0, Math.min(num(url.searchParams.get("mb"), 10), 2048, 4096 - totalMb)));
      for (let i = 0; i < mb; i += 1) state.held.push(Buffer.alloc(1024 * 1024, 1));
      return send(req, res, 200, { added_mb: mb, held_mb: state.held.length }, started);
    }
    if (get && p === "/burn") {
      const ms = Math.min(num(url.searchParams.get("ms"), 100), 10000);
      const until = Date.now() + ms;
      let x = 0;
      while (Date.now() < until) x += Math.sqrt(x + 1);
      return send(req, res, 200, { burned_ms: ms }, started);
    }
    if (get && p === "/slow") {
      const ms = Math.min(num(url.searchParams.get("ms"), 1000), 60000);
      await new Promise((r) => setTimeout(r, ms));
      return send(req, res, 200, { slept_ms: ms }, started);
    }
    if (get && p === "/break") {
      const r = send(req, res, 200, { broken: true, next: "every later request answers 500" }, started);
      state.broken = true;
      return r;
    }
    if (get && p === "/pid") return send(req, res, 200, { pid: process.pid, ppid: process.ppid }, started);
    if (get && p === "/config") {
      return send(req, res, 200, {
        logLevel: levelNow(),
        configFile: settings.configFile,
        config: readConfigFile(settings.configFile),
        dbPasswordSet: typeof env.DB_PASSWORD === "string" && env.DB_PASSWORD.length > 0,
      }, started);
    }
    if (get && p === "/items") {
      const [status, body] = await items();
      return send(req, res, status, body, started);
    }
    return send(req, res, 404, { error: "not found" }, started);
  }

  const server = http.createServer((req, res) => {
    state.inflight += 1;
    res.on("close", () => {
      state.inflight -= 1;
      if (state.shuttingDown) maybeExit();
    });
    handle(req, res).catch((err) => {
      log("error", { msg: "request failed", error: err.message });
      if (!res.headersSent) send(req, res, 500, { error: "internal error" }, Date.now());
    });
  });

  let closed = false;
  let drainTimer = null;
  let exited = false;
  const finishExit = (code, why) => {
    if (exited) return;
    exited = true;
    clearTimeout(drainTimer);
    log(code === 0 ? "info" : "warn", { msg: why, inflight: state.inflight });
    exit(code);
  };
  function maybeExit() {
    if (closed && state.inflight === 0) finishExit(0, "drained, exiting");
  }

  /** SIGTERM: stop accepting, finish in-flight requests, exit 0 (1 after DRAIN_MS). */
  function shutdown(signal = "SIGTERM") {
    if (state.shuttingDown) return;
    state.shuttingDown = true;
    state.draining = true;
    log("info", { msg: `${signal} received, draining`, inflight: state.inflight, drainMs: settings.drainMs });
    drainTimer = setTimeout(() => finishExit(1, `requests still running after DRAIN_MS ${settings.drainMs}`), settings.drainMs);
    if (!server.listening) {
      closed = true;
      return maybeExit();
    }
    server.close(() => {
      closed = true;
      maybeExit();
    });
    server.closeIdleConnections();
  }

  function start() {
    loadConfig("read at start");
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (state.shuttingDown) return resolve(null);
        server.once("error", reject);
        server.listen(settings.port, () => {
          state.listeningAt = Date.now();
          const port = server.address().port;
          log("info", { msg: "listening", port, version: settings.version, warmupMs: settings.warmupMs, drainMs: settings.drainMs, pid: process.pid });
          resolve(port);
        });
      }, settings.bootDelayMs);
    });
  }

  return { server, settings, state, start, shutdown, reloadConfig: () => loadConfig("read again on SIGHUP") };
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
  const app = createApp(process.env);
  process.on("SIGTERM", () => app.shutdown("SIGTERM"));
  process.on("SIGINT", () => app.shutdown("SIGINT"));
  process.on("SIGHUP", () => app.reloadConfig());
  app.start().catch((err) => {
    process.stderr.write(`daftar-api: ${err.code === "EADDRINUSE" ? `port ${app.settings.port} is already in use` : err.message}\n`);
    process.exit(1);
  });
}
