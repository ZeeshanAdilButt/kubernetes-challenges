// Lab 24.4: GitOps with a policy. Checks what Argo CD, Kyverno and Sealed Secrets do with your repository.
//
//   node challenges/lab-24-4-gitops-with-a-policy/run.mjs
//
// The context guard first (kind-kc-c24 only). Reads the three tools' versions; compares the
// Application's repoURL with your origin and its synced revision with origin/main; measures how
// fast self-heal puts back a hand scale (median of 3); checks the policy with server dry runs in
// kapra-shop and in a namespace l24-outside it makes and deletes, and restarts argocd-repo-server;
// checks daftar-debug and that daftar-db comes from a SealedSecret; scans the lab's tracked files
// for a plain Secret. It never reads a Secret's value. Writes the l24.4 facts and results.md.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlJson, kubectlRun, median, sleep, waitFor } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { parse, parseAll } from "../../toolkit/yaml.js";

export const LAB = "24.4";
export const MODULE = 24;
export const NS = "kapra-shop";
export const here = path.dirname(fileURLToPath(import.meta.url));
const P = `l${LAB}`;

/** The folder with the learner's files: this folder, or KC_LAB_DIR (used to check the reference). */
export function labDir() {
  return process.env.KC_LAB_DIR ? path.resolve(process.env.KC_LAB_DIR) : here;
}

/** A GitHub remote in the form Argo CD uses: https://github.com/<owner>/<repo>.git, or null. (Challenge 20's rule.) */
export function normalizeGitHubUrl(url) {
  if (typeof url !== "string") return null;
  const m = url.trim().match(/^(?:https?:\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com(?::\d+)?\/)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i);
  return m ? `https://github.com/${m[1]}/${m[2]}.git` : null;
}

/** The tag of an image reference, without a digest. */
export function imageTag(ref) {
  if (typeof ref !== "string" || !ref) return null;
  const noDigest = ref.split("@")[0];
  const slash = noDigest.lastIndexOf("/");
  const colon = noDigest.lastIndexOf(":");
  return colon > slash ? noDigest.slice(colon + 1) : null;
}

/** True when a YAML text holds a Secret document in clear (a SOPS file keeps a sops block). */
export function holdsPlainSecret(text) {
  try {
    return parseAll(text).some((d) => d && typeof d === "object" && d.kind === "Secret" && !d.sops);
  } catch {
    return /^kind:\s*["']?Secret["']?\s*$/m.test(text) && !/^sops:\s*$/m.test(text);
  }
}

function git(args, cwd) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return r.error ? { code: 127, stdout: "" } : { code: r.status ?? 1, stdout: r.stdout ?? "" };
}

/**
 * The files of the lab folder to scan: every file on disk (reference/ and .git left out) and
 * every file Git tracks there. Paths are relative to the folder.
 */
export function labFiles(dir = labDir()) {
  const out = new Set();
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (e.name !== "reference" && e.name !== ".git") walk(r); } else out.add(r);
    }
  };
  walk("");
  const inside = git(["rev-parse", "--is-inside-work-tree"], dir);
  if (inside.code === 0 && inside.stdout.trim() === "true") {
    for (const f of git(["ls-files", "-z", "--", "."], dir).stdout.split("\0").filter(Boolean)) if (!f.split("/").includes("reference")) out.add(f);
  }
  return [...out].sort();
}

/** The lab files that hold a plain Secret. */
export function plainSecretFiles(dir = labDir()) {
  return labFiles(dir).filter((f) => /\.ya?ml$/i.test(f) && fs.existsSync(path.join(dir, f)) && holdsPlainSecret(fs.readFileSync(path.join(dir, f), "utf8")));
}

/** The resources list of the shop overlay. */
export function overlayResources(dir = labDir()) {
  const k = parse(fs.readFileSync(path.join(dir, "gitops", "overlays", "shop", "kustomization.yaml"), "utf8")) ?? {};
  return k.resources ?? [];
}

function firstImage(ns, deploy) {
  const r = kubectlRun(["get", "deployment", deploy, "-n", ns, "-o", "jsonpath={.spec.template.spec.containers[0].image}"]);
  return r.code === 0 ? r.stdout.trim() : null;
}

