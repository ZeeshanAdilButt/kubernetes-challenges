// run.mjs: challenge 20 part 4, review and fix a chart.
//   node challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart/run.mjs
//
// Context guard first (kind-kc-c20 only). Then: Helm 4 and helm-unittest 1.2.1; helm lint --strict,
// helm unittest and ct lint; a render into kc-c20-render (no object sets a namespace, every object has
// the recommended labels); the two bad values refused by the schema; Chart.yaml and CHANGELOG.md;
// helm package, helm push to oci://localhost:5001/charts and helm upgrade --install by version into
// daftar-chart, timed. Writes c20.p4.* and results.md. The render, lint and unittest need no cluster.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, httpGet, kubectlJson } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { parseAll, readYaml } from "../../../toolkit/yaml.js";
import * as lib from "../lib.mjs"; // pure helpers, no side effects on import

guard(20);

const here = path.dirname(fileURLToPath(import.meta.url));
const { say, lines } = lib.recorder();
const fail = (msg) => {
  console.error(`run.mjs: ${msg}`);
  process.exit(1);
};
const CHART = path.join(here, "chart", "stock-api");
const DIST = path.join(here, "dist");
const NS = "daftar-chart";
const RECOMMENDED = ["app.kubernetes.io/name", "app.kubernetes.io/instance", "app.kubernetes.io/version", "app.kubernetes.io/managed-by", "helm.sh/chart"];
const out = (r) => `${r.stdout}\n${r.stderr}`;

// 1. Helm 4 and the plugin.
const hv = helmRun(["version", "--template", "{{.Version}}"]);
if (hv.code === 127) fail("helm is not on the PATH: install Helm v4.3.2");
if (!/^v4\./.test(hv.stdout.trim())) fail(`this challenge needs Helm 4 (found ${hv.stdout.trim() || "an unknown version"})`);
const plugins = helmRun(["plugin", "list"]);
const unittestLine = plugins.stdout.split("\n").find((l) => /^\s*unittest\s/.test(l)) ?? "";
if (!unittestLine) fail("install helm-unittest v1.2.1: helm plugin install https://github.com/helm-unittest/helm-unittest.git --version v1.2.1 --verify=false");
say(`helm ${hv.stdout.trim()}, plugin: ${unittestLine.trim().split(/\s+/).slice(0, 2).join(" ")}${/\b1\.2\.1\b/.test(unittestLine) ? "" : "   (the course pins 1.2.1)"}`);

// 2. Lint, unit tests, ct.
const lint = helmRun(["lint", CHART, "--strict"]);
const lintOk = lint.code === 0;
say(`helm lint --strict: ${lintOk ? "ok" : "FAILED"}`);
if (!lintOk) say(out(lint).split("\n").filter((l) => /\[(ERROR|WARNING)\]/.test(l)).join("\n"));
const ut = lib.runTool("helm", ["unittest", CHART], { timeoutMs: 120000 });
const sum = lib.parseUnittest(out(ut));
const unittestPassed = sum.tests.passed ?? 0;
say(`helm unittest: ${ut.code === 0 ? "ok" : "FAILED"}, suites ${sum.suites.passed ?? 0} passed of ${sum.suites.total ?? 0}, tests ${unittestPassed} passed of ${sum.tests.total ?? 0}`);
const ct = lib.runTool("ct", ["lint", "--config", path.join(here, "ct.yaml")], { cwd: lib.REPO_ROOT, timeoutMs: 300000 });
if (ct.code === 127) fail("ct is not on the PATH: install chart-testing v3.15.0 (challenge 13)");
const ctOk = ct.code === 0;
say(`ct lint: ${ctOk ? "ok" : "FAILED"}`);

// 3. A render into a Namespace of its own.
const render = helmRun(["template", "stock", CHART, "-n", "kc-c20-render"]);
if (render.code !== 0) fail(`helm template failed: fix helm lint first\n${render.stderr.trim()}`);
const docs = parseAll(render.stdout).filter(Boolean);
const withNs = docs.filter((d) => d.metadata?.namespace !== undefined && d.metadata.namespace !== "kc-c20-render");
const unlabelled = docs.filter((d) => !RECOMMENDED.every((l) => d.metadata?.labels?.[l]));
say(`render -n kc-c20-render: ${docs.length} objects, ${withNs.length} with another namespace, ${unlabelled.length} without the recommended labels`);

