// Tests for apps/daftar-api and apps/daftar-web, started in-process on free ports.
// GET /items runs against a fake Postgres server that speaks enough of the wire protocol.
// No Docker or cluster needed. Set KC_TEST_PG_URL=postgres://user:pass@127.0.0.1:5432/db to
// also run /items against a real Postgres.

import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { md5Password, parseDbUrl, query, scramClientFinal } from "../apps/daftar-api/pg.mjs";
import { createApp as createApi } from "../apps/daftar-api/server.mjs";
import { createApp as createWeb, escapeHtml } from "../apps/daftar-web/server.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-apps-test-"));
const running = [];
after(() => {
  for (const s of running) { s.closeAllConnections?.(); s.close(); }
  fs.rmSync(dir, { recursive: true, force: true });
});

async function startApi(env = {}, opts = {}) {
  const lines = [];
  const exits = [];
  const app = createApi({ PORT: "0", ...env }, { write: (l) => lines.push(JSON.parse(l)), exit: (c) => exits.push(c), ...opts });
  const port = await app.start();
  running.push(app.server);
  return { app, port, lines, exits, url: `http://127.0.0.1:${port}` };
}

function get(url, opts = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method: opts.method ?? "GET", agent: false, headers: { connection: "close" } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { body += d; });
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(body); } catch { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, body, json });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// A fake Postgres: cleartext password auth and three statements.

function pgMessage(type, payload) {
  const len = Buffer.alloc(4);
  len.writeInt32BE(payload.length + 4);
  return Buffer.concat([Buffer.from(type), len, payload]);
}
const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32BE(n); return b; };
const i16 = (n) => { const b = Buffer.alloc(2); b.writeInt16BE(n); return b; };
const cs = (s) => Buffer.concat([Buffer.from(s), Buffer.from([0])]);
const pgError = (code, msg) => pgMessage("E", Buffer.concat([cs("SFATAL"), cs(`C${code}`), cs(`M${msg}`), Buffer.from([0])]));
const ready = () => pgMessage("Z", Buffer.from("I"));

