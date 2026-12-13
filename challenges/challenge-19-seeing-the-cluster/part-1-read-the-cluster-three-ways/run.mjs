// run.mjs: challenge 19 part 1, read the cluster three ways.
//
//   node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs
//
// 1. The context guard (kind-kc-c19 only).
// 2. `k9s version`: records the version; stops unless it is v0.51.0 or newer.
// 3. `helm list -n headlamp`: the release headlamp must be deployed from chart 0.46.0.
// 4. Finds the ClusterRoleBindings the Headlamp chart made (Helm's release annotations, a subject
//    that is a ServiceAccount in headlamp other than viewer) and records the ClusterRole they bind.
// 5. `kubectl auth can-i` as system:serviceaccount:headlamp:viewer: list pods, delete pods, get secrets in kapra.
// 6. Reads daftar-report's restart count and compares each answer in answers.json with the cluster.
// Prints one line per check, writes the c19.p1 facts and results.md.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun, helmRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const VIEWER = "system:serviceaccount:headlamp:viewer";
export const K9S_MIN = "0.51.0";
export const HEADLAMP_CHART = "0.46.0";
export const ANSWER_KEYS = ["restarting_pod", "restarting_event_reason", "pending_pod", "pending_event_reason"];

// ---------------------------------------------------------------------------
// Pure helpers (test.mjs uses them too)

/** "v0.51.0" anywhere in k9s's output -> "0.51.0", or null. ANSI colours are ignored. */
export function parseK9sVersion(text) {
  const plain = String(text ?? "").replace(/\x1b\[[0-9;]*m/g, "");
  const m = plain.match(/Version:?\s*v?(\d+\.\d+\.\d+)/i) ?? plain.match(/v(\d+\.\d+\.\d+)/);
  return m ? m[1] : null;
}

/** -1, 0 or 1 for two x.y.z versions. */
export function compareVersions(a, b) {
  const x = String(a).split(".").map(Number);
  const y = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0) ? -1 : 1;
  }
  return 0;
}

/** The ClusterRoles bound by the Headlamp chart's ClusterRoleBindings (not viewer's). */
export function chartClusterRoles(bindings, release = "headlamp", namespace = "headlamp") {
  return (bindings.items ?? [])
    .filter((b) => b.metadata?.annotations?.["meta.helm.sh/release-name"] === release && b.metadata?.annotations?.["meta.helm.sh/release-namespace"] === namespace)
    .filter((b) => (b.subjects ?? []).some((s) => s.kind === "ServiceAccount" && s.namespace === namespace && s.name !== "viewer"))
    .map((b) => ({ binding: b.metadata.name, role: b.roleRef?.name, subjects: (b.subjects ?? []).filter((s) => s.kind === "ServiceAccount").map((s) => `${s.namespace}/${s.name}`) }));
}

const live = (p) => !p.metadata?.deletionTimestamp;

/** The current daftar-report Pod and the Pending daftar-batch Pod in a Pod list of kapra. */
export function badPods(pods) {
  const items = (pods.items ?? []).filter(live);
  const report = items.find((p) => p.metadata?.labels?.app === "daftar-report") ?? null;
  const batch = items.find((p) => p.metadata?.labels?.app === "daftar-batch" && p.status?.phase === "Pending") ?? null;
  const restarts = report ? (report.status?.containerStatuses ?? []).reduce((s, c) => s + (c.restartCount ?? 0), 0) : null;
  return { report: report?.metadata?.name ?? null, batch: batch?.metadata?.name ?? null, restarts };
}

const hasEvent = (events, pod, reason) => (events.items ?? []).some((e) => (e.involvedObject?.name ?? e.regarding?.name) === pod && e.reason === reason);

/**
 * Compares answers.json with the cluster. Returns one { key, ok, line } per answer.
 * restarting_pod: the current daftar-report Pod; restarting_event_reason: Unhealthy, with such an
 * event for that Pod; pending_pod: the Pending daftar-batch Pod; pending_event_reason: FailedScheduling,
 * with such an event for that Pod.
 */
export function checkAnswers(answers, pods, events) {
  const a = answers ?? {};
  const { report, batch } = badPods(pods);
  const out = [];
  const add = (key, ok, why) => out.push({ key, ok, line: `${key}: ${JSON.stringify(a[key] ?? "")} ${ok ? "matches the cluster" : `does not match: ${why}`}` });
  add("restarting_pod", Boolean(report) && a.restarting_pod === report, report ? "it is not the name of the daftar-report Pod that keeps restarting (kubectl get pods -n kapra --sort-by='.status.containerStatuses[0].restartCount')" : "no daftar-report Pod found in kapra: run tools/setup.mjs");
  add("restarting_event_reason", a.restarting_event_reason === "Unhealthy" && Boolean(report) && hasEvent(events, report, "Unhealthy"), "write the reason of the warning that explains the restarts, not the BackOff that follows them (kubectl events -n kapra --types Warning)");
  add("pending_pod", Boolean(batch) && a.pending_pod === batch, batch ? "it is not the name of the Pending Pod (kubectl get pods -n kapra --field-selector=status.phase=Pending)" : "no Pending daftar-batch Pod found in kapra: run tools/setup.mjs");
  add("pending_event_reason", a.pending_event_reason === "FailedScheduling" && Boolean(batch) && hasEvent(events, batch, "FailedScheduling"), "write the reason of the warning on the Pending Pod (kubectl events -n kapra --types Warning)");
  return out;
}

