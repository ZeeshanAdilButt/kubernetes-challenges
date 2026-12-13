// Tests for toolkit/load.js against a local HTTP server. No cluster needed.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, test } from "node:test";
import { classify, newCounts, parseLoadArgs, record, requestOnce, runRate, startLoad, summaryLine, versionsLine } from "./load.js";

const here = path.dirname(fileURLToPath(import.meta.url));
let server;
let base;
let hits = { "/": 0, "/slow": 0 };
let version = "1.0.0";

before(async () => {
  server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname in hits) hits[u.pathname] += 1;
    if (u.pathname === "/") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ app: "daftar-api", version }));
    }
    if (u.pathname === "/slow") return setTimeout(() => { res.writeHead(200, { "content-type": "application/json" }); res.end('{"slept_ms":20}'); }, Number(u.searchParams.get("ms")));
    if (u.pathname === "/web") { res.writeHead(200, { "content-type": "text/html", "x-web-version": "2.0.0" }); return res.end("<p>ok</p>"); }
    if (u.pathname === "/500") { res.writeHead(500); return res.end("no"); }
    if (u.pathname === "/404") { res.writeHead(404); return res.end("no"); }
    if (u.pathname === "/reset") return req.socket.destroy();
    if (u.pathname === "/hang") return undefined;
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.closeAllConnections();
  server.close();
});

async function closedPort() {
  const s = net.createServer();
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const port = s.address().port;
  await new Promise((r) => s.close(r));
  return port;
}

describe("one request", () => {
  test("ok, with the version from JSON or the web header", async () => {
    assert.deepEqual(classify(await requestOnce(`${base}/`)), null);
    assert.equal((await requestOnce(`${base}/`)).version, "1.0.0");
    assert.equal((await requestOnce(`${base}/web`)).version, "2.0.0");
  });
  test("each failure kind", async () => {
    assert.equal(classify(await requestOnce(`${base}/500`)), "http5xx");
    assert.equal(classify(await requestOnce(`${base}/404`)), null, "a 404 is an answer, not a failure");
    assert.equal(classify(await requestOnce(`${base}/reset`)), "reset");
    assert.equal(classify(await requestOnce(`${base}/hang`, 150)), "timeout");
    assert.equal(classify(await requestOnce(`http://127.0.0.1:${await closedPort()}/`)), "refused");
  });
});

describe("counting", () => {
  test("record keeps kinds, statuses, versions and the failure seconds", () => {
    const c = newCounts();
    record(c, { status: 200, version: "1.0.0" }, 0.4);
    record(c, { status: 200, version: "1.0.1" }, 1.0);
    record(c, { status: 502 }, 2.26);
    record(c, { error: Object.assign(new Error("x"), { code: "ECONNREFUSED" }) }, 3.0);
    record(c, { error: Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }) }, 3.5);
    record(c, { error: Object.assign(new Error("x"), { code: "EPIPE" }) }, 3.6);
    record(c, { error: Object.assign(new Error("x"), { code: "KC_TIMEOUT" }) }, 4.0);
    record(c, { error: Object.assign(new Error("x"), { code: "EHOSTUNREACH" }) }, 4.2);
    assert.equal(c.total, 8);
    assert.equal(c.ok, 2);
    assert.equal(c.failed, 6);
    assert.deepEqual([c.refused, c.reset, c.timeout, c.http5xx, c.other], [1, 2, 1, 1, 1]);
    assert.deepEqual(c.versions, { "1.0.0": 1, "1.0.1": 1 });
    assert.equal(c.firstFailureS, 2.3);
    assert.equal(c.lastFailureS, 4.2);
    assert.equal(c.failures.length, 6);
    assert.equal(summaryLine(c, "trial 1:"), "trial 1: requests 8   failed 6   (refused 1, reset 2, timeout 1, 5xx 1, other 1)");
    assert.equal(versionsLine(c), "versions: 1.0.0 1, 1.0.1 1");
  });
  test("the summary line without a label and without other failures", () => {
    const c = newCounts();
    record(c, { status: 200 }, 0);
    assert.equal(summaryLine(c), "requests 1   failed 0   (refused 0, reset 0, timeout 0, 5xx 0)");
    assert.equal(versionsLine(c), "versions: none");
  });
});

