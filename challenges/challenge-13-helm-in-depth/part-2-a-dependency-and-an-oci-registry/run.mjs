// Challenge 13 part 2: a dependency through a registry on your laptop.
//
//   node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
//
// It needs the registry of tools/registry.mjs. It pushes the Postgres chart 0.1.0 and a
// 0.1.1, builds the dependency (the lock wins), packages and pushes daftar-api 0.2.0, then
// installs it from the registry by version, by the digest the push printed, and by a digest
// that does not exist.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, httpGet, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { parse } from "../../../toolkit/yaml.js";
import { CHALLENGE, CHART, POSTGRES_CHART, VALUES, firstError, helmLocal, printer, read, secondsSince, writeResults } from "../lib.mjs";

guard(13);

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs";
const DIST = path.join(CHALLENGE, "dist");
const facts = {};
const { lines, say } = printer();
const stop = (msg) => { console.error(msg); writeFacts(facts); process.exit(1); };

// 1. The registry.
let reg = null;
try { reg = await httpGet("http://127.0.0.1:5001/v2/", { timeoutMs: 3000 }); } catch { reg = null; }
if (!reg || reg.status !== 200) stop("registry not running: node challenges/challenge-13-helm-in-depth/tools/registry.mjs");
say("registry: localhost:5001 ok");

// 2. Chart.yaml, as the test reads it.
const chart = parse(read("charts/daftar-api/Chart.yaml")) ?? {};
const dep = (chart.dependencies ?? []).find((d) => d.name === "postgres");
if (!dep) stop("charts/daftar-api/Chart.yaml has no dependency named postgres: paste dependency-draft.yaml at its end");
if (dep.repository !== "oci://localhost:5001/charts") stop("the repository must not hold the chart name: Helm adds postgres itself");
if (dep.condition !== "postgres.enabled") stop("without a condition, postgres.enabled: false changes nothing");

