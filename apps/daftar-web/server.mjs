// daftar-web: the capstone's small web front for daftar-api. Node 24 ESM, no dependencies.
// Listens on port 8080.
//
// Routes (every answer carries the header x-web-version: <VERSION>)
//   GET /         calls GET ${API_URL}/items on a new connection with a 2 s timeout;
//                 200 with a small HTML page listing the item names when the api answers
//                 200 with an array, 502 with a short HTML message otherwise
//   GET /health   200 always
//   GET /ready    200 after WARMUP_MS, 503 before and while draining (it does not call the api)
//   anything else 404
//
// Settings (environment): PORT (8080), API_URL (http://daftar-api), VERSION (1.0.0),
// WARMUP_MS (0), DRAIN_MS (500), LOG_LEVEL (info; /health and /ready lines are debug).
// Logs: one JSON line per request on stdout. SIGTERM and SIGINT: stop accepting, let
// in-flight requests finish, exit 0 (1 if they still run after DRAIN_MS).

import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import { fileURLToPath } from "node:url";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function num(v, def) {
  const n = Number(v);
  return v === undefined || v === "" || Number.isNaN(n) || n < 0 ? def : n;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** GET url on a new connection; resolves to { status, body } or { error }. */
function fetchItems(url, timeoutMs) {
  const u = new URL(url);
  const lib = u.protocol === "https:" ? https : http;
  return new Promise((resolve) => {
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; clearTimeout(timer); resolve(r); } };
    const req = lib.request(u, { method: "GET", agent: false, headers: { connection: "close", accept: "application/json" } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { body += d; });
      res.on("end", () => done({ status: res.statusCode, body }));
      res.on("error", (error) => done({ error }));
    });
    const timer = setTimeout(() => {
      done({ error: Object.assign(new Error(`no answer within ${timeoutMs} ms`), { code: "ETIMEDOUT" }) });
      req.destroy();
    }, timeoutMs);
    req.on("error", (error) => done({ error }));
    req.end();
  });
}

function page(title, inner) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;margin:2rem auto;max-width:36rem;padding:0 1rem;line-height:1.5}small{color:#666}</style></head>
<body>
${inner}
</body>
</html>
`;
}

export function createApp(env = process.env, opts = {}) {
  const write = opts.write ?? ((line) => process.stdout.write(`${line}\n`));
  const exit = opts.exit ?? ((code) => process.exit(code));
  const settings = {
    port: num(env.PORT, 8080),
    apiUrl: (env.API_URL || "http://daftar-api").replace(/\/+$/, ""),
    version: env.VERSION || "1.0.0",
    warmupMs: num(env.WARMUP_MS, 0),
    drainMs: num(env.DRAIN_MS, 500),
    apiTimeoutMs: 2000,
  };
  const state = { listeningAt: null, draining: false, inflight: 0, served: 0 };

  const levelNow = () => (LEVELS[String(env.LOG_LEVEL ?? "").toLowerCase()] ? String(env.LOG_LEVEL).toLowerCase() : "info");
  const log = (level, fields) => {
    if (LEVELS[level] < LEVELS[levelNow()]) return;
    write(JSON.stringify({ ...fields, level, time: new Date().toISOString() }));
  };

  const send = (req, res, status, body, started, type = "text/html; charset=utf-8") => {
    const headers = { "content-type": type, "content-length": Buffer.byteLength(body), "x-web-version": settings.version };
    if (state.draining) headers.connection = "close";
    res.writeHead(status, headers);
    res.end(body);
    const pathname = req.url.split("?")[0];
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : pathname === "/health" || pathname === "/ready" ? "debug" : "info";
    log(level, { method: req.method, path: req.url, status, ms: Date.now() - started });
  };

  async function handle(req, res) {
    const started = Date.now();
    state.served += 1;
    const p = new URL(req.url, "http://daftar-web").pathname;
    const get = req.method === "GET" || req.method === "HEAD";
    if (get && p === "/health") return send(req, res, 200, "ok\n", started, "text/plain; charset=utf-8");
    if (get && p === "/ready") {
      if (state.draining) return send(req, res, 503, "draining\n", started, "text/plain; charset=utf-8");
      if (state.listeningAt === null || Date.now() - state.listeningAt < settings.warmupMs) return send(req, res, 503, "warming up\n", started, "text/plain; charset=utf-8");
      return send(req, res, 200, "ready\n", started, "text/plain; charset=utf-8");
    }
    if (get && p === "/") {
      const r = await fetchItems(`${settings.apiUrl}/items`, settings.apiTimeoutMs);
      let items = null;
      if (!r.error && r.status === 200) {
        try {
          const parsed = JSON.parse(r.body);
          if (Array.isArray(parsed)) items = parsed;
        } catch {
          items = null;
        }
      }
      if (items) {
        const list = items.length ? `<ul>\n${items.map((it) => `  <li>${escapeHtml(it && typeof it === "object" ? it.name ?? JSON.stringify(it) : it)}</li>`).join("\n")}\n</ul>` : "<p>No items yet.</p>";
        return send(req, res, 200, page("Kapra", `<h1>Kapra</h1>\n${list}\n<p><small>daftar-web ${escapeHtml(settings.version)}, ${items.length} item${items.length === 1 ? "" : "s"}</small></p>`), started);
      }
      const why = r.error ? `the api did not answer (${r.error.code || r.error.message})` : `the api answered ${r.status}`;
      return send(req, res, 502, page("Kapra: api unavailable", `<h1>Kapra</h1>\n<p>The menu is not available right now: ${escapeHtml(why)}.</p>`), started);
    }
    return send(req, res, 404, "not found\n", started, "text/plain; charset=utf-8");
  }

  let closed = false;
  let exited = false;
  let drainTimer = null;
  const finishExit = (code, why) => {
    if (exited) return;
    exited = true;
    clearTimeout(drainTimer);
    log(code === 0 ? "info" : "warn", { msg: why, inflight: state.inflight });
    exit(code);
  };
  const maybeExit = () => {
    if (closed && state.inflight === 0) finishExit(0, "drained, exiting");
  };

  const server = http.createServer((req, res) => {
    state.inflight += 1;
    res.on("close", () => {
      state.inflight -= 1;
      if (state.draining && closed) maybeExit();
    });
    handle(req, res).catch((err) => {
      log("error", { msg: "request failed", error: err.message });
      if (!res.headersSent) send(req, res, 500, "internal error\n", Date.now(), "text/plain; charset=utf-8");
    });
  });

  function shutdown(signal = "SIGTERM") {
    if (state.draining && drainTimer) return;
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
    return new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(settings.port, () => {
        state.listeningAt = Date.now();
        const port = server.address().port;
        log("info", { msg: "listening", port, version: settings.version, apiUrl: settings.apiUrl, pid: process.pid });
        resolve(port);
      });
    });
  }

  return { server, settings, state, start, shutdown };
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
  app.start().catch((err) => {
    process.stderr.write(`daftar-web: ${err.code === "EADDRINUSE" ? `port ${app.settings.port} is already in use` : err.message}\n`);
    process.exit(1);
  });
}
