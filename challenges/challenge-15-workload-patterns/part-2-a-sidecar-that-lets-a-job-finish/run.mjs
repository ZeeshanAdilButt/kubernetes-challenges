// run.mjs: challenge 15 part 2. A sidecar that lets a Job finish.
// Run: node challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish/run.mjs [--record]
//
// Applies the control copy of the starter (daily-export-control), waits 60 s and reads whether
// it completed, then reads your daily-export: complete, duration, the shipper's restartPolicy
// and whether the shipper's log holds the last line. Writes the c15.p2 facts, and results.md with --record.

import { guard, kubectl, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

guard(15);

const here = path.dirname(fileURLToPath(import.meta.url));
const rel = "challenges/challenge-15-workload-patterns/part-2-a-sidecar-that-lets-a-job-finish";
const record = process.argv.includes("--record");
const lines = ["context guard: ok (kind-kc-c15)"];
const out = (line) => {
  console.log(line);
  lines.push(line);
};
const howToRun = [
  "your Job daily-export is missing or not complete. Apply it and wait for it first:",
  `  kubectl apply -f ${rel}/export-job.yaml`,
  "  kubectl wait --for=condition=complete job/daily-export --timeout=120s",
];
const isComplete = (job) => (job.status?.conditions ?? []).some((c) => c.type === "Complete" && c.status === "True");

if (kubectlRun(["get", "job", "daily-export"]).code !== 0) {
  for (const m of howToRun) console.error(m);
  process.exit(1);
}

// 1. The control: the starter Job, 60 s, then deleted with its Pod.
const control = path.join(here, "control.yaml");
kubectlRun(["delete", "-f", control, "--ignore-not-found", "--cascade=foreground", "--wait=true", "--timeout=90s"]);
let controlComplete;
let controlPhase;
try {
  kubectl(["apply", "-f", control]);
  console.log("control daily-export-control applied, waiting 60 s ...");
  await sleep(60000);
  controlComplete = isComplete(kubectlJson(["get", "job", "daily-export-control"]));
  const pods = kubectlJson(["get", "pods", "-l", "job-name=daily-export-control"]).items;
  controlPhase = pods[0]?.status?.phase ?? "no Pod";
} finally {
  kubectlRun(["delete", "-f", control, "--ignore-not-found", "--cascade=foreground", "--wait=true", "--timeout=90s"]);
}
out(`control daily-export-control after 60 s: complete ${controlComplete}, Pod ${controlPhase}`);
writeFacts({ "c15.p2.control_complete": controlComplete, "c15.p2.control_pod_phase": controlPhase });

// 2. Yours.
const job = kubectlJson(["get", "job", "daily-export"]);
if (!isComplete(job)) {
  out("your daily-export: not complete");
  writeFacts({ "c15.p2.yours_complete": false });
  for (const m of howToRun) console.error(m);
  process.exit(1);
}
const durationS = Math.round((Date.parse(job.status.completionTime) - Date.parse(job.status.startTime)) / 1000);
const shipper = (job.spec.template.spec.initContainers ?? []).find((c) => c.name === "log-shipper");
const restartPolicy = shipper?.restartPolicy ?? null;
const logs = kubectlRun(["logs", "job/daily-export", "-c", "log-shipper"]);
const sawLast = logs.code === 0 && logs.stdout.includes("export line 5");
out(`your daily-export: complete true in ${durationS} s, log-shipper restartPolicy ${restartPolicy ?? "none (not an init container)"}, shipper saw "export line 5": ${sawLast}`);

writeFacts({
  "c15.p2.yours_complete": true,
  "c15.p2.yours_duration_s": durationS,
  "c15.p2.yours_sidecar_restart_policy": restartPolicy,
  "c15.p2.yours_shipper_saw_last_line": sawLast,
});
console.log("facts written: node toolkit/facts.js c15.p2");

if (record) {
  const text = [
    "# Challenge 15 part 2: results",
    "",
    `Recorded ${new Date().toISOString()} with \`node ${rel}/run.mjs --record\` against kind-kc-c15.`,
    "",
    "```text",
    ...lines,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(here, "results.md"), text);
  console.log("results.md written");
}
