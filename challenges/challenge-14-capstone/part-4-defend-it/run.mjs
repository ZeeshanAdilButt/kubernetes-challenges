// Capstone part 4: the checklist by rubric line.
//
//   node challenges/challenge-14-capstone/part-4-defend-it/run.mjs
//
// It reads your files and facts.json (no cluster call), prints one line per scored line of
// chapter 27.1 (passed of total, or the first thing missing), how many numbers in DEFENCE.md
// match your facts, and the four points only GitHub can show. It calls the guard like every
// script of the course, so run it before you delete kc-c14.

import { guard } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";
import { DEFENCE, matchedNumbers, part1Facts, part1Static, part2Facts, part2StaticHelm, part2StaticNoHelm, part3Facts, part3Static, part4Checks, readText } from "../tools/checks.mjs";

guard(14);

const facts = readFacts();
const p1 = [...part1Static(), ...part1Facts(facts)];
const p2s = [...part2StaticNoHelm(), ...part2StaticHelm()];
const p2f = part2Facts(facts);
const p3 = [...part3Static(facts), ...part3Facts(facts)];
const p4 = part4Checks(facts);

const lines = [
  ["run", p1.filter((c) => c.group === "run")],
  ["secure", [...p1, ...p2s].filter((c) => c.group === "secure")],
  ["ship", p2s.filter((c) => c.group === "ship").concat(p2f.filter((c) => c.group === "ship"))],
  ["rollout", p2f.filter((c) => c.group === "rollout")],
  ["break", p3],
  ["defend", p4],
];
let total = 0;
let passed = 0;
for (const [name, list] of lines) {
  const ok = list.filter((c) => c.ok).length;
  total += list.length;
  passed += ok;
  const firstBad = list.find((c) => !c.ok);
  console.log(`${name.padEnd(8)} ${ok} of ${list.length} ok${firstBad ? `   first missing: ${firstBad.msg}` : ""}`);
}
const matched = matchedNumbers(readText(DEFENCE) ?? "", facts);
console.log(`numbers in DEFENCE.md that match your facts: ${matched} (6 needed)`);
console.log("");
console.log("only GitHub can show these, so check them yourself before the gate:");
console.log("  1. the repository is public");
console.log("  2. the recording opens without a login");
console.log("  3. the CI run of kapra.yml on the commit you tag is green");
console.log("  4. the tag capstone-v1 is pushed (git push origin capstone-v1)");

const runbookFailing = p3.filter((c) => !c.ok && /RUNBOOK|runbook|prediction/.test(`${c.name} ${c.msg}`)).length;
writeFacts({
  "c14.p4.checklist_total_count": total,
  "c14.p4.checklist_passed_count": passed,
  "c14.p4.defence_numbers_matched_count": matched,
  "c14.p4.runbook_failing_count": runbookFailing,
  "c14.p4.defence_failing_count": p4.filter((c) => !c.ok).length,
});
console.log(`\nchecklist: ${passed} of ${total} ok; facts written: c14.p4`);