/** Problems with answers.json as a file: missing keys or empty answers. */
export function answerFileProblems(answers) {
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) return ["answers.json must be one JSON object with the four answers"];
  return ANSWER_KEYS.filter((k) => typeof answers[k] !== "string" || answers[k].trim() === "").map((k) => `${k} is empty: write it from evidence (kubectl get pods, kubectl events)`);
}

/** `kubectl auth can-i` as viewer: true for yes, false for no. */
export function canI(verb, resource, namespace = "kapra") {
  const r = kubectlRun(["auth", "can-i", verb, resource, "-n", namespace, `--as=${VIEWER}`]);
  return r.stdout.trim() === "yes";
}

// ---------------------------------------------------------------------------
// The experiment

function k9sVersion() {
  const bin = process.env.KC_K9S || "k9s";
  for (const args of [["version", "--short"], ["version"]]) {
    const r = spawnSync(bin, args, { encoding: "utf8" });
    if (r.error) return null;
    const v = parseK9sVersion(`${r.stdout}\n${r.stderr}`);
    if (v) return v;
  }
  return null;
}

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
  say("context guard: ok (kind-kc-c19)");

  // k9s
  const k9s = k9sVersion();
  if (!k9s || compareVersions(k9s, K9S_MIN) < 0) stop(`k9s: ${k9s ? `v${k9s} is too old` : "not found"}: install k9s v0.51.0 or newer (chapter 19.6, Before you start)`);
  say(`k9s: v${k9s}`);

  // Headlamp release
  const list = helmRun(["list", "-n", "headlamp", "--filter", "^headlamp$", "-o", "json"]);
  let release = null;
  try { release = JSON.parse(list.stdout || "[]")[0] ?? null; } catch { release = null; }
  if (!release) stop("headlamp: no release in Namespace headlamp: run the helm install of chapter 19.6");
  const chartVersion = String(release.chart ?? "").replace(/^headlamp-/, "");
  say(`headlamp: release ${release.status}, chart ${chartVersion}`);
  if (release.status !== "deployed") stop(`headlamp: the release is ${release.status}, not deployed: look with helm status headlamp -n headlamp`);
  if (chartVersion !== HEADLAMP_CHART) say(`headlamp: the chart is ${chartVersion}, the challenge pins ${HEADLAMP_CHART}`);

  const roles = chartClusterRoles(kubectlJson(["get", "clusterrolebindings"]));
  const role = roles.length ? [...new Set(roles.map((r) => r.role))].join(",") : "none";
  for (const r of roles) say(`headlamp's ClusterRoleBinding ${r.binding}: ${r.subjects.join(", ")} -> ClusterRole ${r.role}`);
  if (!roles.length) say("headlamp's ClusterRoleBinding: none found (clusterRoleBinding.create is false?)");
  for (const r of roles) {
    for (const sa of r.subjects) {
      const [ns, name] = sa.split("/");
      const del = kubectlRun(["auth", "can-i", "delete", "pods", "-n", "kapra", `--as=system:serviceaccount:${ns}:${name}`]).stdout.trim();
      say(`headlamp's own ServiceAccount ${name} can delete pods in kapra: ${del || "unknown"}`);
    }
  }

  // viewer
  const viewerList = canI("list", "pods");
  const viewerDelete = canI("delete", "pods");
  const viewerSecrets = canI("get", "secrets");
  say(`viewer can list pods in kapra: ${viewerList ? "yes" : "no"}`);
  say(`viewer can delete pods in kapra: ${viewerDelete ? "yes" : "no"}`);
  say(`viewer can get secrets in kapra: ${viewerSecrets ? "yes" : "no"}`);

  // answers
  const pods = kubectlJson(["get", "pods", "-n", "kapra"]);
  const events = kubectlJson(["get", "events", "-n", "kapra"]);
  const bad = badPods(pods);
  say(`daftar-report restarts: ${bad.restarts ?? "no Pod"}`);
  let answers = null;
  try {
    answers = JSON.parse(fs.readFileSync(path.join(here, "answers.json"), "utf8"));
  } catch (err) {
    say(`answers.json: cannot read it (${err.message})`);
  }
  const results = checkAnswers(answers, pods, events);
  for (const r of results) say(r.line);
  const correct = results.filter((r) => r.ok).length;
  say(`answers correct: ${correct} of ${ANSWER_KEYS.length}`);

  writeFacts({
    "c19.p1.k9s_version": k9s,
    "c19.p1.headlamp_chart_version": chartVersion,
    "c19.p1.headlamp_cluster_role": role,
    "c19.p1.viewer_can_list_pods": viewerList,
    "c19.p1.viewer_can_delete_pods": viewerDelete,
    "c19.p1.viewer_can_get_secrets": viewerSecrets,
    "c19.p1.report_restarts": bad.restarts,
    "c19.p1.answers_correct": correct,
    "c19.p1.answers_total": ANSWER_KEYS.length,
  });
  say("facts written: c19.p1");

  fs.writeFileSync(path.join(here, "results.md"), [
    "# Challenge 19 part 1: results",
    "",
    `Written by run.mjs on ${new Date().toISOString()} against kind-kc-c19.`,
    "",
    "```text",
    "$ node challenges/challenge-19-seeing-the-cluster/part-1-read-the-cluster-three-ways/run.mjs",
    ...lines,
    "```",
    "",
  ].join("\n"));
  console.log("results.md written");
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