// 3. The fake Secret, then the Postgres charts.
if (kubectlRun(["get", "namespace", "daftar"]).code !== 0) kubectlRun(["create", "namespace", "daftar"]);
kubectlRun(["apply", "-n", "daftar", "-f", path.join(CHALLENGE, "secret.yaml")]);
fs.mkdirSync(DIST, { recursive: true });
const pkg = helmLocal(["package", POSTGRES_CHART, "-d", DIST]);
const push = pkg.code === 0 ? helmLocal(["push", path.join(DIST, "postgres-0.1.0.tgz"), "oci://localhost:5001/charts", "--plain-http"]) : pkg;
facts["c13.p2.postgres_pushed"] = push.code === 0;
say(`pushed postgres 0.1.0: ${push.code === 0 ? "ok" : firstError(push.stderr)}`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-c13-postgres-"));
const copy = path.join(tmp, "postgres");
fs.cpSync(POSTGRES_CHART, copy, { recursive: true });
fs.writeFileSync(path.join(copy, "Chart.yaml"), fs.readFileSync(path.join(copy, "Chart.yaml"), "utf8").replace(/^version: .*$/m, "version: 0.1.1"));
const pkg2 = helmLocal(["package", copy, "-d", tmp]);
if (pkg2.code === 0) helmLocal(["push", path.join(tmp, "postgres-0.1.1.tgz"), "oci://localhost:5001/charts", "--plain-http"]);
fs.rmSync(tmp, { recursive: true, force: true });
let tags = [];
try { tags = (await httpGet("http://127.0.0.1:5001/v2/charts/postgres/tags/list")).json?.tags ?? []; } catch { tags = []; }
facts["c13.p2.registry_postgres_tags"] = [...tags].sort().join(",");

// 4. Build the dependency: the lock wins over the newer patch.
const build = helmLocal(["dependency", "build", CHART, "--plain-http"]);
if (build.code !== 0) stop(`helm dependency build failed: ${firstError(build.stderr)}`);
const built = fs.readdirSync(path.join(CHART, "charts")).map((f) => (f.match(/^postgres-(\d+\.\d+\.\d+)\.tgz$/) ?? [])[1]).filter(Boolean);
const locked = ((parse(read("charts/daftar-api/Chart.lock")) ?? {}).dependencies ?? []).find((d) => d.name === "postgres")?.version;
facts["c13.p2.built_dependency_version"] = built.join(",");
facts["c13.p2.build_keeps_locked_version"] = built.length === 1 && built[0] === String(locked);
say(`dependency build: postgres ${built.join(",")} (registry has ${facts["c13.p2.registry_postgres_tags"]}; the lock wins)`);

// 5. Prod renders no Postgres.
const prod = helmLocal(["template", "daftar-api", CHART, "-n", "daftar", "-f", path.join(VALUES, "prod.yaml")]);
facts["c13.p2.prod_renders_postgres"] = /^kind: StatefulSet\s*$/m.test(prod.stdout);
say(`prod renders postgres: ${facts["c13.p2.prod_renders_postgres"] ? "yes" : "no"}`);

// 6. Package and push daftar-api, then install it from the registry.
const pkg3 = helmLocal(["package", CHART, "-d", DIST]);
const push3 = pkg3.code === 0 ? helmLocal(["push", path.join(DIST, "daftar-api-0.2.0.tgz"), "oci://localhost:5001/charts", "--plain-http"]) : pkg3;
const digest = (`${push3.stdout}\n${push3.stderr}`.match(/Digest:\s*(sha256:[0-9a-f]{64})/) ?? [])[1] ?? "";
facts["c13.p2.chart_digest"] = digest;
say(`pushed daftar-api 0.2.0: ${digest || `failed: ${firstError(push3.stderr)}`}`);
if (!digest) stop("no digest in the output of helm push");

const install = (ref, extra = []) => {
  const t0 = Date.now();
  const r = helmRun(["upgrade", "--install", "daftar-api", ref, ...extra, "--plain-http", "-n", "daftar", "-f", path.join(VALUES, "dev.yaml"), "--wait", "--timeout", "300s"]);
  return { ...r, s: secondsSince(t0) };
};
const byVersion = install("oci://localhost:5001/charts/daftar-api", ["--version", "0.2.0"]);
facts["c13.p2.install_by_version_ok"] = byVersion.code === 0;
facts["c13.p2.install_by_version_s"] = byVersion.s;
say(`install by version 0.2.0: ${byVersion.code === 0 ? "deployed" : `failed: ${firstError(byVersion.stderr)}`}`);

const byDigest = install(`oci://localhost:5001/charts/daftar-api@${digest}`);
facts["c13.p2.install_by_digest_ok"] = byDigest.code === 0;
const st = helmRun(["status", "daftar-api", "-n", "daftar", "-o", "json"]);
if (st.code === 0) facts["c13.p2.revision"] = JSON.parse(st.stdout).version;
say(`install by digest: ${byDigest.code === 0 ? "deployed" : `failed: ${firstError(byDigest.stderr)}`}`);

const unknown = install(`oci://localhost:5001/charts/daftar-api@sha256:${"0".repeat(64)}`);
facts["c13.p2.unknown_digest_refused"] = unknown.code !== 0;
say(`install by an unknown digest: ${unknown.code !== 0 ? "refused" : "accepted"}`);

// 7. Postgres is ready.
const rr = kubectlRun(["-n", "daftar", "get", "statefulset", "daftar-api-postgres", "-o", "jsonpath={.status.readyReplicas}"]);
facts["c13.p2.postgres_ready_replicas"] = Number(rr.stdout.trim() || 0);
say(`postgres ready replicas: ${facts["c13.p2.postgres_ready_replicas"]}`);

writeFacts(facts);
writeResults(path.join(here, "results.md"), { title: "Results: challenge 13 part 2", command: RUN, lines, note: `Postgres ${built.join(",")} built from the lock, daftar-api installed by version and by digest.` });
console.log("facts written: c13.p2");