async function fakePostgres({ password = "kapra-fake-pw", tableExists = false, rows = [] } = {}) {
  const state = { tableExists, queries: [], users: [] };
  const server = net.createServer((sock) => {
    let buf = Buffer.alloc(0);
    let started = false;
    sock.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (!started) {
          if (buf.length < 4) return;
          const len = buf.readInt32BE(0);
          if (buf.length < len) return;
          const params = buf.subarray(8, len).toString("utf8").split("\0");
          state.users.push(params[params.indexOf("user") + 1]);
          buf = buf.subarray(len);
          started = true;
          sock.write(pgMessage("R", i32(3)));
          continue;
        }
        if (buf.length < 5) return;
        const type = String.fromCharCode(buf[0]);
        const len = buf.readInt32BE(1);
        if (buf.length < len + 1) return;
        const body = buf.subarray(5, len + 1);
        buf = buf.subarray(len + 1);
        if (type === "p") {
          if (body.toString("utf8", 0, body.length - 1) !== password) {
            sock.end(pgError("28P01", 'password authentication failed for user "kapra"'));
            return;
          }
          sock.write(Buffer.concat([pgMessage("R", i32(0)), pgMessage("S", Buffer.concat([cs("server_version"), cs("18.6")])), ready()]));
        } else if (type === "Q") {
          const sql = body.toString("utf8", 0, body.length - 1);
          state.queries.push(sql);
          if (sql.startsWith("SELECT sku, name, price FROM products")) {
            if (!state.tableExists) { sock.write(Buffer.concat([pgError("42P01", 'relation "products" does not exist'), ready()])); continue; }
            const desc = Buffer.concat([i16(3), cs("sku"), i32(0), i16(1), i32(25), i16(-1), i32(-1), i16(0), cs("name"), i32(0), i16(2), i32(25), i16(-1), i32(-1), i16(0), cs("price"), i32(0), i16(3), i32(23), i16(4), i32(-1), i16(0)]);
            const data = rows.map((r) => {
              const sku = Buffer.from(r.sku);
              const name = Buffer.from(r.name);
              const price = Buffer.from(String(r.price));
              return pgMessage("D", Buffer.concat([i16(3), i32(sku.length), sku, i32(name.length), name, i32(price.length), price]));
            });
            sock.write(Buffer.concat([pgMessage("T", desc), ...data, pgMessage("C", cs(`SELECT ${rows.length}`)), ready()]));
          } else {
            sock.write(Buffer.concat([pgError("42601", "syntax error"), ready()]));
          }
        } else if (type === "X") {
          sock.end();
          return;
        }
      }
    });
    sock.on("error", () => {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  running.push(server);
  return { state, port: server.address().port };
}

// ---------------------------------------------------------------------------

describe("pg.mjs", () => {
  test("parseDbUrl, with DB_PASSWORD only when the URL has none", () => {
    assert.deepEqual(parseDbUrl("postgres://kapra:kapra-dev-only@postgres:5432/kapra"), { host: "postgres", port: 5432, user: "kapra", password: "kapra-dev-only", database: "kapra" });
    assert.equal(parseDbUrl("postgres://kapra@postgres/kapra", "from-secret").password, "from-secret");
    assert.equal(parseDbUrl("postgres://kapra:in-url@postgres/kapra", "from-secret").password, "in-url");
    assert.equal(parseDbUrl("postgresql://u:p%40ss@db.example:6543/app?sslmode=disable").password, "p@ss");
    assert.throws(() => parseDbUrl("mysql://x@y/z"), /postgres:\/\//);
  });

  test("SCRAM-SHA-256 matches the RFC 7677 example", () => {
    const r = scramClientFinal({
      password: "pencil",
      clientFirstBare: "n=user,r=rOprNGfwEbeRWgbNEkqO",
      serverFirst: "r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,s=W22ZaJ0SNY7soEsUEjb6gQ==,i=4096",
      clientNonce: "rOprNGfwEbeRWgbNEkqO",
    });
    assert.equal(r.message, "c=biws,r=rOprNGfwEbeRWgbNEkqO%hvYDpWUa2RaTCAfuxFIlj)hNlF$k0,p=dHzbZapWIk4jUhN+Ute9ytag9zjfMHgsqmmiz7AndVQ=");
    assert.equal(r.serverSignature, "6rriTRBi23WpRR/wtup+mMhUZUn/dB5nLTJRsjl95G4=");
  });

  test("MD5 password hashing", () => {
    // md5(md5("pw" + "user") + salt), the documented PostgreSQL scheme
    assert.match(md5Password("user", "pw", Buffer.from([1, 2, 3, 4])), /^md5[0-9a-f]{32}$/);
  });

  test("a query against the fake server returns typed rows", async () => {
    const pg = await fakePostgres({ tableExists: true, rows: [{ sku: "K-001", name: "tea", price: 450 }, { sku: "K-002", name: "rice", price: 900 }] });
    const r = await query({ host: "127.0.0.1", port: pg.port, user: "kapra", password: "kapra-fake-pw", database: "kapra" }, "SELECT sku, name, price FROM products ORDER BY sku");
    assert.deepEqual(r.rows, [{ sku: "K-001", name: "tea", price: 450 }, { sku: "K-002", name: "rice", price: 900 }]);
    assert.equal(r.command, "SELECT 2");
  });

  test("a refused connection rejects with ECONNREFUSED", async () => {
    const s = net.createServer();
    await new Promise((r) => s.listen(0, "127.0.0.1", r));
    const port = s.address().port;
    await new Promise((r) => s.close(r));
    await assert.rejects(query({ host: "127.0.0.1", port, user: "u", password: "p", database: "d" }, "SELECT 1"), (err) => err.code === "ECONNREFUSED");
  });
});

describe("daftar-api routes", () => {
  test("/health, /ready, / and /pid", async () => {
    const { url } = await startApi({ VERSION: "1.0.7" });
    assert.equal((await get(`${url}/health`)).status, 200);
    assert.deepEqual((await get(`${url}/ready`)).json, { ready: true });
    const root = await get(`${url}/`);
    assert.equal(root.status, 200);
    assert.equal(root.json.app, "daftar-api");
    assert.equal(root.json.version, "1.0.7");
    assert.equal(root.json.hostname, os.hostname());
    assert.equal(root.json.requests, 3);
    assert.deepEqual(Object.keys((await get(`${url}/pid`)).json), ["pid", "ppid"]);
  });

  test("unknown paths answer 404", async () => {
    const { url } = await startApi();
    assert.equal((await get(`${url}/healthz`)).status, 404);
    assert.equal((await get(`${url}/never-ready`)).status, 404);
  });

  test("WARMUP_MS keeps /ready at 503, then 200", async () => {
    const { url } = await startApi({ WARMUP_MS: "250" });
    const early = await get(`${url}/ready`);
    assert.equal(early.status, 503);
    assert.equal(early.json.reason, "warming up");
    assert.equal((await get(`${url}/health`)).status, 200, "health does not wait for warm-up");
    await sleep(300);
    assert.equal((await get(`${url}/ready`)).status, 200);
  });

  test("BOOT_DELAY_MS delays listening", async () => {
    const t0 = Date.now();
    const { url } = await startApi({ BOOT_DELAY_MS: "150" });
    assert.ok(Date.now() - t0 >= 140);
    assert.equal((await get(`${url}/health`)).status, 200);
  });

  test("POST /drain turns /ready to 503; GET /drain is refused", async () => {
    const { url } = await startApi();
    assert.equal((await get(`${url}/drain`)).status, 405);
    assert.equal((await get(`${url}/drain`, { method: "POST" })).status, 200);
    const r = await get(`${url}/ready`);
    assert.equal(r.status, 503);
    assert.equal(r.json.reason, "draining");
    assert.equal((await get(`${url}/`)).status, 200, "it keeps serving");
  });

  test("/alloc holds memory, /burn spins, /slow waits", async () => {
    const { url } = await startApi();
    assert.equal((await get(`${url}/alloc?mb=2`)).json.held_mb, 2);
    assert.equal((await get(`${url}/alloc?mb=3`)).json.held_mb, 5);
    let t = Date.now();
    assert.equal((await get(`${url}/burn?ms=60`)).json.burned_ms, 60);
    assert.ok(Date.now() - t >= 55);
    t = Date.now();
    assert.equal((await get(`${url}/slow?ms=60`)).json.slept_ms, 60);
    assert.ok(Date.now() - t >= 55);
  });

  test("/break makes every later request answer 500", async () => {
    const { url } = await startApi();
    assert.equal((await get(`${url}/break`)).status, 200);
    assert.equal((await get(`${url}/health`)).status, 500);
    assert.equal((await get(`${url}/`)).status, 500);
  });

  test("/config reads the file on each call, reports dbPasswordSet and never the password", async () => {
    const file = path.join(dir, "config.json");
    fs.writeFileSync(file, JSON.stringify({ greeting: "Welcome to Kapra", pageSize: 20 }));
    const secret = "fake-password-for-a-test";
    const { url, app, lines } = await startApi({ CONFIG_FILE: file, LOG_LEVEL: "warn", DB_PASSWORD: secret });
    let r = await get(`${url}/config`);
    assert.deepEqual(r.json, { logLevel: "warn", configFile: file, config: { greeting: "Welcome to Kapra", pageSize: 20 }, dbPasswordSet: true });
    assert.ok(!r.body.includes(secret));
    fs.writeFileSync(file, JSON.stringify({ greeting: "Updated by run.mjs", pageSize: 20 }));
    r = await get(`${url}/config`);
    assert.equal(r.json.config.greeting, "Updated by run.mjs");
    fs.writeFileSync(file, "{ broken");
    assert.equal((await get(`${url}/config`)).json.config, null);
    fs.writeFileSync(file, JSON.stringify({ greeting: "after SIGHUP" }));
    app.reloadConfig();
    assert.equal(app.state.config.greeting, "after SIGHUP");
    assert.ok(!JSON.stringify(lines).includes(secret));
  });

  test("/config with no file and no password", async () => {
    const { url } = await startApi({ CONFIG_FILE: path.join(dir, "missing.json") });
    const r = await get(`${url}/config`);
    assert.equal(r.json.config, null);
    assert.equal(r.json.dbPasswordSet, false);
    assert.equal(r.json.logLevel, "info");
  });

  test("one JSON log line per request, with the query string; LOG_LEVEL filters", async () => {
    const info = await startApi();
    await get(`${info.url}/?marker=c19-abc123`);
    await get(`${info.url}/health`);
    await get(`${info.url}/nope`);
    const req = info.lines.filter((l) => l.method);
    assert.deepEqual(req.map((l) => [l.path, l.status, l.level]), [["/?marker=c19-abc123", 200, "info"], ["/nope", 404, "warn"]]);
    assert.deepEqual(Object.keys(req[0]), ["method", "path", "status", "ms", "level", "time"]);

    const debug = await startApi({ LOG_LEVEL: "debug" });
    await get(`${debug.url}/health`);
    assert.ok(debug.lines.some((l) => l.path === "/health" && l.level === "debug"));

    const error = await startApi({ LOG_LEVEL: "error" });
    await get(`${error.url}/`);
    await get(`${error.url}/break`);
    await get(`${error.url}/`);
    assert.deepEqual(error.lines.filter((l) => l.method).map((l) => l.status), [500]);
  });

  test("/items without DB_URL answers 503", async () => {
    const { url } = await startApi();
    const r = await get(`${url}/items`);
    assert.equal(r.status, 503);
    assert.equal(r.json.error, "DB_URL is not set");
  });

  test("/items answers 200 [] while the table does not exist, and never creates it", async () => {
    const pg = await fakePostgres();
    const { url } = await startApi({ DB_URL: `postgres://kapra:kapra-fake-pw@127.0.0.1:${pg.port}/kapra` });
    const r = await get(`${url}/items`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, []);
    assert.ok(!pg.state.queries.some((q) => q.startsWith("CREATE")));
  });

  test("/items returns the rows, with the password from DB_PASSWORD", async () => {
    const pg = await fakePostgres({ tableExists: true, rows: [{ sku: "K-001", name: "chai", price: 300 }, { sku: "K-002", name: "samosa", price: 150 }] });
    const { url } = await startApi({ DB_URL: `postgres://kapra@127.0.0.1:${pg.port}/kapra`, DB_PASSWORD: "kapra-fake-pw" });
    const r = await get(`${url}/items`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json, [{ sku: "K-001", name: "chai", price: 300 }, { sku: "K-002", name: "samosa", price: 150 }]);
    assert.deepEqual(pg.state.users, ["kapra"]);
  });

  test("/items with a wrong password or no database answers 503 without the password", async () => {
    const pg = await fakePostgres({ tableExists: true });
    const wrong = await startApi({ DB_URL: `postgres://kapra:not-the-fake-pw@127.0.0.1:${pg.port}/kapra` });
    const r = await get(`${wrong.url}/items`);
    assert.equal(r.status, 503);
    assert.equal(r.json.code, "28P01");
    assert.ok(!r.body.includes("not-the-fake-pw"));
    const s = net.createServer();
    await new Promise((res) => s.listen(0, "127.0.0.1", res));
    const port = s.address().port;
    await new Promise((res) => s.close(res));
    const down = await startApi({ DB_URL: `postgres://kapra:x@127.0.0.1:${port}/kapra` });
    const d = await get(`${down.url}/items`);
    assert.equal(d.status, 503);
    assert.equal(d.json.error, "database unreachable: ECONNREFUSED");
  });

  test("/items against a real Postgres (KC_TEST_PG_URL)", { skip: !process.env.KC_TEST_PG_URL }, async () => {
    const { url } = await startApi({ DB_URL: process.env.KC_TEST_PG_URL });
    const r = await get(`${url}/items`);
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json));
  });
});