// 4. The bad values.
const refused = (set) => {
  const r = helmRun(["template", "stock", CHART, "--set", set]);
  const ok = r.code !== 0 && /values don't meet the specifications of the schema/.test(r.stderr);
  say(`render --set ${set}: ${ok ? "refused by the schema" : r.code === 0 ? "RENDERED" : `failed, but not on the schema: ${r.stderr.trim().split("\n")[0]}`}`);
  return ok;
};
const zeroRefused = refused("replicaCount=0");
const latestRefused = refused("image.tag=latest");

// 5. Chart.yaml and CHANGELOG.md.
const chart = readYaml(path.join(CHART, "Chart.yaml"));
const version = String(chart.version);
const appVersion = chart.appVersion;
const changelog = fs.existsSync(path.join(CHART, "CHANGELOG.md")) ? fs.readFileSync(path.join(CHART, "CHANGELOG.md"), "utf8") : "";
const changelogHasVersion = lib.sections(changelog).has(version);
say(`Chart.yaml: version ${version}, appVersion ${JSON.stringify(appVersion)}; CHANGELOG.md ${changelogHasVersion ? "has" : "has no"} ## ${version}`);

// 6. Package, push, install by version.
fs.mkdirSync(DIST, { recursive: true });
const pkg = helmRun(["package", CHART, "-d", DIST]);
if (pkg.code !== 0) fail(`helm package failed: ${pkg.stderr.trim()}`);
const tgz = path.join(DIST, `${chart.name}-${version}.tgz`);
say(`helm package: ${path.relative(lib.REPO_ROOT, tgz)}`);
const reg = await httpGet("http://127.0.0.1:5001/v2/", { timeoutMs: 3000 }).catch(() => null);
if (!reg || reg.status !== 200) fail("registry not running: node challenges/challenge-20-platform-patterns/tools/registry.mjs");
const push = helmRun(["push", tgz, "oci://localhost:5001/charts", "--plain-http"]);
if (push.code !== 0) fail(`helm push failed: ${push.stderr.trim()}`);
const digest = (out(push).match(/Digest:\s*(sha256:[0-9a-f]{64})/) ?? [])[1] ?? null;
say(`helm push: localhost:5001/charts/${chart.name}:${version} ${digest ?? "(no Digest line)"}`);

const started = Date.now();
const install = helmRun(["upgrade", "--install", "stock", `oci://localhost:5001/charts/${chart.name}`, "--version", version, "-n", NS, "--create-namespace", "--plain-http", "--wait", "--timeout", "180s"]);
const installS = Math.round((Date.now() - started) / 100) / 10;
const installOk = install.code === 0;
say(`helm upgrade --install stock --version ${version}: ${installOk ? "deployed" : `FAILED: ${install.stderr.trim().split("\n").at(-1)}`} in ${installS} s`);

const objects = kubectlJson(["get", "deployments,services,replicasets,pods", "-A", "-l", "app.kubernetes.io/instance=stock"]).items ?? [];
const liveElsewhere = objects.filter((o) => o.metadata?.namespace !== NS);
const deployments = objects.filter((o) => o.kind === "Deployment" && o.metadata?.namespace === NS);
const ready = deployments.reduce((s, d) => s + (d.status?.readyReplicas ?? 0), 0);
say(`live: ${objects.length} objects with app.kubernetes.io/instance=stock, ${liveElsewhere.length} outside ${NS}; ready replicas ${ready}`);

const facts = {
  "c20.p4.lint_ok": lintOk,
  "c20.p4.unittest_tests_passed": unittestPassed,
  "c20.p4.ct_lint_ok": ctOk,
  "c20.p4.chart_version": version,
  "c20.p4.app_version": typeof appVersion === "string" ? appVersion : String(appVersion),
  "c20.p4.changelog_has_version": changelogHasVersion,
  "c20.p4.objects_in_release_namespace": withNs.length === 0 && objects.length > 0 && liveElsewhere.length === 0,
  "c20.p4.recommended_labels": docs.length > 0 && unlabelled.length === 0,
  "c20.p4.zero_replicas_refused": zeroRefused,
  "c20.p4.latest_tag_refused": latestRefused,
  "c20.p4.chart_digest": digest,
  "c20.p4.install_ok": installOk,
  "c20.p4.install_s": installS,
  "c20.p4.ready_replicas": ready,
};
writeFacts(facts);
say("facts written: c20.p4");
fs.writeFileSync(path.join(here, "results.md"), lib.resultsMarkdown("Challenge 20 part 4: review and fix a chart", lines, facts));
