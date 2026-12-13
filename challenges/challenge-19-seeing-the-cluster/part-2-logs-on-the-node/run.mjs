// run.mjs: challenge 19 part 2, logs on the node, and an agent that keeps them.
//
//   node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs
//
// 1. The context guard (kind-kc-c19 only).
// 2. prediction.json must hold true or false and be committed (git log -1 -- prediction.json).
// 3. In the node container (dockerExec, kc-c19-control-plane only): counts the kapra_* folders under
//    /var/log/pods, lists the files of daftar-report's container folder, and checks that the link in
//    /var/log/containers for one daftar-api container points into /var/log/pods.
// 4. The DaemonSet fluent-bit in logging must have one ready Pod per node.
// 5. Sends GET /?marker=c19-<random> from inside one daftar-api Pod, then polls
//    `kubectl -n logging logs daemonset/fluent-bit` for up to 60 s until the marker appears.
// 6. Deletes that Pod (the Deployment replaces it), waits up to 90 s for its folder to leave
//    /var/log/pods, runs `kubectl logs` on the deleted Pod, and reads the agent's output again.
// Prints one line per step, writes the c19.p2 facts and results.md.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, dockerExec, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const NODE = "kc-c19-control-plane";
export const KAPRA_SAMPLE = `/var/log/containers/daftar-api-7c9d8b6f5-2xkqp_kapra_daftar-api-${"3f9e".repeat(16)}.log`;
export const AGENT_SAMPLE = `/var/log/containers/fluent-bit-x7k2p_logging_fluent-bit-${"a71c".repeat(16)}.log`;

// ---------------------------------------------------------------------------
// Pure helpers (test.mjs uses them too)

/** The [INPUT] sections of a Fluent Bit classic config with Name tail: [{ paths, excludes }]. */
export function tailInputs(text) {
  const sections = [];
  let cur = null;
  for (const raw of String(text ?? "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const head = line.match(/^\[(\w+)\]$/);
    if (head) {
      cur = { section: head[1].toUpperCase(), keys: {} };
      sections.push(cur);
      continue;
    }
    if (!cur) continue;
    const m = line.match(/^(\S+)\s+(.*)$/);
    if (m) cur.keys[m[1].toLowerCase()] = m[2].trim();
  }
  const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
  return sections
    .filter((s) => s.section === "INPUT" && (s.keys.name ?? "").toLowerCase() === "tail")
    .map((s) => ({ paths: list(s.keys.path), excludes: list(s.keys.exclude_path) }));
}

/** A Fluent Bit Path glob as a RegExp: * and ? stay inside one folder. */
export function globRegExp(glob) {
  const re = glob.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]");
  return new RegExp(`^${re}$`);
}

/** True when one of the tail inputs would read this file. */
export function tails(inputs, file) {
  return inputs.some((i) => i.paths.some((g) => globRegExp(g).test(file)) && !i.excludes.some((g) => globRegExp(g).test(file)));
}

/**
 * What is wrong with the tail input of a Fluent Bit values object (the file or `helm get values`):
 * a list of messages, empty when the agent reads the kapra links in /var/log/containers and not its own log.
 */
export function tailProblems(values) {
  const inputs = tailInputs(values?.config?.inputs);
  if (inputs.length === 0) return ["config.inputs has no [INPUT] with Name tail"];
  const all = inputs.flatMap((i) => i.paths);
  const problems = [];
  if (!all.some((p) => p.startsWith("/var/log/containers/"))) {
    problems.push(`the tail input reads ${all.join(", ") || "no Path"}, but the files are at /var/log/pods/<ns>_<pod>_<uid>/<container>/<n>.log, two folders deeper, so a glob like /var/log/pods/*.log matches nothing: tail the links in /var/log/containers instead`);
  } else if (!tails(inputs, KAPRA_SAMPLE)) {
    problems.push(`the Path ${all.join(", ")} does not match a kapra link such as ${path.basename(KAPRA_SAMPLE)}: the links are named <pod>_<namespace>_<container>-<id>.log`);
  }
  if (tails(inputs, AGENT_SAMPLE)) {
    problems.push(`the Path ${all.join(", ")} also matches Fluent Bit's own log file, so the agent would read every line it prints, forever: limit it to the kapra Namespace (/var/log/containers/*_kapra_*.log)`);
  }
  return problems;
}

