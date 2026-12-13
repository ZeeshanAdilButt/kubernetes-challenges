// pg.mjs: a tiny PostgreSQL client for daftar-api. Node 24, no dependencies.
//
// Why a wire-protocol client and not the psql binary: the image stays node:24-alpine with
// nothing installed, so it builds with no package download and runs as user 10001 with a
// read-only root filesystem. It does just what GET /items needs:
//   - one TCP connection per query (no pool), no TLS (the course's Postgres runs inside the
//     cluster with the image defaults; an sslmode in DB_URL is ignored),
//   - password authentication by SCRAM-SHA-256 (the postgres:18 default), MD5 or cleartext,
//   - the simple query protocol, results in text format; int2, int4, int8, oid, float and
//     numeric columns become numbers, bool becomes true/false, everything else a string.
//
//   import { query, parseDbUrl } from "./pg.mjs";
//   const conn = parseDbUrl(process.env.DB_URL, process.env.DB_PASSWORD);
//   const { rows } = await query(conn, "SELECT sku, name, price FROM products ORDER BY sku");

import crypto from "node:crypto";
import net from "node:net";

export class PgError extends Error {
  constructor(fields) {
    super(fields.M || "error from the database");
    this.name = "PgError";
    this.code = fields.C;
    this.severity = fields.V || fields.S;
    this.detail = fields.D;
  }
}

/**
 * { host, port, user, password, database } from postgres://user:pass@host:5432/db.
 * When the URL holds no password, `fallbackPassword` (DB_PASSWORD) is used.
 */
export function parseDbUrl(url, fallbackPassword) {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new Error("DB_URL is not a URL (postgres://user@host:5432/db)");
  }
  if (u.protocol !== "postgres:" && u.protocol !== "postgresql:") throw new Error("DB_URL must start with postgres://");
  if (!u.hostname) throw new Error("DB_URL has no host");
  const password = u.password ? decodeURIComponent(u.password) : fallbackPassword || "";
  return {
    host: u.hostname.replace(/^\[|\]$/g, ""),
    port: Number(u.port || 5432),
    user: decodeURIComponent(u.username || "postgres"),
    password,
    database: decodeURIComponent(u.pathname.replace(/^\//, "")) || decodeURIComponent(u.username || "postgres"),
  };
}

// ---------------------------------------------------------------------------
// Messages

function int32(n) {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n);
  return b;
}

function cstr(s) {
  return Buffer.concat([Buffer.from(String(s), "utf8"), Buffer.from([0])]);
}

function message(type, payload = Buffer.alloc(0)) {
  return Buffer.concat([Buffer.from(type, "ascii"), int32(payload.length + 4), payload]);
}

export function startupMessage(user, database) {
  const params = Buffer.concat([cstr("user"), cstr(user), cstr("database"), cstr(database), cstr("application_name"), cstr("daftar-api"), Buffer.from([0])]);
  const body = Buffer.concat([int32(196608), params]);
  return Buffer.concat([int32(body.length + 4), body]);
}

export function md5Password(user, password, salt) {
  const inner = crypto.createHash("md5").update(`${password}${user}`).digest("hex");
  return `md5${crypto.createHash("md5").update(Buffer.concat([Buffer.from(inner), salt])).digest("hex")}`;
}

// ---------------------------------------------------------------------------
// SCRAM-SHA-256 (RFC 5802 and RFC 7677). PostgreSQL ignores the user name in the
// SCRAM exchange, so the client-first message sends an empty one, as libpq does.

const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();

export function scramClientFirst(nonce = crypto.randomBytes(18).toString("base64")) {
  const bare = `n=,r=${nonce}`;
  return { nonce, bare, message: `n,,${bare}` };
}

/**
 * The client-final message and the server signature to expect, from the client-first-bare
 * and the server-first message.
 */
export function scramClientFinal({ password, clientFirstBare, serverFirst, clientNonce }) {
  const attrs = {};
  for (const part of serverFirst.split(",")) attrs[part[0]] = part.slice(2);
  if (!attrs.r || !attrs.s || !attrs.i) throw new Error("the database sent a SCRAM message this client cannot read");
  if (clientNonce && !attrs.r.startsWith(clientNonce)) throw new Error("the database answered SCRAM with a nonce that is not ours");
  const salted = crypto.pbkdf2Sync(Buffer.from(password, "utf8"), Buffer.from(attrs.s, "base64"), Number(attrs.i), 32, "sha256");
  const clientKey = hmac(salted, "Client Key");
  const storedKey = crypto.createHash("sha256").update(clientKey).digest();
  const withoutProof = `c=biws,r=${attrs.r}`;
  const authMessage = `${clientFirstBare},${serverFirst},${withoutProof}`;
  const signature = hmac(storedKey, authMessage);
  const proof = Buffer.alloc(clientKey.length);
  for (let i = 0; i < proof.length; i += 1) proof[i] = clientKey[i] ^ signature[i];
  const serverSignature = hmac(hmac(salted, "Server Key"), authMessage).toString("base64");
  return { message: `${withoutProof},p=${proof.toString("base64")}`, serverSignature };
}

// ---------------------------------------------------------------------------
// Results

