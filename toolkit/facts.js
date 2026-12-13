// toolkit/facts.js: write and read facts.json at the repository root.
// Node 24 ESM, no dependencies.
//
// Facts are named c<N>.p<M>.<what> (challenges) or l<NN>.<M>.<what> (lab modules), with the
// unit in the name: c5.p3.failed_requests, c1.p2.recover_s, c0.p2.node_mem_mb.
//
//   import { writeFacts, readFacts } from "../../../toolkit/facts.js";
//   writeFacts({ "c5.p1.failed_requests": 12 });   // merges, keeps every other fact
//
//   node toolkit/facts.js c5.p1     prints every fact named c5.p1 or c5.p1.<...>, one per line
//   node toolkit/facts.js           prints every fact
//
// KC_FACTS_FILE points at another file (the tests use it).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export function factsPath() {
  return process.env.KC_FACTS_FILE ? path.resolve(process.env.KC_FACTS_FILE) : path.resolve(here, "..", "facts.json");
}

const NAME = /^(c\d+\.p\d+|l\d+\.\d+)\.[A-Za-z0-9_.-]+$/;

/** True when a fact name follows the course pattern. */
export function isFactName(name) {
  return NAME.test(name);
}

/** Every fact, or {} when facts.json does not exist yet. */
export function readFacts() {
  const file = factsPath();
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return {};
    throw err;
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`${file} is not valid JSON (${err.message}); fix or delete the broken line`);
  }
}

/** Merges two fact objects; values in `add` win, sorted by name so diffs stay small. */
export function mergeFacts(current, add) {
  const merged = { ...current };
  for (const [k, v] of Object.entries(add)) {
    if (v === undefined) delete merged[k];
    else merged[k] = v;
  }
  return Object.fromEntries(Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/**
 * Merges obj into facts.json and returns the full set. A value of undefined removes that fact.
 * Names must look like c<N>.p<M>.<what> or l<NN>.<M>.<what>.
 */
export function writeFacts(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("writeFacts(): pass an object such as { \"c5.p1.failed_requests\": 0 }");
  for (const k of Object.keys(obj)) {
    if (!isFactName(k)) throw new Error(`writeFacts(): ${k} is not a fact name (c<N>.p<M>.<what> or l<NN>.<M>.<what>)`);
  }
  const file = factsPath();
  const merged = mergeFacts(readFacts(), obj);
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(merged, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return merged;
}

/** The facts whose name is the prefix or starts with "<prefix>.". */
export function factsWithPrefix(facts, prefix) {
  if (!prefix) return { ...facts };
  const p = prefix.replace(/\.$/, "");
  return Object.fromEntries(Object.entries(facts).filter(([k]) => k === p || k.startsWith(`${p}.`)));
}

/** One line per fact: name = value (strings, arrays and objects as JSON). */
export function formatFacts(facts) {
  const entries = Object.entries(facts);
  const width = Math.max(0, ...entries.map(([k]) => k.length));
  return entries.map(([k, v]) => `${k.padEnd(width)} = ${typeof v === "number" || typeof v === "boolean" || v === null ? String(v) : JSON.stringify(v)}`).join("\n");
}

function main(argv) {
  const prefix = argv[0];
  if (prefix === "-h" || prefix === "--help") {
    console.log("usage: node toolkit/facts.js [prefix]   for example: node toolkit/facts.js c5.p1");
    return 0;
  }
  const shown = factsWithPrefix(readFacts(), prefix);
  if (Object.keys(shown).length === 0) {
    console.log(prefix ? `no facts named ${prefix}.* in facts.json yet` : "facts.json has no facts yet");
    return 1;
  }
  console.log(formatFacts(shown));
  return 0;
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
  process.exitCode = main(process.argv.slice(2));
}