describe("startLoad (closed loop)", () => {
  test("alternates / and /slow, counts versions across a change, stops cleanly", async () => {
    hits = { "/": 0, "/slow": 0 };
    version = "1.0.0";
    const load = startLoad(`${base}/`, { workers: 4, everyMs: 20, slowMs: 20, timeoutMs: 1000 });
    await new Promise((r) => setTimeout(r, 300));
    version = "1.0.1";
    await new Promise((r) => setTimeout(r, 300));
    const c = await load.stop();
    assert.equal(c.failed, 0);
    assert.ok(c.total >= 40, `expected at least 40 requests, got ${c.total}`);
    assert.ok(hits["/"] > 0 && hits["/slow"] > 0, "both paths were used");
    assert.ok(Math.abs(hits["/"] - hits["/slow"]) <= 4, "alternating");
    assert.ok(c.versions["1.0.0"] > 0 && c.versions["1.0.1"] > 0);
    const after = c.total;
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(load.snapshot().total, after, "no request after stop");
  });
  test("slowMs 0 uses the url only, and failures are counted", async () => {
    const load = startLoad(`${base}/500`, { workers: 2, everyMs: 20, slowMs: 0 });
    await new Promise((r) => setTimeout(r, 150));
    const c = await load.stop();
    assert.ok(c.total > 0);
    assert.equal(c.http5xx, c.total);
    assert.equal(c.failed, c.total);
  });
  test("refused connections while nothing listens", async () => {
    const load = startLoad(`http://127.0.0.1:${await closedPort()}/`, { workers: 2, everyMs: 20, slowMs: 0 });
    await new Promise((r) => setTimeout(r, 100));
    const c = await load.stop();
    assert.ok(c.refused > 0 && c.refused === c.failed);
    assert.ok(c.firstFailureS !== null);
  });
});

describe("runRate and the command line", () => {
  test("sends rate times seconds requests", async () => {
    version = "1.0.0";
    const c = await runRate(`${base}/`, { rate: 50, seconds: 1 });
    assert.equal(c.sent, 50);
    assert.equal(c.ok, 50);
  });
  test("parseLoadArgs", () => {
    assert.deepEqual(parseLoadArgs(["http://x/", "--rate", "20", "--seconds", "180"]), { url: "http://x/", rate: 20, seconds: 180, timeoutMs: 3000, quiet: false });
    assert.deepEqual(parseLoadArgs(["--rate=5", "--seconds=2", "http://x/burn?ms=20", "--quiet"]).url, "http://x/burn?ms=20");
    assert.throws(() => parseLoadArgs(["http://x/", "--seconds", "1"]), /--rate/);
    assert.throws(() => parseLoadArgs(["x", "--rate", "1", "--seconds", "1"]), /not a URL/);
    assert.throws(() => parseLoadArgs(["http://x/", "--rate", "1", "--seconds", "1", "--fast"]), /unknown option/);
    assert.throws(() => parseLoadArgs([]), /url is missing/);
  });
  test("node toolkit/load.js prints sent, ok, failed and failures by kind", async () => {
    const child = spawn(process.execPath, [path.join(here, "load.js"), `${base}/500`, "--rate", "20", "--seconds", "1", "--quiet"]);
    let out = "";
    child.stdout.on("data", (d) => { out += d; });
    const code = await new Promise((r) => child.on("exit", r));
    assert.equal(code, 0);
    assert.match(out, /^sent 20   ok 0   failed 20$/m);
    assert.match(out, /^failures by kind: refused 0, reset 0, timeout 0, 5xx 20, other 0$/m);
    const json = JSON.parse(out.match(/^result (.*)$/m)[1]);
    assert.equal(json.http5xx, 20);
  });
  test("bad arguments exit 2 with the usage", async () => {
    const child = spawn(process.execPath, [path.join(here, "load.js"), "--rate", "1"]);
    let err = "";
    child.stderr.on("data", (d) => { err += d; });
    assert.equal(await new Promise((r) => child.on("exit", r)), 2);
    assert.match(err, /usage: node toolkit\/load.js/);
  });
});
