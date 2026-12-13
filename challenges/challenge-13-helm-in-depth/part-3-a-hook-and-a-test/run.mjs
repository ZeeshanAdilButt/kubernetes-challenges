// Challenge 13 part 3: a migration hook and a real test.
//
//   node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs
//
// It checks the chart's copies of the three templates, upgrades the release with the dev
// values and a wait, reads the hooks from the newest release Secret, runs helm test, then
// ct lint and ct install. For ct install it creates the Namespace daftar-ct with the fake
// Secret and deletes that Namespace at the end; it deletes no other Namespace.

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { CHALLENGE, CHART, VALUES, firstError, helmLocal, prediction, printer, read, secondsSince, writeResults } from "../lib.mjs";
import { decodeReleaseData, hookSummary, releaseSecret } from "../tools/decode-release.mjs";

guard(13);

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs";
const CT = path.join(here, "ct.yaml");
const facts = {};
const { lines, say } = printer();
const stop = (m) => { console.error(m); writeFacts(facts); process.exit(1); };

// 1. The static checks, with the test's messages.
const T = "charts/daftar-api/templates";
const sql = read(`${T}/migrate-sql.yaml`);
const job = read(`${T}/migrate-job.yaml`);
const items = read(`${T}/tests/test-items.yaml`);
if (!sql || !job || !items) stop("copy the templates first: cp -R challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/templates/. challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/");
if (/"helm\.sh\/hook":\s*"?[^"\n]*pre-install/.test(job) || /"helm\.sh\/hook":\s*"?[^"\n]*pre-install/.test(sql)) stop("pre-install runs before the release creates Postgres; use post-install for the install");
const w = (t) => Number((t.match(/"helm\.sh\/hook-weight":\s*"?(-?\d+)/) ?? [])[1]);
if (!(w(sql) < w(job))) stop("the SQL ConfigMap must come first: give it a lower weight than the Job");
if (!/\/items/.test(items) || !/"helm\.sh\/hook":\s*test/.test(items)) stop("write the items test: copy test-ready.yaml and call /items");

// 2. ct is there.
const ctv = spawnSync(process.env.KC_CT || "ct", ["version"], { encoding: "utf8" });
if (ctv.error || ctv.status !== 0) stop("this part needs ct (chart-testing) v3; see chapter 14.8");
facts["c13.p3.ct_version"] = ((`${ctv.stdout}`.match(/Version:\s*(\S+)/) ?? [])[1] ?? ctv.stdout.trim().split("\n")[0]).trim();
say(`ct ${facts["c13.p3.ct_version"]}`);

// 3. Upgrade the release with the hooks.
const dep = helmLocal(["dependency", "build", CHART, "--plain-http"]);
if (dep.code !== 0) stop(`helm dependency build failed: ${firstError(dep.stderr)}`);
const t0 = Date.now();
const up = helmRun(["upgrade", "daftar-api", CHART, "-n", "daftar", "-f", path.join(VALUES, "dev.yaml"), "--wait", "--timeout", "300s"]);
facts["c13.p3.upgrade_ok"] = up.code === 0;
facts["c13.p3.upgrade_s"] = secondsSince(t0);
say(`upgrade: ${up.code === 0 ? "ok" : `failed: ${firstError(up.stderr)}`} in ${facts["c13.p3.upgrade_s"]} s`);

// 4. The hooks, from the newest release Secret.
const secret = releaseSecret("daftar-api", "daftar");
const hooks = secret ? hookSummary(decodeReleaseData(secret.data.release)) : [];
facts["c13.p3.hooks"] = hooks;
for (const h of hooks) say(`hook ${h.name}: ${h.events.join(",")} weight ${h.weight}, last run ${h.phase || "never"}`);
facts["c13.p3.migrate_job_left"] = kubectlRun(["-n", "daftar", "get", "job", "daftar-api-migrate"]).code === 0;
facts["c13.p3.sql_configmap_left"] = kubectlRun(["-n", "daftar", "get", "configmap", "daftar-api-migrate-sql"]).code === 0;
say(`migrate Job left: ${facts["c13.p3.migrate_job_left"] ? "yes" : "no"}   SQL ConfigMap left: ${facts["c13.p3.sql_configmap_left"] ? "yes" : "no"}`);

// 5. The chart tests.
const test = helmRun(["test", "daftar-api", "-n", "daftar", "--logs", "--timeout", "180s"]);
const phases = {};
for (const m of `${test.stdout}`.matchAll(/TEST SUITE:\s+(\S+)[\s\S]*?Phase:\s+(\w+)/g)) phases[m[1]] = m[2];
facts["c13.p3.helm_test_phases"] = phases;
facts["c13.p3.items_count"] = Number((`${test.stdout}`.match(/\bitems (-?\d+)/) ?? [])[1] ?? -1);
say(`helm test: ${Object.entries(phases).map(([k, v]) => `${k} ${v}`).join(", ") || firstError(test.stderr)}   items ${facts["c13.p3.items_count"]}`);

// 6. ct lint and ct install, from the repository root.
const repoRoot = path.resolve(CHALLENGE, "..", "..");
const ct = (args) => spawnSync(process.env.KC_CT || "ct", args, { cwd: repoRoot, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const lint = ct(["lint", "--config", CT]);
facts["c13.p3.ct_lint_ok"] = lint.status === 0;
say(`ct lint: ${lint.status === 0 ? "ok" : firstError(`${lint.stdout}\n${lint.stderr}`)}`);

if (kubectlRun(["get", "namespace", "daftar-ct"]).code !== 0) kubectlRun(["create", "namespace", "daftar-ct"]);
kubectlRun(["apply", "-n", "daftar-ct", "-f", path.join(CHALLENGE, "secret.yaml")]);
const t1 = Date.now();
// ct uses the current context, which guard(13) has just checked is kind-kc-c13.
const inst = ct(["install", "--config", CT]);
facts["c13.p3.ct_install_ok"] = inst.status === 0;
facts["c13.p3.ct_install_s"] = secondsSince(t1);
say(`ct install: ${inst.status === 0 ? "ok" : firstError(`${inst.stdout}\n${inst.stderr}`)} in ${facts["c13.p3.ct_install_s"]} s`);
kubectlRun(["delete", "namespace", "daftar-ct", "--wait=true", "--ignore-not-found"]);

const guess = prediction(here, "pre_install_migration_finds_db");
if (typeof guess === "boolean") facts["c13.p3.prediction_pre_install_migration_finds_db"] = guess;
writeFacts(facts);
writeResults(path.join(here, "results.md"), { title: "Results: challenge 13 part 3", command: RUN, lines, note: `Hooks ran, items ${facts["c13.p3.items_count"]}, ct install ${facts["c13.p3.ct_install_s"]} s.` });
console.log("facts written: c13.p3");
