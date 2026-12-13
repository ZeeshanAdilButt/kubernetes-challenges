// Lab 24.3: etcdutl.mjs, the fallback for a node whose etcd image has no etcdutl (challenge 17's).
//
//   node challenges/lab-24-3-back-up-and-restore-etcd/etcdutl.mjs <etcdutl args>
//
// Takes the same arguments as `kubectl exec -n kube-system etcd-kc-c24-control-plane -- etcdutl <args>`.
// It copies the files under /var/lib/etcd that the arguments name from kc-c24-control-plane
// to a temporary folder outside the repository, runs etcdutl from the etcd project's image
// with that folder mounted at /var/lib/etcd (so the paths stay the same), copies a restored
// --data-dir back into the node at the same path, and deletes the temporary folder.
// The snapshot never lands in the repository. The context guard runs first.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, docker, dockerRun, dockerExec, checkNodeContainer } from "../../toolkit/kube.js";

export const NODE = "kc-c24-control-plane";

/** Every /var/lib/etcd path an etcdutl argument list names (as a value or after =). */
export function etcdPathsIn(args) {
  const out = [];
  for (const a of args) {
    const v = a.includes("=") && a.startsWith("--") ? a.slice(a.indexOf("=") + 1) : a;
    if (v === "/var/lib/etcd" || v.startsWith("/var/lib/etcd/")) out.push(v);
  }
  return [...new Set(out)];
}

/** The --data-dir value of an etcdutl argument list, or null. */
export function dataDirIn(args) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--data-dir") return args[i + 1] ?? null;
    if (args[i].startsWith("--data-dir=")) return args[i].slice("--data-dir=".length);
  }
  return null;
}

export const ETCD_IMAGE = "gcr.io/etcd-development/etcd:v3.7.0";
export const FALLBACK_LINE = `etcdutl is not in the node's etcd image; using ${ETCD_IMAGE} (pulled once)`;

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");

function insideRepo(p) {
  const rel = path.relative(fs.realpathSync(repoRoot), fs.realpathSync(p));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

/**
 * Runs etcdutl from ETCD_IMAGE on copies of the node's files. Returns { code, stdout, stderr }.
 * The caller must have passed guard(24): the node container is checked like dockerExec does.
 */
export function fallbackEtcdutl(args, opts = {}) {
  checkNodeContainer(NODE);
  const log = opts.log ?? ((line) => console.log(line));
  log(FALLBACK_LINE);
  const isRestore = args.includes("snapshot") && args.includes("restore");
  const dataDir = dataDirIn(args);
  if (isRestore) {
    if (!dataDir || !dataDir.startsWith("/var/lib/etcd/")) return { code: 2, stdout: "", stderr: "etcdutl.mjs: snapshot restore needs --data-dir under /var/lib/etcd, as in the chapter\n" };
    if (dockerExec(NODE, ["test", "-e", dataDir], { allowFail: true }).code === 0) {
      return { code: 1, stdout: "", stderr: `etcdutl.mjs: ${dataDir} exists on the node. Run: docker exec ${NODE} rm -rf ${dataDir}, then restore again\n` };
    }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kc-c24-etcdutl-"));
  try {
    if (insideRepo(tmp)) throw new Error(`the temporary folder ${tmp} is inside the repository; set TMPDIR to a folder outside it`);
    for (const p of etcdPathsIn(args)) {
      if (p === dataDir || p === "/var/lib/etcd") continue;
      if (dockerExec(NODE, ["test", "-e", p], { allowFail: true }).code !== 0) continue; // etcdutl reports the missing file
      const local = path.join(tmp, path.relative("/var/lib/etcd", p));
      fs.mkdirSync(path.dirname(local), { recursive: true });
      docker(["cp", `${NODE}:${p}`, local]);
    }
    const run = ["run", "--rm"];
    // On Linux the files etcdutl writes would belong to root and could not be deleted afterwards.
    if (typeof process.getuid === "function") run.push("--user", `${process.getuid()}:${process.getgid()}`);
    run.push("-v", `${tmp}:/var/lib/etcd`, ETCD_IMAGE, "etcdutl", ...args);
    const r = dockerRun(run);
    if (r.code === 0 && isRestore) {
      const restored = path.join(tmp, path.relative("/var/lib/etcd", dataDir));
      docker(["cp", restored, `${NODE}:${dataDir}`]);
    }
    return { code: r.code, stdout: r.stdout, stderr: r.stderr };
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch (err) {
      console.error(`etcdutl.mjs: could not delete ${tmp} (${err.code ?? err.message}); delete it yourself, it holds a copy of etcd data`);
    }
  }
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  guard(24, { quiet: true });
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("usage: node challenges/lab-24-3-back-up-and-restore-etcd/etcdutl.mjs <etcdutl args>");
    process.exit(2);
  }
  const r = fallbackEtcdutl(args);
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exitCode = r.code;
}
