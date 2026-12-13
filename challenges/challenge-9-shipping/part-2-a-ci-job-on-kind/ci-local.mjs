// ci-local.mjs: challenge 9 part 2, the workflow's own steps against kc-c9 on your laptop.
//
//   node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs
//
// Reads .github/workflows/challenge-9.yml at the root of your repository, job chart-on-kind.
// Each `uses:` step becomes a local check (your working copy, Node.js 24, Helm 4, a running
// kc-c9). Then it removes the Namespace daftar-ci, like a fresh runner, and runs every `run:`
// line in order with your shell, from the repository root, timing each one. It stops at the
// first failed step. Writes the c9.p2 facts and results.md; exits 1 when a step failed.
//
// The parser is small on purpose: steps start at `- uses:` or `- name:`, and `run:` is one line
// or a | or > block. GitHub expressions are not supported in run lines.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, kindRun, kubectl } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";

const here = path.dirname(fileURLToPath(import.meta.url));

/** The repository root: the first folder above this one that holds toolkit/kube.js. */
export function repoRoot(from = here) {
  let dir = from;
  for (;;) {
    if (fs.existsSync(path.join(dir, "toolkit", "kube.js"))) return dir;
    const up = path.dirname(dir);
    if (up === dir) throw new Error(`no toolkit/kube.js above ${from}: run this inside your kubernetes-challenges repository`);
    dir = up;
  }
}

export const WORKFLOW = path.join(".github", "workflows", "challenge-9.yml");

const indentOf = (l) => l.match(/^ */)[0].length;

