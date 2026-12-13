// toolkit/check-setup.mjs: checks the tools the challenges need and writes the c0.p1 facts.
// Node 24 ESM, no dependencies. Read only: it changes nothing on Docker or any cluster.
//
//   node toolkit/check-setup.mjs
//
// One line per check: the check, its status (ok, FAIL or info), the detail. Exit 1 on any FAIL.
// The 10 GB free disk margin is this toolkit's own choice, not a kind figure.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeFacts } from "./facts.js";
import { unguardedRun } from "./kube.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

export const DISK_OK_GB = 10;

function firstLine(s) {
  return String(s ?? "").trim().split("\n")[0];
}

function freeGb(statfs, dir) {
  const s = statfs(dir);
  return Math.round(((Number(s.bavail) * Number(s.bsize)) / 1e9) * 10) / 10;
}

/** statfs on the folder, or on the nearest parent this user may read. */
function freeGbNear(statfs, dir) {
  let d = dir;
  for (;;) {
    try {
      return { gb: freeGb(statfs, d), dir: d };
    } catch (err) {
      const up = path.dirname(d);
      if (up === d) throw err;
      d = up;
    }
  }
}

/**
 * Runs every check. `run(tool, args)` returns { code, stdout, stderr }; tests pass a fake.
 * Returns { lines: [{ status, label, detail }], facts }.
 */
export function runChecks({ run = unguardedRun, nodeVersion = process.versions.node, statfs = fs.statfsSync, exists = fs.existsSync, repoDir = root } = {}) {
  const lines = [];
  const add = (status, label, detail) => lines.push({ status, label, detail });
  const facts = {};

  const major = Number(String(nodeVersion).split(".")[0]);
  facts["c0.p1.node_major"] = major;
  add(major === 24 ? "ok" : "FAIL", "Node.js 24", major === 24 ? `v${nodeVersion}` : `found v${nodeVersion}; install Node.js 24`);

  const dv = run("docker", ["version", "--format", "{{.Server.Version}}"]);
  const dockerUp = dv.code === 0 && dv.stdout.trim() !== "";
  facts["c0.p1.docker_engine_version"] = dockerUp ? dv.stdout.trim() : null;
  add(dockerUp ? "ok" : "FAIL", "Docker engine reachable", dockerUp ? dv.stdout.trim() : `${dv.code === 127 ? "docker is not installed" : firstLine(dv.stderr) || "no answer"}; start Docker and run this again`);

  let cgroup = null;
  let memMb = null;
  let rootDir = null;
  if (dockerUp) {
    const cg = run("docker", ["info", "--format", "{{.CgroupVersion}}"]);
    cgroup = cg.code === 0 && /^\d+$/.test(cg.stdout.trim()) ? Number(cg.stdout.trim()) : null;
    const mem = run("docker", ["info", "--format", "{{.MemTotal}}"]);
    if (mem.code === 0 && /^\d+$/.test(mem.stdout.trim())) memMb = Math.round(Number(mem.stdout.trim()) / 1024 / 1024);
    const rd = run("docker", ["info", "--format", "{{.DockerRootDir}}"]);
    if (rd.code === 0 && rd.stdout.trim()) rootDir = rd.stdout.trim();
  }
  facts["c0.p1.cgroup_version"] = cgroup;
  if (cgroup === 2) add("ok", "Docker cgroup version 2", "2");
  else add("FAIL", "Docker cgroup version 2", `${dockerUp ? `found ${cgroup ?? "unknown"}` : "Docker is not reachable"}; use the Codespace path`);

  const kv = run("kind", ["version"]);
  const kindVersion = kv.code === 0 ? (kv.stdout.match(/v\d+\.\d+\.\d+/) ?? [null])[0] : null;
  facts["c0.p1.kind_version"] = kindVersion;
  if (kindVersion === "v0.33.0") add("ok", "kind v0.33.0", kindVersion);
  else add("FAIL", "kind v0.33.0", kindVersion ? `found ${kindVersion}; install v0.33.0` : "kind not found; install v0.33.0");

  const kc = run("kubectl", ["version", "--client", "-o", "json"]);
  let kubectlVersion = null;
  let minor = null;
  if (kc.code === 0) {
    try {
      const cv = JSON.parse(kc.stdout).clientVersion;
      kubectlVersion = cv.gitVersion ?? null;
      minor = Number(String(cv.minor).replace(/\D/g, ""));
    } catch {
      kubectlVersion = null;
    }
  }
  facts["c0.p1.kubectl_client_version"] = kubectlVersion;
  if (minor >= 36 && minor <= 38) add("ok", "kubectl 1.36 to 1.38", kubectlVersion);
  else add("FAIL", "kubectl 1.36 to 1.38", kubectlVersion ? `found ${kubectlVersion}; install v1.37.2` : "kubectl not found; install v1.37.2");

  facts["c0.p1.docker_mem_total_mb"] = memMb;
  add("info", "Memory Docker can use", memMb === null ? "unknown (Docker is not reachable)" : `${memMb} MB`);

  let disk = null;
  let diskNote = "";
  try {
    if (rootDir && exists(rootDir)) {
      disk = freeGbNear(statfs, rootDir).gb;
    } else {
      disk = freeGbNear(statfs, repoDir).gb;
      diskNote = rootDir ? ` (Docker's folder ${rootDir} is inside its VM; measured the disk of this repository)` : " (measured the disk of this repository)";
    }
  } catch {
    disk = null;
  }
  facts["c0.p1.disk_free_gb"] = disk;
  if (disk === null) add("info", "Free disk for Docker", "unknown");
  else if (disk >= DISK_OK_GB) add("ok", "Free disk for Docker", `${disk} GB free${diskNote}`);
  else add("info", "Free disk for Docker", `${disk} GB free${diskNote}; low disk can make kind create cluster fail`);

  const ctx = run("kubectl", ["config", "current-context"]);
  add("info", "Current kubectl context", ctx.code === 0 && ctx.stdout.trim() ? ctx.stdout.trim() : "none set");

  facts["c0.p1.failed_checks"] = lines.filter((l) => l.status === "FAIL").length;
  return { lines, facts };
}

// Columns: the check, its status, the detail (the order of the challenge 0 spec and chapter 2.3).
export function formatLine({ status, label, detail }) {
  return `${label.padEnd(30)} ${status.padEnd(6)} ${detail}`;
}

function main() {
  const { lines, facts } = runChecks();
  for (const l of lines) console.log(formatLine(l));
  writeFacts(facts);
  const failed = facts["c0.p1.failed_checks"];
  console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c0.p1.*); ${failed === 0 ? "no check failed" : `${failed} check${failed === 1 ? "" : "s"} failed`}`);
  return failed === 0 ? 0 : 1;
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) process.exitCode = main();
