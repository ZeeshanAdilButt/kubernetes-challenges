// Challenge 10 part 1: five workloads that never run.
//
//   node challenges/challenge-10-debugging/part-1-wont-run/run.mjs            records how each case looks
//   node challenges/challenge-10-debugging/part-1-wont-run/run.mjs --record   the same, and writes results.md
//
// For each case it waits up to 60 s for the newest Pod to settle (Running with every container
// ready, or the same STATUS for 10 s) and prints the STATUS and READY columns as kubectl does.
// The first status of each case is saved once, as c10.p1.cNN_first_status, and never replaced.
// It only reads the cluster: it applies, edits and deletes nothing.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { pad, waitSettled, writeResults } from "../common.mjs";

guard(10);

const here = path.dirname(fileURLToPath(import.meta.url));
const record = process.argv.slice(2).includes("--record");
const unknown = process.argv.slice(2).filter((a) => a !== "--record");
if (unknown.length) {
  console.error(`run.mjs: unknown argument ${unknown[0]}\nusage: node challenges/challenge-10-debugging/part-1-wont-run/run.mjs [--record]`);
  process.exit(1);
}

const CASES = [
  { n: "01", name: "case-01", app: "daftar-api" },
  { n: "02", name: "case-02", app: "daftar-api" },
  { n: "03", name: "case-03", app: "report-builder" },
  { n: "04", name: "case-04", app: "report-writer" },
  { n: "05", name: "case-05", app: "daftar-api" },
];

const before = readFacts();
const facts = {};
const lines = [];
let firstWritten = 0;
let fixed = 0;

for (const c of CASES) {
  const ns = `c10-${c.n}`;
  const status = await waitSettled(ns, c.app, { timeoutS: 60, settleS: 10 });
  const firstKey = `c10.p1.c${c.n}_first_status`;
  let first = before[firstKey];
  if (first === undefined) {
    first = status;
    facts[firstKey] = status;
    firstWritten += 1;
  }
  facts[`c10.p1.c${c.n}_status`] = status;
  if (status === "Running 1/1") fixed += 1;
  let extra = "";
  if (c.n === "04") {
    let phase = "no claim";
    try {
      phase = kubectlJson(["get", "pvc", "report-data", "-n", ns]).status?.phase ?? "unknown";
    } catch {
      phase = "no claim";
    }
    facts["c10.p1.c04_pvc_phase"] = phase;
    extra = `   claim ${phase}`;
  }
  const line = `${pad(c.name, 17)} ${pad(status, 32)}${extra}  (first: ${first})`;
  lines.push(line);
  console.log(line);
}

facts["c10.p1.fixed_count"] = fixed;
writeFacts(facts);

const tail = [
  firstWritten ? `first statuses saved to facts.json (${firstWritten} of 5)` : "first statuses kept from your first run",
  `fixed: ${fixed} of 5`,
];
for (const l of tail) console.log(l);

if (record) {
  writeResults(path.join(here, "results.md"), {
    title: "Results: challenge 10 part 1",
    command: "node challenges/challenge-10-debugging/part-1-wont-run/run.mjs --record",
    lines: ["context guard: ok (kind-kc-c10)", ...lines, ...tail],
    note: `Fixed ${fixed} of 5. The claim in c10-04 is ${facts["c10.p1.c04_pvc_phase"]}.`,
  });
  console.log("results.md written");
}
console.log("facts written: c10.p1 (node toolkit/facts.js c10.p1)");
