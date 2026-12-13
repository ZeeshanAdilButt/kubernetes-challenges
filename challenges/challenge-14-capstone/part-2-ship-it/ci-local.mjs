// Capstone part 2: the steps of kapra.yml that need no cluster, on your machine.
//
//   node challenges/challenge-14-capstone/part-2-ship-it/ci-local.mjs
//
// It runs helm lint --strict and helm template with values/ci.yaml and with values/kc-c14.yaml,
// then reads .github/workflows/kapra.yml as text and prints one line per check, ok or MISSING.
// It writes c14.p2.ci_local_ok. It talks to no cluster, but calls the guard like every script
// of the course, so it runs while kc-c14 is your current context.

import path from "node:path";
import { guard } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { HELM_MISSING, VALUES_DIR, helmLint, renderChart, workflowChecks } from "../tools/checks.mjs";

guard(14);

let ok = true;
const line = (good, text, why = "") => {
  if (!good) ok = false;
  console.log(`${good ? "ok     " : "MISSING"}  ${text}${!good && why ? `: ${why}` : ""}`);
};

for (const f of ["ci.yaml", "kc-c14.yaml"]) {
  const file = path.join(VALUES_DIR, f);
  const lint = helmLint(["-f", file]);
  if (lint.missing) { line(false, `helm lint --strict -f values/${f}`, HELM_MISSING); continue; }
  line(lint.code === 0, `helm lint --strict -f values/${f}`, `${lint.stdout}\n${lint.stderr}`.split("\n").find((l) => l.includes("[ERROR]")) ?? lint.stderr.trim().split("\n")[0]);
  const r = renderChart(["-f", file]);
  line(r.code === 0, `helm template kapra -f values/${f}`, r.stderr.trim().split("\n")[0]);
}
for (const c of workflowChecks()) line(c.ok, `kapra.yml: ${c.name}`, c.msg);

writeFacts({ "c14.p2.ci_local_ok": ok });
console.log(`ci-local: ${ok ? "every check ok" : "fix the MISSING lines"}; wrote c14.p2.ci_local_ok = ${ok}`);
process.exitCode = ok ? 0 : 1;