const INSTALL = {
  argocd: "kubectl create namespace argocd && kubectl apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.1/manifests/install.yaml",
  kyverno: "kubectl create -f https://github.com/kyverno/kyverno/releases/download/v1.20.0/install.yaml",
  sealed: "kubectl apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml",
};

export async function main() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  guard(MODULE);
  const facts = {};

  // 1. The tools.
  const argo = firstImage("argocd", "argocd-server");
  const kyv = firstImage("kyverno", "kyverno-admission-controller");
  const sealed = firstImage("kube-system", "sealed-secrets-controller");
  for (const [img, key] of [[argo, "argocd"], [kyv, "kyverno"], [sealed, "sealed"]]) {
    if (!img) {
      say(`not installed yet: ${INSTALL[key]}`);
      process.exitCode = 1;
      return;
    }
  }
  facts[`${P}.argocd_version`] = imageTag(argo);
  facts[`${P}.kyverno_version`] = imageTag(kyv);
  facts[`${P}.sealed_secrets_version`] = imageTag(sealed);
  say(`tools: Argo CD ${facts[`${P}.argocd_version`]}, Kyverno ${facts[`${P}.kyverno_version`]}, Sealed Secrets ${facts[`${P}.sealed_secrets_version`]}`);

  // 2. The Application.
  const app0 = kubectlJson(["get", "application", "kapra-shop", "-n", "argocd"]);
  const origin = normalizeGitHubUrl(git(["remote", "get-url", "origin"], here).stdout.trim());
  facts[`${P}.repo_matches_origin`] = Boolean(origin) && normalizeGitHubUrl(app0.spec?.source?.repoURL) === origin;
  facts[`${P}.self_heal`] = app0.spec?.syncPolicy?.automated?.selfHeal === true;
  kubectl(["annotate", "application", "kapra-shop", "-n", "argocd", "argocd.argoproj.io/refresh=normal", "--overwrite"]);
  let app = app0;
  try {
    app = await waitFor(() => {
      const a = kubectlJson(["get", "application", "kapra-shop", "-n", "argocd"]);
      return a.status?.sync?.status === "Synced" && a.status?.health?.status === "Healthy" ? a : null;
    }, 240000, { intervalMs: 3000, showError: false });
  } catch {
    app = kubectlJson(["get", "application", "kapra-shop", "-n", "argocd"]);
    say(`the Application is ${app.status?.sync?.status ?? "?"} and ${app.status?.health?.status ?? "?"} after 240 s: ${app.status?.operationState?.message ?? ""}`);
  }
  facts[`${P}.app_synced`] = app.status?.sync?.status === "Synced";
  facts[`${P}.app_healthy`] = app.status?.health?.status === "Healthy";
  facts[`${P}.git_revision`] = String(app.status?.sync?.revision ?? "").slice(0, 7);
  const originMain = git(["rev-parse", "--short=7", "origin/main"], here).stdout.trim();
  facts[`${P}.revision_is_origin_main`] = Boolean(originMain) && facts[`${P}.git_revision`] === originMain;
  say(`application: repoURL is your origin ${facts[`${P}.repo_matches_origin`]}, ${app.status?.sync?.status}/${app.status?.health?.status} at ${facts[`${P}.git_revision`]} (origin/main ${originMain || "?"}), selfHeal ${facts[`${P}.self_heal`]}`);

  // 3. Drift.
  const times = [];
  for (let i = 0; i < 3 && facts[`${P}.self_heal`]; i += 1) {
    const t0 = Date.now();
    kubectl(["scale", "deployment", "daftar-api", "-n", NS, "--replicas=5"]);
    try {
      await waitFor(() => kubectlJson(["get", "deployment", "daftar-api", "-n", NS]).spec?.replicas === 2, 120000, { intervalMs: 500 });
      times.push((Date.now() - t0) / 1000);
    } catch {
      say("self-heal did not put the replicas back to 2 within 120 s");
      break;
    }
    await sleep(2000);
  }
  facts[`${P}.drift_revert_s`] = times.length === 3 ? Math.round(median(times) * 10) / 10 : null;
  say(`drift: a scale to 5 went back to 2 in ${facts[`${P}.drift_revert_s`] ?? "?"} s (median of ${times.length})`);

  // 4. The policy.
  const vp = kubectlJson(["get", "validatingpolicies.policies.kyverno.io", "require-requests-limits"]);
  facts[`${P}.policy_actions`] = (vp.spec?.validationActions ?? []).join(",");
  const dry = (ns) => kubectlRun(["run", "nolimits", "-n", ns, "--image=daftar-api:1.0.0", "--restart=Never", "--dry-run=server"]);
  const inShop = dry(NS);
  facts[`${P}.nolimits_refused_in_shop`] = inShop.code !== 0;
  facts[`${P}.refusal_message_seen`] = /Policy require-requests-limits failed/.test(inShop.stderr + inShop.stdout);
  kubectlRun(["create", "namespace", "l24-outside"]);
  try {
    facts[`${P}.outside_admitted`] = dry("l24-outside").code === 0;
  } finally {
    kubectlRun(["delete", "namespace", "l24-outside", "--ignore-not-found", "--wait=false"]);
  }
  kubectl(["rollout", "restart", "deployment/argocd-repo-server", "-n", "argocd"]);
  facts[`${P}.argocd_restart_ok`] = kubectlRun(["rollout", "status", "deployment/argocd-repo-server", "-n", "argocd", "--timeout=180s"]).code === 0;
  say(`policy: ${facts[`${P}.policy_actions`]}; a Pod with no limits refused in kapra-shop ${facts[`${P}.nolimits_refused_in_shop`]}${facts[`${P}.refusal_message_seen`] ? " (Policy require-requests-limits failed)" : ""}, admitted outside ${facts[`${P}.outside_admitted`]}; argocd-repo-server restarted ${facts[`${P}.argocd_restart_ok`]}`);

  // 5. Debug.
  const dbg = kubectlRun(["get", "deployment", "daftar-debug", "-n", NS, "-o", "json"]);
  let debugOk = false;
  if (dbg.code === 0) {
    const d = JSON.parse(dbg.stdout);
    const r = d.spec.template.spec.containers[0].resources ?? {};
    debugOk = (d.status?.readyReplicas ?? 0) === 1 && Boolean(r.requests?.cpu && r.requests?.memory && r.limits?.cpu && r.limits?.memory);
  }
  facts[`${P}.debug_ready_with_limits`] = debugOk;
  facts[`${P}.debug_in_app`] = (app.status?.resources ?? []).some((x) => x.kind === "Deployment" && x.name === "daftar-debug");
  say(`daftar-debug: ready with limits ${debugOk}, in the Application ${facts[`${P}.debug_in_app`]}`);

  // 6. The Secret.
  const sec = kubectlRun(["get", "secret", "daftar-db", "-n", NS, "-o", "jsonpath={.metadata.ownerReferences[*].kind}"]);
  facts[`${P}.secret_from_sealed`] = sec.code === 0 && sec.stdout.split(/\s+/).includes("SealedSecret");
  const plain = plainSecretFiles(here);
  facts[`${P}.plain_secrets_in_git`] = plain.length;
  say(`daftar-db from a SealedSecret: ${facts[`${P}.secret_from_sealed`]}; plain Secrets in Git: ${plain.length}${plain.length ? ` (${plain.join(", ")})` : ""}`);

  // 7. Time.
  try {
    const t = Date.parse(JSON.parse(fs.readFileSync(path.join(here, ".lab-start.json"), "utf8")).started_at);
    facts[`${P}.minutes`] = Math.round(((Date.now() - t) / 60000) * 10) / 10;
  } catch {
    facts[`${P}.minutes`] = null;
  }
  say(`minutes: ${facts[`${P}.minutes`] ?? "unknown (run setup.mjs first)"}`);
  writeFacts(facts);
  say("facts written: node toolkit/facts.js l24.4");
  fs.writeFileSync(path.join(here, "results.md"), ["# Lab 24.4 results", "", `Written by run.mjs on ${new Date().toISOString()}: your own run, not the reference run.`, "", "```text", ...lines, "```", ""].join("\n"));
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