/** Log file names sorted by their run number: ["3.log", "4.log"]. */
export function sortLogFiles(names) {
  const n = (s) => Number.parseInt(s, 10);
  return [...names].sort((a, b) => (n(a) - n(b)) || (a < b ? -1 : a > b ? 1 : 0));
}

/** The prediction as a boolean, or null when it is not true or false. */
export function readPrediction(file) {
  try {
    const v = JSON.parse(fs.readFileSync(file, "utf8")).marker_survives_in_agent;
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
}

/** { ok, why } for "prediction.json is committed and unchanged since". */
export function predictionCommitted(dir) {
  const git = (args) => spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  const inside = git(["rev-parse", "--is-inside-work-tree"]);
  if (inside.error) return { ok: false, repo: false, why: "git is not installed" };
  if (inside.status !== 0) return { ok: false, repo: false, why: "this folder is not in a git repository" };
  const log = git(["log", "-1", "--format=%H", "--", "prediction.json"]);
  if (log.status !== 0 || !log.stdout.trim()) return { ok: false, repo: true, why: "prediction.json has no commit" };
  const status = git(["status", "--porcelain", "--", "prediction.json"]);
  if (status.stdout.trim()) return { ok: false, repo: true, why: "prediction.json changed after its commit" };
  return { ok: true, repo: true, commit: log.stdout.trim() };
}

// ---------------------------------------------------------------------------
// The experiment

const lsNames = (dir) => {
  const r = dockerExec(NODE, ["ls", "-1", dir], { allowFail: true });
  return r.code === 0 ? r.stdout.split("\n").map((s) => s.trim()).filter(Boolean) : [];
};

const agentLogs = () => kubectlRun(["-n", "logging", "logs", "daemonset/fluent-bit"]).stdout;

async function main() {
  guard(19, { quiet: true });
  const lines = [];
  const say = (s = "") => {
    console.log(s);
    lines.push(s);
  };
  const stop = (msg) => {
    console.error(msg);
    process.exit(1);
  };
  const facts = {};
  const finish = () => {
    writeFacts(facts);
    say("facts written: c19.p2");
    fs.writeFileSync(path.join(here, "results.md"), [
      "# Challenge 19 part 2: results",
      "",
      `Written by run.mjs on ${new Date().toISOString()} against kind-kc-c19.`,
      "",
      "```text",
      "$ node challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/run.mjs",
      ...lines,
      "```",
      "",
    ].join("\n"));
    console.log("results.md written");
  };
  say("context guard: ok (kind-kc-c19)");

  // 2. The guess comes first.
  const prediction = readPrediction(path.join(here, "prediction.json"));
  if (prediction === null) stop('prediction.json: write true or false for "marker_survives_in_agent", then commit it');
  const committed = predictionCommitted(here);
  if (!committed.ok) stop(`commit your guess first (${committed.why}):\n  git add challenges/challenge-19-seeing-the-cluster/part-2-logs-on-the-node/prediction.json\n  git commit -m "Challenge 19 part 2: my guess"`);
  say(`your guess: the marker survives in the agent: ${prediction}`);
  facts["c19.p2.prediction_marker_survives"] = prediction;

  // 3. The files on the node.
  const podDirs = lsNames("/var/log/pods");
  const kapraDirs = podDirs.filter((d) => d.startsWith("kapra_"));
  say(`pod log folders for kapra in /var/log/pods: ${kapraDirs.length}`);
  facts["c19.p2.pod_log_dirs_kapra"] = kapraDirs.length;

  const pods = kubectlJson(["get", "pods", "-n", "kapra"]).items.filter((p) => !p.metadata.deletionTimestamp);
  const report = pods.find((p) => p.metadata.labels?.app === "daftar-report");
  if (!report) stop("no daftar-report Pod in kapra: run node challenges/challenge-19-seeing-the-cluster/tools/setup.mjs");
  const reportRestarts = report.status?.containerStatuses?.[0]?.restartCount ?? 0;
  const reportDir = `kapra_${report.metadata.name}_${report.metadata.uid}`;
  const reportFiles = sortLogFiles(lsNames(`/var/log/pods/${reportDir}/daftar-report`));
  say(`daftar-report: restarts ${reportRestarts}, log files ${reportFiles.join(" ") || "none"}`);
  facts["c19.p2.report_log_files"] = reportFiles;
  facts["c19.p2.report_restarts"] = reportRestarts;

  const ready = (p) => p.status?.phase === "Running" && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
  const api = pods.find((p) => p.metadata.labels?.app === "daftar-api" && ready(p));
  if (!api) stop("no ready daftar-api Pod in kapra: kubectl get pods -n kapra");
  const podName = api.metadata.name;
  const podDir = `/var/log/pods/kapra_${podName}_${api.metadata.uid}`;
  const link = lsNames("/var/log/containers").find((n) => n.startsWith(`${podName}_kapra_daftar-api-`));
  const target = link ? dockerExec(NODE, ["readlink", `/var/log/containers/${link}`], { allowFail: true }).stdout.trim() : "";
  say(`link in /var/log/containers for ${podName}: ${target.startsWith(`${podDir}/`) ? "points into /var/log/pods" : target ? `points to ${target}` : "not found"}`);

  // 4. The agent.
  const ds = kubectlRun(["-n", "logging", "get", "daemonset", "fluent-bit", "-o", "json"]);
  if (ds.code !== 0) stop("no DaemonSet fluent-bit in logging: run the helm install of chapter 19.6, part 2");
  const agentPods = JSON.parse(ds.stdout).status?.numberReady ?? 0;
  const nodes = kubectlJson(["get", "nodes"]).items.length;
  say(`agent pods: ${agentPods} (nodes: ${nodes})`);
  facts["c19.p2.agent_pods"] = agentPods;

  // 5. The marker.
  const marker = `c19-${crypto.randomBytes(4).toString("hex")}`;
  kubectl(["exec", "-n", "kapra", podName, "-c", "daftar-api", "--", "node", "-e", `fetch('http://localhost:8080/?marker=${marker}').then((r) => console.log(r.status))`]);
  say(`marker ${marker} sent to ${podName}`);
  let seen = false;
  try {
    seen = await waitFor(() => agentLogs().includes(marker), 60000, { intervalMs: 3000, showError: false });
  } catch {
    seen = false;
  }
  say(`marker seen by the agent: ${seen ? "yes" : "no"}`);
  facts["c19.p2.agent_saw_marker"] = seen;
  if (!seen) {
    finish();
    stop("the agent saw nothing: check the Path in fluent-bit-values.yaml and run helm upgrade");
  }

  // 6. Delete the Pod and look in three places.
  kubectl(["delete", "pod", podName, "-n", "kapra", "--wait=true", "--timeout=120s"]);
  say(`deleted ${podName}`);
  let gone = false;
  try {
    gone = await waitFor(() => dockerExec(NODE, ["test", "-d", podDir], { allowFail: true }).code !== 0, 90000, { intervalMs: 3000, showError: false });
  } catch {
    gone = false;
  }
  say(`pod folder on the node: ${gone ? "gone" : "still there after 90 s"}`);
  facts["c19.p2.pod_folder_gone_after_delete"] = gone;

  const logs = kubectlRun(["logs", podName, "-n", "kapra"]);
  const logsOk = logs.code === 0;
  const why = /not ?found/i.test(logs.stderr) ? "NotFound" : (logs.stderr.trim().split("\n")[0] || `exit ${logs.code}`);
  say(`kubectl logs of the deleted pod: ${logsOk ? "ok" : why}`);
  facts["c19.p2.kubectl_logs_after_delete_ok"] = logsOk;

  const kept = agentLogs().includes(marker);
  say(`marker in the agent output after the delete: ${kept ? "yes" : "no"}`);
  facts["c19.p2.marker_in_agent_after_delete"] = kept;
  say(`your guess was ${prediction === kept ? "right" : "wrong"}`);
  finish();
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
