// toolkit/cluster.mjs: create or delete the kind cluster of one challenge.
// Node 24 ESM, no dependencies.
//
//   node toolkit/cluster.mjs create kc-c<N> [--nodes 1|3] [--image <ref>] [--config <file>]
//   node toolkit/cluster.mjs delete kc-c<N>
//
// Names: kc-c<N>, or kc-c<N>b for the second cluster of challenge 11 and lab 23.5.
// Nodes: three for kc-c1, kc-c11 and kc-c14, one for every other name, unless --nodes says.
// --image <ref> replaces the pinned node image on every node (kind create cluster --image).
// --config <file> uses your own kind config: the node image is set to the pinned one (or
// --image) on every node and relative extraMounts hostPath values are resolved against the
// folder of the file, so ./audit works from any working directory.
//
// create switches kubectl to kind-kc-c<N> and, for kc-c0 to kc-c5, applies the toolkit's
// LimitRange (toolkit/limitrange.yaml) in the namespace default.
// delete removes that one cluster and its context and nothing else: no images, no prune.
// It exits 0 when the cluster does not exist. Other kind clusters are never touched.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unguardedRun } from "./kube.js";
import { parseAll } from "./yaml.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

export const NODE_IMAGE = "kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5";
export const THREE_NODE_DEFAULT = new Set(["kc-c1", "kc-c11", "kc-c14"]);
export const NAME_PATTERN = /^kc-c\d+b?$/;

export const USAGE = [
  "usage: node toolkit/cluster.mjs create kc-c<N> [--nodes 1|3] [--image <ref>] [--config <file>]",
  "       node toolkit/cluster.mjs delete kc-c<N>",
].join("\n");

