// Lab 23.4: ship a chart and roll back a bad release. Reads only; changes nothing.
//
//   node challenges/lab-23-4-ship-a-chart-and-roll-back/run.mjs [--record]
//
// The context guard first (kind-kc-c23 only), then a Helm 4 check. Reads the history and the
// newest values of the release daftar-api in kapra, the Deployment and its Pods, and your two
// files (values/release-1.1.yaml and diagnosis.md). Writes the l23.4 facts; with --record also
// results.md. watch.mjs imports the helpers below.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helm, helmRun, kubectlJson } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { parse } from "../../toolkit/yaml.js";

export const LAB = "23.4";
export const MODULE = 23;
export const NS = "kapra";
export const RELEASE = "daftar-api";
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** Stops unless helm version --short starts with v4. Call after the guard. */
export function requireHelm4() {
  const r = helmRun(["version", "--short"]);
  if (r.code !== 0 || !r.stdout.trim().startsWith("v4")) {
    console.log("this lab needs Helm 4; see chapter 10.6");
    process.exit(1);
  }
}

/** helm history as [{ revision, status, description }], oldest first. */
export function history() {
  const list = JSON.parse(helm(["history", RELEASE, "-n", NS, "-o", "json"]));
  return list.map((h) => ({ revision: h.revision, status: h.status, description: h.description })).sort((a, b) => a.revision - b.revision);
}

/** The user-supplied values of a revision (the newest without one). */
export function values(revision) {
  const args = ["get", "values", RELEASE, "-n", NS, "-o", "json"];
  if (revision !== undefined) args.push("--revision", String(revision));
  return JSON.parse(helm(args) || "{}") ?? {};
}

/** The Pods of the release, with their phase, readiness and VERSION env. */
export function releasePods() {
  return kubectlJson(["get", "pods", "-n", NS, "-l", `app.kubernetes.io/instance=${RELEASE}`]).items.map((p) => ({
    name: p.metadata.name,
    phase: p.status?.phase,
    ready: (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"),
    version: (p.spec.containers[0].env ?? []).find((e) => e.name === "VERSION")?.value ?? null,
  }));
}

/** True when the parsed values file has a nodeSelector key. */
export function fileHasNodeSelector(dir = labDir()) {
  const v = parse(fs.readFileSync(path.join(dir, "values", "release-1.1.yaml"), "utf8")) ?? {};
  return Object.prototype.hasOwnProperty.call(v, "nodeSelector");
}

/** The text after "Bad value (values path):" in diagnosis.md, or "". */
export function diagnosisValue(dir = labDir()) {
  const text = fs.readFileSync(path.join(dir, "diagnosis.md"), "utf8");
  return (text.match(/^Bad value \(values path\):\s*(.*)$/m)?.[1] ?? "").trim();
}

/** The history's descriptions in order hold install, upgrade, rollback to 1, and end with a deployed upgrade. */
export function historyShapeOk(h) {
  const want = ["Install complete", "Upgrade complete", "Rollback to 1"];
  let i = 0;
  for (const x of h) if (i < want.length && x.description === want[i]) i += 1;
  const last = h[h.length - 1];
  return i === want.length && last?.description === "Upgrade complete" && last?.status === "deployed";
}

export async function main(argv) {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c23: ok");
  requireHelm4();

  const h = history();
  const last = h[h.length - 1];
  const facts = {
    [`${P}.history`]: h,
    [`${P}.revisions`]: h.length,
    [`${P}.rollback_to_1`]: h.some((x) => x.description === "Rollback to 1"),
    [`${P}.final_status`]: last?.status ?? null,
    [`${P}.final_revision`]: last?.revision ?? null,
  };
  for (const x of h) say(`revision ${x.revision}   ${x.status.padEnd(11)} ${x.description}`);

  const v = values();
  facts[`${P}.final_version`] = v.env?.VERSION ?? null;
  facts[`${P}.final_has_nodeselector`] = Boolean(v.nodeSelector && Object.keys(v.nodeSelector).length);
  const d = kubectlJson(["get", "deployment", RELEASE, "-n", NS]);
  facts[`${P}.ready`] = d.status?.readyReplicas ?? 0;
  facts[`${P}.pending_now`] = releasePods().filter((p) => p.phase === "Pending").length;
  facts[`${P}.file_has_nodeselector`] = fileHasNodeSelector(here);
  facts[`${P}.diagnosis_value`] = diagnosisValue(here);
  say(`newest values: VERSION ${facts[`${P}.final_version`]}, nodeSelector ${facts[`${P}.final_has_nodeselector`] ? "set" : "none"}; ready ${facts[`${P}.ready`]}, Pending ${facts[`${P}.pending_now`]}`);
  say(`values/release-1.1.yaml: nodeSelector ${facts[`${P}.file_has_nodeselector`] ? "still there" : "gone"}; diagnosis names ${JSON.stringify(facts[`${P}.diagnosis_value`])}`);

  // The optional experiment: another revision with a nodeSelector, not revision 2.
  for (const x of h) {
    if (x.revision === 2 || x.description === "Rollback to 1") continue;
    const rv = values(x.revision);
    if (rv.nodeSelector && Object.keys(rv.nodeSelector).length) {
      facts[`${P}.wait_revision_status`] = x.status;
      say(`the experiment: revision ${x.revision} with the node selector is ${x.status}`);
    }
  }

  writeFacts(facts);
  say("facts written: node toolkit/facts.js l23.4");
  if (argv.includes("--record")) {
    fs.writeFileSync(path.join(here, "results.md"), ["# Lab 23.4 results", "", `Written by run.mjs --record on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
  }
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main(process.argv.slice(2));
