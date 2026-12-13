// Lab 23.3: ten broken workloads. Reads the state of each case and changes nothing.
//
//   node challenges/lab-23-3-ten-broken-workloads/run.mjs            one line per case
//   node challenges/lab-23-3-ten-broken-workloads/run.mjs --record   also writes facts and results.md
//
// The context guard first (kind-kc-c23 only). The first --record run with all ten fixed writes
// l23.3.finished_at and l23.3.minutes (whole minutes since start.mjs); later runs keep them.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";

export const LAB = "23.3";
export const MODULE = 23;
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** The ten cases: number, file stem, app. */
export const CASES = [
  ["01", "01-label-printer", "label-printer"],
  ["02", "02-payments", "payments"],
  ["03", "03-invoice", "invoice"],
  ["04", "04-daftar-api", "daftar-api"],
  ["05", "05-stock-report", "stock-report"],
  ["06", "06-daftar-api", "daftar-api"],
  ["07", "07-stock-worker", "stock-worker"],
  ["08", "08-daftar-api", "daftar-api"],
  ["09", "09-catalog", "catalog"],
  ["10", "10-checkout", "checkout"],
];

/** Whole minutes from an ISO time to now. */
export function minutesSince(iso, now = new Date()) {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((now.getTime() - t) / 60000));
}

const ready = (p) => p.status?.phase === "Running" && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True") && !p.metadata.deletionTimestamp;