/** A plain or quoted scalar after "key:", without its comment. */
export function scalar(raw) {
  const s = raw.trim();
  if (s.startsWith('"')) {
    const end = s.indexOf('"', 1);
    return end === -1 ? s.slice(1) : s.slice(1, end).replace(/\\"/g, '"');
  }
  if (s.startsWith("'")) {
    const end = s.indexOf("'", 1);
    return end === -1 ? s.slice(1) : s.slice(1, end);
  }
  return s.replace(/\s+#.*$/, "").trim();
}

/**
 * The steps of one job: [{ name, uses, run, with: {}, line }]. `run` is the command text
 * (block lines joined with newlines for |, spaces for >).
 */
export function parseSteps(text, job = "chart-on-kind") {
  const lines = String(text).split("\n").map((l) => l.replace(/\r$/, ""));
  const jobsAt = lines.findIndex((l) => /^jobs:\s*(#.*)?$/.test(l));
  if (jobsAt === -1) throw new Error("the workflow has no jobs: key");
  let jobAt = -1;
  for (let i = jobsAt + 1; i < lines.length; i += 1) {
    if (lines[i].trim() && indentOf(lines[i]) === 0) break;
    if (new RegExp(`^\\s+${job}:\\s*(#.*)?$`).test(lines[i])) { jobAt = i; break; }
  }
  if (jobAt === -1) throw new Error(`the workflow has no job ${job}`);
  const jobIndent = indentOf(lines[jobAt]);
  let stepsAt = -1;
  for (let i = jobAt + 1; i < lines.length; i += 1) {
    if (lines[i].trim() && indentOf(lines[i]) <= jobIndent) break;
    if (/^\s+steps:\s*(#.*)?$/.test(lines[i])) { stepsAt = i; break; }
  }
  if (stepsAt === -1) throw new Error(`job ${job} has no steps:`);

  const steps = [];
  let listIndent = -1;
  let cur = null;
  for (let i = stepsAt + 1; i < lines.length; i += 1) {
    const l = lines[i];
    if (!l.trim() || l.trim().startsWith("#")) continue;
    const ind = indentOf(l);
    if (listIndent === -1) listIndent = ind;
    if (ind < listIndent || (ind === listIndent && !l.trimStart().startsWith("- "))) break;
    let body;
    let keyIndent;
    if (ind === listIndent) {
      cur = { name: "", uses: "", run: "", with: {}, line: i + 1 };
      steps.push(cur);
      body = l.slice(ind + 2);
      keyIndent = ind + 2;
    } else {
      body = l.slice(ind);
      keyIndent = ind;
    }
    const m = body.match(/^([A-Za-z_-]+):\s?(.*)$/);
    if (!m || !cur) continue;
    const [, key, rest] = m;
    if (keyIndent !== listIndent + 2) continue;
    if (key === "with") {
      for (let j = i + 1; j < lines.length; j += 1) {
        const w = lines[j];
        if (!w.trim()) continue;
        if (indentOf(w) <= keyIndent) break;
        const wm = w.trim().match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if (wm) cur.with[wm[1]] = scalar(wm[2]);
        i = j;
      }
      continue;
    }
    if (key === "run" && /^[|>][-+]?\s*(#.*)?$/.test(rest.trim())) {
      const block = [];
      for (let j = i + 1; j < lines.length; j += 1) {
        const b = lines[j];
        if (b.trim() && indentOf(b) <= keyIndent) break;
        block.push(b);
        i = j;
      }
      while (block.length && !block[block.length - 1].trim()) block.pop();
      const min = Math.min(...block.filter((b) => b.trim()).map(indentOf));
      const texts = block.map((b) => (b.trim() ? b.slice(min) : ""));
      cur.run = rest.trim().startsWith(">") ? texts.filter(Boolean).join(" ") : texts.join("\n");
      continue;
    }
    if (key === "name") cur.name = scalar(rest);
    else if (key === "uses") cur.uses = scalar(rest);
    else if (key === "run") cur.run = scalar(rest);
  }
  return steps;
}

export const PINNED = /@[0-9a-f]{40}$/;

// ---------------------------------------------------------------------------

function isMain() {
  try {
    return fs.realpathSync(process.argv[1] ?? "") === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

/** Runs one line with the system shell from `cwd`, showing and keeping its output. */
function runLine(line, cwd) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(line, { shell: true, cwd, env: { ...process.env, HELM_KUBECONTEXT: "kind-kc-c9" }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => { out += d; process.stdout.write(d); });
    child.stderr.on("data", (d) => { out += d; process.stderr.write(d); });
    child.on("error", (err) => { out += `${err.message}\n`; });
    child.on("close", (code) => resolve({ code: code ?? 1, out, s: Math.round((Date.now() - started) / 100) / 10 }));
  });
}

async function main() {
  guard(9);
  const printed = [];
  const say = (l) => { console.log(l); printed.push(l); };
  const root = repoRoot();
  const facts = {};
  let failTail = "";

  const writeResults = () => {
    const out = ["# Results: challenge 9 part 2", "", `Your run of \`ci-local.mjs\` on ${new Date().toISOString().slice(0, 10)}.`, "", "```text", ...printed, "```", ""];
    if (failTail) out.push("The last lines of the failed step:", "", "```text", failTail, "```", "");
    fs.writeFileSync(path.join(here, "results.md"), out.join("\n"));
  };

  say("context kind-kc-c9: ok");
  const file = path.join(root, WORKFLOW);
  if (!fs.existsSync(file)) {
    say("no .github/workflows/challenge-9.yml: copy the workflow first (part 2, step 1)");
    process.exit(1);
  }
  const steps = parseSteps(fs.readFileSync(file, "utf8"));
  const uses = steps.filter((s) => s.uses);
  const runs = steps.filter((s) => s.run);
  for (const s of runs) {
    if (s.run.includes("${{")) {
      say(`ci-local cannot run GitHub expressions: keep run lines plain (step ${s.name || s.run.slice(0, 40)})`);
      process.exit(1);
    }
  }

  // The setup actions become local checks.
  for (const s of uses) {
    const action = s.uses.split("@")[0];
    let check = "not checked here";
    let ok = true;
    let why = "";
    if (action === "actions/checkout") {
      check = "your working copy";
    } else if (action === "actions/setup-node") {
      const r = spawnSync("node", ["--version"], { encoding: "utf8" });
      const v = (r.stdout ?? "").trim();
      ok = v.startsWith("v24");
      check = "node v24";
      why = `node --version printed ${v || "nothing"}`;
    } else if (action === "azure/setup-helm") {
      const r = helmRun(["version", "--short"]);
      const v = r.code === 0 ? r.stdout.trim() : "";
      ok = v.startsWith("v4");
      check = "helm v4";
      why = `helm version --short printed ${v || (r.stderr.trim() || "nothing")}`;
    } else if (action === "helm/kind-action") {
      const r = kindRun(["get", "clusters"]);
      ok = r.code === 0 && r.stdout.split(/\r?\n/).map((x) => x.trim()).includes("kc-c9");
      check = "kc-c9 running";
      why = "kind get clusters does not list kc-c9: node toolkit/cluster.mjs create kc-c9";
    }
    say(`skip  ${s.uses}  (local: ${check})`);
    if (!ok) {
      say(`local check for ${s.name || s.uses} failed: ${why}`);
      process.exit(1);
    }
  }
  facts["c9.p2.uses_count"] = uses.length;
  facts["c9.p2.uses_pinned_count"] = uses.filter((s) => PINNED.test(s.uses)).length;
  facts["c9.p2.kind_load_present"] = runs.some((s) => s.run.includes("kind load docker-image"));

  // A clean start, like a fresh runner.
  helmRun(["uninstall", "daftar-api", "-n", "daftar-ci", "--ignore-not-found", "--wait"]);
  kubectl(["delete", "namespace", "daftar-ci", "--ignore-not-found", "--wait=true"]);
  say("clean start: namespace daftar-ci removed");

  const stepS = {};
  let passed = 0;
  let failed = "";
  let phase = "";
  const started = Date.now();
  for (const [i, s] of runs.entries()) {
    const name = s.name || s.run.split("\n")[0].slice(0, 40);
    guard(9, { quiet: true }); // the context must still be kind-kc-c9 before every step
    const head = `step ${i + 1}/${runs.length}  ${name}`;
    say(head);
    const r = await runLine(s.run, root);
    stepS[name] = r.s;
    if (/^helm test\b/.test(s.run.trim())) phase = (r.out.match(/Phase:\s+(\w+)/) ?? [])[1] ?? "";
    if (r.code === 0) {
      passed += 1;
      say(`${head}  ok in ${r.s} s`);
    } else {
      failed = name;
      failTail = r.out.trimEnd().split(/\r?\n/).slice(-30).join("\n");
      say(`${head}  FAIL in ${r.s} s`);
      break;
    }
  }

  Object.assign(facts, {
    "c9.p2.run_steps_count": runs.length,
    "c9.p2.steps_passed": passed,
    "c9.p2.failed_step": failed,
    "c9.p2.total_s": Math.round((Date.now() - started) / 100) / 10,
    "c9.p2.step_s": stepS,
    "c9.p2.helm_test_phase": phase,
  });
  writeFacts(facts);
  say("facts written: c9.p2");
  writeResults();
  process.exit(failed ? 1 : 0);
}

if (isMain()) main();