describe("daftar-api SIGTERM drain", () => {
  test("finishes the request in flight, refuses new connections, exits 0", async () => {
    const { app, url, exits, port } = await startApi({ DRAIN_MS: "1000" });
    const slow = get(`${url}/slow?ms=200`);
    await sleep(50);
    app.shutdown("SIGTERM");
    await sleep(20);
    await assert.rejects(get(`${url}/health`), (err) => err.code === "ECONNREFUSED" || err.code === "ECONNRESET");
    const r = await slow;
    assert.equal(r.status, 200);
    await sleep(20);
    assert.deepEqual(exits, [0]);
    assert.equal(app.server.listening, false, `port ${port} closed`);
  });

  test("exits 1 when a request outlives DRAIN_MS", async () => {
    const { app, url, exits } = await startApi({ DRAIN_MS: "100" });
    get(`${url}/slow?ms=600`).catch(() => {});
    await sleep(30);
    app.shutdown("SIGTERM");
    await sleep(200);
    assert.deepEqual(exits, [1]);
    app.server.closeAllConnections();
  });

  test("an idle server exits 0 at once", async () => {
    const { app, exits } = await startApi();
    app.shutdown("SIGTERM");
    await sleep(50);
    assert.deepEqual(exits, [0]);
  });
});

describe("daftar-web", () => {
  async function fakeApi(handler) {
    const s = http.createServer(handler);
    await new Promise((r) => s.listen(0, "127.0.0.1", r));
    running.push(s);
    return `http://127.0.0.1:${s.address().port}`;
  }
  async function startWeb(env) {
    const exits = [];
    const app = createWeb({ PORT: "0", ...env }, { write: () => {}, exit: (c) => exits.push(c) });
    const port = await app.start();
    running.push(app.server);
    return { app, exits, url: `http://127.0.0.1:${port}` };
  }

  test("GET / lists the item names, escaped, with x-web-version", async () => {
    const api = await fakeApi((req, res) => {
      assert.equal(req.url, "/items");
      assert.equal(req.headers.connection, "close");
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify([{ id: 1, name: "chai" }, { id: 2, name: "<b>samosa</b>" }]));
    });
    const { url } = await startWeb({ API_URL: api, VERSION: "1.1.0" });
    const r = await get(`${url}/`);
    assert.equal(r.status, 200);
    assert.equal(r.headers["x-web-version"], "1.1.0");
    assert.match(r.body, /<li>chai<\/li>/);
    assert.match(r.body, /<li>&lt;b&gt;samosa&lt;\/b&gt;<\/li>/);
  });

  test("502 when the api answers 503 or is down; the header is still there", async () => {
    const api = await fakeApi((req, res) => { res.writeHead(503); res.end("{}"); });
    const a = await startWeb({ API_URL: api });
    const r = await get(`${a.url}/`);
    assert.equal(r.status, 502);
    assert.equal(r.headers["x-web-version"], "1.0.0");
    const b = await startWeb({ API_URL: "http://127.0.0.1:1" });
    assert.equal((await get(`${b.url}/`)).status, 502);
  });

  test("502 when the api is slower than 2 s", { timeout: 5000 }, async () => {
    const api = await fakeApi(() => {});
    const { url } = await startWeb({ API_URL: api });
    const t = Date.now();
    assert.equal((await get(`${url}/`)).status, 502);
    assert.ok(Date.now() - t < 2600);
  });

  test("/health always, /ready after WARMUP_MS and not while draining", async () => {
    const { url, app, exits } = await startWeb({ WARMUP_MS: "150", API_URL: "http://127.0.0.1:1" });
    const h = await get(`${url}/health`);
    assert.equal(h.status, 200);
    assert.equal(h.headers["x-web-version"], "1.0.0");
    assert.equal((await get(`${url}/ready`)).status, 503);
    await sleep(200);
    assert.equal((await get(`${url}/ready`)).status, 200, "/ready does not call the api");
    assert.equal((await get(`${url}/nope`)).status, 404);
    app.shutdown("SIGTERM");
    await sleep(50);
    assert.deepEqual(exits, [0]);
  });

  test("escapeHtml", () => {
    assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