function get(args) {
  const r = kubectlRun([...args, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

function pods(ns, app) {
  return (get(["get", "pods", "-n", ns, "-l", `app=${app}`])?.items ?? []).filter((p) => !p.metadata.deletionTimestamp);
}

function canI(args, sa) {
  return kubectlRun(["auth", "can-i", ...args, `--as=system:serviceaccount:${sa}`]).stdout.trim() === "yes";
}

/** A line of state for a Deployment that should have `want` ready Pods. */
function podState(ns, app, want) {
  const list = pods(ns, app);
  const n = list.filter(ready).length;
  if (list.length === 0) return { n, text: `no Pod   0/${want}` };
  const phase = list.every(ready) ? "Running" : list.some((p) => p.status?.phase === "Pending") ? "Pending" : list[0].status?.phase ?? "?";
  return { n, text: `${phase} ${n}/${want}`, list };
}

/** Each case's check: returns { fixed, text, extra }. */
export const CHECKS = {
  "01": () => {
    const s = podState("case-01", "label-printer", 1);
    const nodes = get(["get", "nodes"]).items;
    const ssd = nodes.find((n) => n.metadata.labels?.disk === "ssd")?.metadata.name;
    const newest = (s.list ?? []).sort((a, b) => String(b.metadata.creationTimestamp).localeCompare(String(a.metadata.creationTimestamp)))[0];
    const on = newest?.spec?.nodeName;
    const noDisktype = !nodes.some((n) => n.metadata.labels?.disktype !== undefined);
    return { fixed: s.n === 1 && newest && ready(newest) && on === ssd && noDisktype, text: `${s.text}${on ? `   on ${on}` : ""}` };
  },
  "02": () => {
    const s = podState("case-02", "payments", 2);
    const node = get(["get", "nodes"]).items.find((n) => n.metadata.labels?.pool === "payments");
    const tainted = (node?.spec?.taints ?? []).some((t) => t.key === "dedicated" && t.value === "payments" && t.effect === "NoSchedule");
    const onNode = (s.list ?? []).filter(ready).every((p) => p.spec.nodeName === node?.metadata.name);
    return { fixed: s.n === 2 && onNode && tainted, text: `${s.text}${tainted ? "" : "   taint removed"}` };
  },
  "03": () => {
    const d = get(["get", "deployment", "invoice", "-n", "case-03"]);
    const c = d?.spec?.template?.spec?.containers?.[0];
    const version = (c?.env ?? []).find((e) => e.name === "VERSION")?.value;
    const ok = d && JSON.stringify(d.spec.selector.matchLabels) === JSON.stringify({ app: "invoice" }) && d.spec.template.metadata.labels?.version === "v2" && version === "1.1.0" && (d.status?.readyReplicas ?? 0) === 1;
    return { fixed: Boolean(ok), text: `${d ? `Running ${d.status?.readyReplicas ?? 0}/1` : "no Deployment"}   VERSION ${version ?? "?"}${version === "1.1.0" ? "" : " (want 1.1.0)"}` };
  },
  "04": () => {
    const s = podState("case-04", "daftar-api", 2);
    const level = get(["get", "namespace", "case-04"])?.metadata?.labels?.["pod-security.kubernetes.io/enforce"];
    return { fixed: s.n === 2 && level === "restricted", text: `${s.text}${level === "restricted" ? "" : "   enforce label changed"}` };
  },
  "05": () => {
    const sa = "case-05:stock-report";
    const list = canI(["list", "pods", "-n", "case-05"], sa);
    const extra = canI(["delete", "pods", "-n", "case-05"], sa) || canI(["get", "secrets", "-n", "case-05"], sa) || canI(["list", "pods", "-n", "default"], sa);
    const wide = (get(["get", "clusterrolebindings"])?.items ?? []).some((b) => (b.subjects ?? []).some((x) => x.kind === "ServiceAccount" && x.name === "stock-report" && x.namespace === "case-05"));
    return { fixed: list && !extra && !wide, text: `can-i list pods: ${list ? "yes" : "no"}${extra || wide ? "   and more than it needs" : ""}` };
  },
  "06": () => {
    const slices = get(["get", "endpointslices", "-n", "case-06", "-l", "kubernetes.io/service-name=daftar-api"])?.items ?? [];
    const n = slices.reduce((s, x) => s + (x.endpoints ?? []).filter((e) => e.conditions?.ready !== false).reduce((a, e) => a + (e.addresses ?? []).length, 0), 0);
    const svc = get(["get", "service", "daftar-api", "-n", "case-06"]);
    const s = podState("case-06", "daftar-api", 2);
    return { fixed: n === 2 && svc?.spec?.selector?.app === "daftar-api", text: `${s.text}   endpoints ${n}`, extra: { endpoints: n } };
  },
  "07": () => {
    const s = podState("case-07", "stock-worker", 1);
    const r = kubectlRun(["exec", "-n", "case-07", "deploy/stock-worker", "--", "nslookup", "kubernetes.default.svc.cluster.local"], { timeoutMs: 15000 });
    const deny = get(["get", "networkpolicy", "default-deny-egress", "-n", "case-07"]);
    const denyOk = deny && JSON.stringify(deny.spec.podSelector ?? {}) === "{}" && JSON.stringify(deny.spec.policyTypes) === JSON.stringify(["Egress"]) && !deny.spec.egress;
    return { fixed: r.code === 0 && Boolean(denyOk), text: `${s.text}   ${r.code === 0 ? "lookups working" : "lookups failing"}${denyOk ? "" : "   deny changed"}`, extra: { dns: r.code === 0 } };
  },
  "08": () => {
    const list = pods("case-08", "daftar-api").filter(ready);
    const ok = list.length === 1 && list[0].spec.serviceAccountName === "api";
    return { fixed: ok, text: list.length ? `Running ${list.length}/1   ServiceAccount ${list[0].spec.serviceAccountName}` : "no Pod   0/1" };
  },
  "09": () => {
    const list = pods("case-09", "catalog").filter(ready);
    const vap = get(["get", "validatingadmissionpolicy", "pinned-images"]);
    const bind = get(["get", "validatingadmissionpolicybinding", "pinned-images"]);
    const label = get(["get", "namespace", "case-09"])?.metadata?.labels?.["kc.policy"];
    const guardOk = Boolean(vap) && JSON.stringify(bind?.spec?.validationActions) === JSON.stringify(["Deny"]) && label === "pinned";
    const ok = list.length === 1 && list[0].spec.containers[0].image === "daftar-api:1.0.0" && guardOk;
    return { fixed: ok, text: `${list.length ? `Running ${list.length}/1   image ${list[0].spec.containers[0].image}` : "no Pod   0/1"}${guardOk ? "" : "   image policy weakened"}` };
  },
  "10": () => {
    const pdb = get(["get", "pdb", "checkout", "-n", "case-10"]);
    const d = get(["get", "deployment", "checkout", "-n", "case-10"]);
    const allowed = pdb?.status?.disruptionsAllowed ?? null;
    const shape = pdb && pdb.spec.selector?.matchLabels?.app === "checkout" && (pdb.spec.maxUnavailable === 1 || pdb.spec.minAvailable === 1);
    const ok = allowed === 1 && shape && d?.spec?.replicas === 2;
    return { fixed: Boolean(ok), text: `Running ${d?.status?.readyReplicas ?? 0}/2   budget allows ${allowed ?? "?"}`, extra: { allowed } };
  },
};

export async function main(argv) {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE, { quiet: true });
  say("context kind-kc-c23: ok");
  const facts = {};
  let fixed = 0;
  for (const [n, , app] of CASES) {
    let r;
    try {
      r = CHECKS[n]();
    } catch (err) {
      r = { fixed: false, text: `cannot read: ${err.message.split("\n")[0]}` };
    }
    facts[`${P}.c${n}_fixed`] = Boolean(r.fixed);
    if (n === "06") facts[`${P}.c06_endpoints`] = r.extra?.endpoints ?? 0;
    if (n === "07") facts[`${P}.c07_dns_ok`] = Boolean(r.extra?.dns);
    if (n === "10") facts[`${P}.c10_disruptions_allowed`] = r.extra?.allowed ?? null;
    if (r.fixed) fixed += 1;
    say(`${n} ${app.padEnd(15)} ${r.text}`);
  }
  const current = readFacts();
  const started = current[`${P}.started_at`];
  const min = started ? minutesSince(started) : null;
  say(`fixed ${fixed} of 10   clock: ${min === null ? "not started (run start.mjs)" : `${min} min since start.mjs`}`);
  if (!argv.includes("--record")) return;
  facts[`${P}.fixed_count`] = fixed;
  if (fixed === 10 && current[`${P}.minutes`] === undefined && started) {
    facts[`${P}.finished_at`] = new Date().toISOString();
    facts[`${P}.minutes`] = min;
  }
  writeFacts(facts);
  const m = readFacts()[`${P}.minutes`];
  say(`facts written: l23.3${m !== undefined ? ` (minutes ${m})` : ""}`);
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 23.3 results", "", `Written by run.mjs --record on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main(process.argv.slice(2));
