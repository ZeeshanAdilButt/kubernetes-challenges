// run.mjs: challenge 9 part 1, the measured release story of your chart on kc-c9.
//
//   node challenges/challenge-9-shipping/part-1-a-chart/run.mjs
//
// Lints the chart, installs it as the release daftar-api in the Namespace daftar with a wait,
// runs helm test, reads the live Deployment, then tries a bad upgrade (rollback on failure),
// a good upgrade to 3 replicas and a rollback to revision 1, and reads helm history.
// Writes the c9.p1 facts and results.md. The release stays installed for you to look at.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, kubectlJson } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

guard(9);

const here = path.dirname(fileURLToPath(import.meta.url));
const chart = path.join(here, "chart", "daftar-api");
const NS = "daftar";
const lines = [];
const facts = {};

function say(line) {
  console.log(line);
  lines.push(line);
}

const seconds = (ms) => Math.round(ms / 100) / 10;

function finish(code) {
  writeFacts(facts);
  writeResults();
  say(`facts written: c9.p1`);
  process.exit(code);
}

function stop(message) {
  say(message);
  finish(1);
}

function releaseStatus() {
  const r = helmRun(["status", "daftar-api", "-n", NS, "-o", "json"]);
  if (r.code !== 0) return { status: "unknown", revision: null };
  try {
    const s = JSON.parse(r.stdout);
    return { status: s.info?.status ?? "unknown", revision: s.version ?? null };
  } catch {
    return { status: "unknown", revision: null };
  }
}

function liveDeployment() {
  const d = kubectlJson(["-n", NS, "get", "deployment", "daftar-api"]);
  const c = d.spec.template.spec.containers.find((x) => x.name === "daftar-api") ?? d.spec.template.spec.containers[0];
  return {
    replicas: d.spec.replicas,
    image: c.image,
    readinessPath: c.readinessProbe?.httpGet?.path ?? "",
    memoryLimit: c.resources?.limits?.memory ?? "",
  };
}

let historyTable = "";
function writeResults() {
  const out = [
    "# Results: challenge 9 part 1",
    "",
    `Your run of \`run.mjs\` on ${new Date().toISOString().slice(0, 10)}.`,
    "",
    "```text",
    ...lines,
    "```",
    "",
  ];
  if (historyTable) out.push("`helm history daftar-api -n daftar`:", "", "```text", historyTable.trimEnd(), "```", "");
  fs.writeFileSync(path.join(here, "results.md"), out.join("\n"));
}

say("context kind-kc-c9: ok");

// 2. Helm 4
const v = helmRun(["version", "--short"]);
const version = v.code === 0 ? v.stdout.trim().split("+")[0] : "";
if (!version.startsWith("v4")) stop(`this challenge needs Helm 4; helm version printed ${version || (v.stderr.trim() || "nothing")}`);
say(`helm ${version}`);
facts["c9.p1.helm_version"] = version;

// 3. Lint
const lint = helmRun(["lint", chart, "--strict"]);
facts["c9.p1.lint_ok"] = lint.code === 0;
if (lint.code !== 0) {
  const err = `${lint.stdout}\n${lint.stderr}`.split(/\r?\n/).find((l) => l.includes("[ERROR]") || l.includes("[WARNING]"));
  if (err) say(err.trim());
  stop("helm lint fails: fix the chart first");
}
say("helm lint --strict: ok");

// 4. Clean start
helmRun(["uninstall", "daftar-api", "-n", NS, "--ignore-not-found", "--wait"]);

// 5. Install with a wait
const install = helmRun(["upgrade", "--install", "daftar-api", chart, "--namespace", NS, "--create-namespace", "--wait", "--timeout", "180s"]);
facts["c9.p1.install_ok"] = install.code === 0;
facts["c9.p1.install_s"] = seconds(install.ms);
if (install.code !== 0) {
  say((install.stderr.trim().split(/\r?\n/)[0] ?? "").trim());
  stop("the install did not become ready in 180 s: run kubectl -n daftar get pods and read the STATUS column");
}
let st = releaseStatus();
say(`install, wait: ${st.status}, revision ${st.revision}`);

// 6. helm test
const t = helmRun(["test", "daftar-api", "-n", NS, "--logs", "--timeout", "120s"]);
const phase = (`${t.stdout}\n${t.stderr}`.match(/Phase:\s+(\w+)/) ?? [])[1] ?? (t.code === 0 ? "Succeeded" : "Failed");
facts["c9.p1.helm_test_phase"] = phase;
say(`helm test: ${phase}`);

// 7. The live Deployment
const live = liveDeployment();
facts["c9.p1.live_image"] = live.image;
facts["c9.p1.live_readiness_path"] = live.readinessPath;
facts["c9.p1.live_memory_limit"] = live.memoryLimit;
say(`live Deployment: image ${live.image}, readiness ${live.readinessPath || "(none)"}, memory limit ${live.memoryLimit || "(none)"}`);

// 8. A bad upgrade: readiness on a path the api does not have
const bad = helmRun(["upgrade", "daftar-api", chart, "-n", NS, "--set", "probes.readiness.path=/never-ready", "--rollback-on-failure", "--timeout", "60s"]);
facts["c9.p1.bad_upgrade_exit_code"] = bad.code;
facts["c9.p1.bad_upgrade_s"] = seconds(bad.ms);
say(`bad upgrade (readiness /never-ready, rollback on failure, 60 s): ${bad.code === 0 ? "deployed" : "failed"}, exit ${bad.code}`);
if (bad.code === 0) say("the bad upgrade passed: does your readiness probe read .Values.probes.readiness.path?");

// 9. A good upgrade
const up = helmRun(["upgrade", "daftar-api", chart, "-n", NS, "--set", "replicaCount=3", "--wait", "--timeout", "180s"]);
st = releaseStatus();
facts["c9.p1.scaled_replicas"] = liveDeployment().replicas;
say(`upgrade replicaCount=3: ${up.code === 0 ? st.status : `failed (exit ${up.code})`}, revision ${st.revision}`);

// 10. Roll back to revision 1
const rb = helmRun(["rollback", "daftar-api", "1", "-n", NS, "--wait", "--timeout", "180s"]);
st = releaseStatus();
const after = liveDeployment();
facts["c9.p1.rollback_ok"] = rb.code === 0;
facts["c9.p1.replicas_after_rollback"] = after.replicas;
say(`rollback to 1: ${rb.code === 0 ? st.status : `failed (exit ${rb.code})`}, revision ${st.revision}, replicas ${after.replicas}`);

// 11. History
const h = helmRun(["history", "daftar-api", "-n", NS, "-o", "json"]);
let history = [];
try {
  history = JSON.parse(h.stdout).map((x) => ({ revision: x.revision, status: x.status, description: x.description }));
} catch {
  history = [];
}
facts["c9.p1.history"] = history;
facts["c9.p1.revisions_count"] = history.length;
facts["c9.p1.deployed_revision"] = history.find((x) => x.status === "deployed")?.revision ?? null;
historyTable = helmRun(["history", "daftar-api", "-n", NS]).stdout;
for (const x of history) say(`revision ${x.revision}: ${x.status}, ${x.description}`);

// 12. Your guess
try {
  const p = JSON.parse(fs.readFileSync(path.join(here, "prediction.json"), "utf8"));
  facts["c9.p1.prediction_lint_catches_probe_fault"] = p.lint_catches_probe_fault ?? null;
} catch {
  facts["c9.p1.prediction_lint_catches_probe_fault"] = null;
}

finish(0);
