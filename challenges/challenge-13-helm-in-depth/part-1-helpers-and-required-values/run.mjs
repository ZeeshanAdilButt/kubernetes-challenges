// Challenge 13 part 1: helpers and a required value.
//
//   node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs
//
// It checks Helm 4, lints the chart, records what lint and template do with postgres off and
// no db.host, installs the release daftar-api in the Namespace daftar with the dev values and a
// wait, counts the Service's ready endpoints, and runs helm test.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { CHALLENGE, CHART, VALUES, firstError, helmLocal, prediction, printer, secondsSince, writeResults } from "../lib.mjs";

guard(13);

const here = path.dirname(fileURLToPath(import.meta.url));
const RUN = "node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs";
const facts = {};
const { lines, say } = printer();

const v = helmLocal(["version", "--short"]);
if (v.missing || !v.stdout.trim().startsWith("v4")) {
  console.error(`this challenge needs Helm 4; helm version printed ${v.missing ? "nothing (helm is not installed)" : v.stdout.trim()}`);
  process.exit(1);
}
say(`helm ${v.stdout.trim()}`);

const lint = helmLocal(["lint", CHART, "--strict"]);
if (lint.code !== 0) {
  console.error(`helm lint fails: fix the chart first\n${firstError(`${lint.stdout}\n${lint.stderr}`)}`);
  process.exit(1);
}

const lintOff = helmLocal(["lint", CHART, "--set", "postgres.enabled=false"]);
facts["c13.p1.lint_without_db_host_exit_code"] = lintOff.code;
say(`lint with postgres off and no db.host: exit ${lintOff.code}`);

const tplOff = helmLocal(["template", "daftar-api", CHART, "-n", "daftar", "--set", "postgres.enabled=false"]);
const seen = /db\.host is required when postgres\.enabled is false/.test(tplOff.stderr);
facts["c13.p1.template_without_db_host_exit_code"] = tplOff.code;
facts["c13.p1.required_message_seen"] = seen;
say(`template with postgres off and no db.host: exit ${tplOff.code}, required message ${seen ? "yes" : "no"}`);

// The api reads its password from the Secret kapra-db-auth, so it must exist before the Pods start.
if (kubectlRun(["get", "namespace", "daftar"]).code !== 0) kubectlRun(["create", "namespace", "daftar"]);
kubectlRun(["apply", "-n", "daftar", "-f", path.join(CHALLENGE, "secret.yaml")]);

const t0 = Date.now();
const install = helmRun(["upgrade", "--install", "daftar-api", CHART, "-n", "daftar", "--create-namespace", "-f", path.join(VALUES, "dev.yaml"), "--wait", "--timeout", "180s"]);
facts["c13.p1.install_ok"] = install.code === 0;
facts["c13.p1.install_s"] = secondsSince(t0);
say(`install: ${install.code === 0 ? "ok" : `failed: ${firstError(install.stderr)}`} in ${facts["c13.p1.install_s"]} s`);
const status = helmRun(["status", "daftar-api", "-n", "daftar", "-o", "json"]);
if (status.code === 0) facts["c13.p1.revision"] = JSON.parse(status.stdout).version;

let ready = 0;
try {
  for (const s of kubectlJson(["get", "endpointslices", "-n", "daftar", "-l", "kubernetes.io/service-name=daftar-api"]).items) {
    for (const e of s.endpoints ?? []) if (e.conditions?.ready !== false) ready += 1;
  }
} catch { ready = 0; }
facts["c13.p1.service_ready_endpoints"] = ready;
say(`service daftar-api: ${ready} ready endpoints`);

const test = helmRun(["test", "daftar-api", "-n", "daftar", "--logs", "--timeout", "120s"]);
const phase = (`${test.stdout}`.match(/Phase:\s+(\w+)/) ?? [])[1] ?? (test.code === 0 ? "Succeeded" : "Failed");
facts["c13.p1.helm_test_phase"] = phase;
say(`helm test: ${phase}`);

const guess = prediction(here, "lint_catches_missing_db_host");
if (typeof guess === "boolean") facts["c13.p1.prediction_lint_catches_missing_db_host"] = guess;

writeFacts(facts);
writeResults(path.join(here, "results.md"), { title: "Results: challenge 13 part 1", command: RUN, lines, note: `Lint exit ${lintOff.code} and template exit ${tplOff.code} without db.host; ${ready} ready endpoints.` });
console.log("facts written: c13.p1");