/** Parses the command line. Throws Error(message) on a bad argument. */
export function parseClusterArgs(argv) {
  const out = { command: null, name: null, nodes: null, image: null, config: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const flag = a.split("=")[0];
    const value = () => {
      const v = a.includes("=") ? a.slice(a.indexOf("=") + 1) : argv[++i];
      if (v === undefined || v === "") throw new Error(`${flag} needs a value`);
      return v;
    };
    if (flag === "--nodes") out.nodes = value();
    else if (flag === "--image") out.image = value();
    else if (flag === "--config") out.config = value();
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else if (out.command === null) out.command = a;
    else if (out.name === null) out.name = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  if (!["create", "delete"].includes(out.command)) throw new Error(out.command ? `unknown command ${out.command}` : "say create or delete");
  if (!out.name) throw new Error("the cluster name is missing (for example kc-c3)");
  if (!NAME_PATTERN.test(out.name)) throw new Error(`${out.name} is not a challenge cluster name: use kc-c<N> (or kc-c<N>b)`);
  if (out.command === "delete" && (out.nodes || out.image || out.config)) throw new Error("delete takes only the cluster name");
  if (out.nodes !== null) {
    if (!["1", "3"].includes(String(out.nodes))) throw new Error("--nodes must be 1 or 3");
    out.nodes = Number(out.nodes);
  }
  if (out.config && out.nodes) throw new Error("--config and --nodes do not go together: the config file sets the nodes");
  if (out.image && !/^[a-z0-9./_-]+(:[A-Za-z0-9._-]+)?(@sha256:[0-9a-f]{64})?$/.test(out.image)) throw new Error(`--image ${out.image} is not an image reference`);
  if (out.image && /:latest(@|$)/.test(out.image)) throw new Error("--image must name a version, never :latest");
  return out;
}

/** The node count without --nodes. */
export function defaultNodes(name) {
  return THREE_NODE_DEFAULT.has(name) ? 3 : 1;
}

/** True for kc-c0 to kc-c5, which get the toolkit's LimitRange. */
export function wantsLimitRange(name) {
  const m = name.match(/^kc-c(\d+)$/);
  return Boolean(m) && Number(m[1]) <= 5;
}

/** The short image name for the printed line: kindest/node:v1.37.0. */
export function imageLabel(ref) {
  return ref.split("@")[0];
}

/**
 * A kind config with the image set on every node and relative extraMounts hostPath values
 * made absolute against baseDir. Returns the config as JSON text (kind reads JSON as YAML).
 */
export function buildKindConfig(text, { image, baseDir }) {
  const docs = parseAll(text);
  if (docs.length !== 1) throw new Error(`a kind config has one document; this file has ${docs.length}`);
  const cfg = docs[0];
  if (!cfg || cfg.kind !== "Cluster") throw new Error("this is not a kind config (kind: Cluster is missing)");
  if (!Array.isArray(cfg.nodes) || cfg.nodes.length === 0) cfg.nodes = [{ role: "control-plane" }];
  for (const node of cfg.nodes) {
    node.image = image;
    for (const m of node.extraMounts ?? []) {
      if (typeof m.hostPath === "string" && !path.isAbsolute(m.hostPath)) m.hostPath = path.resolve(baseDir, m.hostPath);
    }
  }
  return `${JSON.stringify(cfg, null, 2)}\n`;
}

function relToCwd(p) {
  const r = path.relative(process.cwd(), p);
  return r && !r.startsWith("..") ? r : p;
}

function clusterExists(name) {
  const r = unguardedRun("kind", ["get", "clusters"]);
  if (r.code === 127) throw new Error("kind is not installed or not on the PATH: run node toolkit/check-setup.mjs");
  if (r.code !== 0) throw new Error(`kind get clusters failed: ${(r.stderr || r.stdout).trim()} (is Docker running?)`);
  return r.stdout.split("\n").map((s) => s.trim()).includes(name);
}

function say(line) {
  console.log(`cluster.mjs: ${line}`);
}

function fail(line, detail) {
  console.error(`cluster.mjs: ${line}`);
  if (detail) console.error(detail.trimEnd());
  return 1;
}

function create(args) {
  const { name } = args;
  const started = Date.now();
  if (clusterExists(name)) return fail(`${name} already exists. Delete it first: node toolkit/cluster.mjs delete ${name}`);
  const image = args.image ?? NODE_IMAGE;
  let configFile;
  let shownConfig;
  let tmpDir = null;
  if (args.config) {
    const src = path.resolve(args.config);
    if (!fs.existsSync(src)) return fail(`no file ${args.config}`);
    let text;
    try {
      text = buildKindConfig(fs.readFileSync(src, "utf8"), { image, baseDir: path.dirname(src) });
    } catch (err) {
      return fail(`cannot read ${args.config}: ${err.message}`);
    }
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
    configFile = path.join(tmpDir, "kind-config.json");
    fs.writeFileSync(configFile, text);
    shownConfig = relToCwd(src);
  } else {
    const nodes = args.nodes ?? defaultNodes(name);
    configFile = path.join(here, "kind", nodes === 3 ? "three-node.yaml" : "one-node.yaml");
    shownConfig = path.relative(root, configFile).split(path.sep).join("/");
  }
  say(`creating ${name} from ${shownConfig} (${imageLabel(image)})`);
  try {
    const kindArgs = ["create", "cluster", "--name", name, "--config", configFile, "--wait", "120s"];
    if (args.image) kindArgs.push("--image", args.image);
    const r = unguardedRun("kind", kindArgs);
    if (r.code !== 0) return fail(`kind create cluster failed (exit ${r.code}); its output:`, `${r.stdout}${r.stderr}`);
  } finally {
    if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  const ctx = `kind-${name}`;
  const use = unguardedRun("kubectl", ["config", "use-context", ctx]);
  if (use.code !== 0) return fail(`kubectl config use-context ${ctx} failed`, use.stderr);
  const wait = unguardedRun("kubectl", ["--context", ctx, "wait", "--for=condition=Ready", "nodes", "--all", "--timeout=180s"]);
  if (wait.code !== 0) return fail("the nodes did not become Ready within 180 s", wait.stderr || wait.stdout);
  const nodes = unguardedRun("kubectl", ["--context", ctx, "get", "nodes", "-o", "jsonpath={range .items[*]}{.metadata.name}{\"\\n\"}{end}"]);
  for (const n of nodes.stdout.split("\n").map((s) => s.trim()).filter(Boolean).sort()) say(`node ${n} is Ready`);
  say(`current context is now ${ctx}`);
  if (wantsLimitRange(name)) {
    const lr = unguardedRun("kubectl", ["--context", ctx, "apply", "-n", "default", "-f", path.join(here, "limitrange.yaml")]);
    if (lr.code !== 0) return fail("applying toolkit/limitrange.yaml failed", lr.stderr);
    say("LimitRange kc-defaults applied in namespace default");
  }
  say(`done in ${Math.round((Date.now() - started) / 1000)} s`);
  return 0;
}

function remove(args) {
  const { name } = args;
  if (!clusterExists(name)) {
    say(`no cluster ${name}, nothing to delete`);
    return 0;
  }
  say(`deleting ${name}`);
  const r = unguardedRun("kind", ["delete", "cluster", "--name", name]);
  if (r.code !== 0) return fail(`kind delete cluster failed (exit ${r.code}); its output:`, `${r.stdout}${r.stderr}`);
  say("done");
  return 0;
}

export function main(argv) {
  let args;
  try {
    args = parseClusterArgs(argv);
  } catch (err) {
    return fail(err.message, USAGE);
  }
  try {
    return args.command === "create" ? create(args) : remove(args);
  } catch (err) {
    return fail(err.message);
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

if (isMain()) process.exitCode = main(process.argv.slice(2));