const NUMBER_TYPES = new Set([20, 21, 23, 26, 700, 701, 1700]);

function convert(value, typeOid) {
  if (value === null) return null;
  if (NUMBER_TYPES.has(typeOid)) return Number(value);
  if (typeOid === 16) return value === "t";
  return value;
}

function readFields(buf) {
  const out = {};
  let i = 0;
  while (i < buf.length && buf[i] !== 0) {
    const code = String.fromCharCode(buf[i]);
    const end = buf.indexOf(0, i + 1);
    out[code] = buf.toString("utf8", i + 1, end);
    i = end + 1;
  }
  return out;
}

function readRowDescription(buf) {
  const n = buf.readInt16BE(0);
  const fields = [];
  let i = 2;
  for (let k = 0; k < n; k += 1) {
    const end = buf.indexOf(0, i);
    const name = buf.toString("utf8", i, end);
    i = end + 1;
    const typeOid = buf.readInt32BE(i + 6);
    i += 18;
    fields.push({ name, typeOid });
  }
  return fields;
}

function readDataRow(buf, fields) {
  const n = buf.readInt16BE(0);
  const row = {};
  let i = 2;
  for (let k = 0; k < n; k += 1) {
    const len = buf.readInt32BE(i);
    i += 4;
    const value = len === -1 ? null : buf.toString("utf8", i, i + len);
    if (len > 0) i += len;
    const f = fields[k] ?? { name: `column${k + 1}`, typeOid: 25 };
    row[f.name] = convert(value, f.typeOid);
  }
  return row;
}

/**
 * Runs one SQL text on a new connection and closes it. Resolves to
 * { rows, fields, command } of the last statement. Rejects with PgError (with .code, the
 * SQLSTATE, for example 42P01 for a missing table) or a network Error (.code ECONNREFUSED,
 * ENOTFOUND, ETIMEDOUT).
 */
export function query(conn, sql, opts = {}) {
  const timeoutMs = opts.timeoutMs ?? 3000;
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host: conn.host, port: conn.port });
    let buf = Buffer.alloc(0);
    let queried = false;
    let done = false;
    let fields = [];
    let rows = [];
    let command = null;
    let scram = null;

    const finish = (err, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!socket.destroyed) {
        try { socket.end(message("X")); } catch { /* closing anyway */ }
        socket.destroy();
      }
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(() => {
      const err = new Error(`no answer from ${conn.host}:${conn.port} within ${timeoutMs} ms`);
      err.code = "ETIMEDOUT";
      finish(err);
    }, timeoutMs);

    socket.on("connect", () => socket.write(startupMessage(conn.user, conn.database)));
    socket.on("error", (err) => finish(err));
    socket.on("close", () => {
      if (!done) finish(Object.assign(new Error("the database closed the connection"), { code: "ECONNRESET" }));
    });

    const onAuth = (body) => {
      const kind = body.readInt32BE(0);
      if (kind === 0) return;
      if (kind === 3) return socket.write(message("p", cstr(conn.password)));
      if (kind === 5) return socket.write(message("p", cstr(md5Password(conn.user, conn.password, body.subarray(4, 8)))));
      if (kind === 10) {
        const mechanisms = body.toString("utf8", 4).split("\0").filter(Boolean);
        if (!mechanisms.includes("SCRAM-SHA-256")) throw new Error(`the database offers ${mechanisms.join(", ")}; this client speaks SCRAM-SHA-256`);
        scram = scramClientFirst();
        const first = Buffer.from(scram.message, "utf8");
        return socket.write(message("p", Buffer.concat([cstr("SCRAM-SHA-256"), int32(first.length), first])));
      }
      if (kind === 11) {
        const final = scramClientFinal({ password: conn.password, clientFirstBare: scram.bare, serverFirst: body.toString("utf8", 4), clientNonce: scram.nonce });
        scram.serverSignature = final.serverSignature;
        return socket.write(message("p", Buffer.from(final.message, "utf8")));
      }
      if (kind === 12) {
        const v = body.toString("utf8", 4).match(/v=([^,]+)/);
        if (!v || v[1] !== scram.serverSignature) throw new Error("the database's SCRAM signature does not match");
        return;
      }
      throw new Error(`the database asks for an authentication method (${kind}) this client does not speak`);
    };

    socket.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      try {
        while (buf.length >= 5) {
          const type = String.fromCharCode(buf[0]);
          const len = buf.readInt32BE(1);
          if (buf.length < len + 1) break;
          const body = buf.subarray(5, len + 1);
          buf = buf.subarray(len + 1);
          if (type === "R") onAuth(body);
          else if (type === "E") return finish(new PgError(readFields(body)));
          else if (type === "T") { fields = readRowDescription(body); rows = []; }
          else if (type === "D") rows.push(readDataRow(body, fields));
          else if (type === "C") command = body.toString("utf8", 0, body.length - 1);
          else if (type === "Z") {
            if (!queried) {
              queried = true;
              socket.write(message("Q", cstr(sql)));
            } else {
              return finish(null, { rows, fields: fields.map((f) => f.name), command });
            }
          }
          // S (parameter status), K (backend key), N (notice), I (empty query): nothing to do.
        }
      } catch (err) {
        finish(err);
      }
    });
  });
}
