// Challenge 11 part 2: does a cluster serve every apiVersion the files in app/ use?
//
//   node challenges/challenge-11-operations/part-2-upgrade-by-replacement/check-apis.mjs kind-kc-c11b
//
// It asks the cluster for `kubectl api-versions` and prints one line per document of every
// app/*.yaml: served, or NOT SERVED. Exit 1 when anything is not served.
// Facts: c11.p2.apis_checked_context, apis_checked_count, apis_not_served_count, apis_server_version.

import { guardContexts, kubectl } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { parseAll } from "../../../toolkit/yaml.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The context to check is the argument, so it is read first and handed to the guard at once.
const context = process.argv[2];
if (!context) {
  console.error("usage: node challenges/challenge-11-operations/part-2-upgrade-by-replacement/check-apis.mjs <context>   for example kind-kc-c11b");
  process.exit(1);
}
// Refuses any context that does not start with kind-kc-c11, and one that is not in the kubeconfig.
guardContexts(["kind-kc-c11", context], { require: [context], quiet: true });

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.join(here, "app");

const version = JSON.parse(kubectl(["version", "-o", "json"], { context }));
const server = version.serverVersion?.gitVersion ?? "unknown";
console.log(`context ${context}: server ${server}`);

const served = new Set(kubectl(["api-versions"], { context }).split("\n").map((s) => s.trim()).filter(Boolean));

const rows = [];
for (const name of fs.readdirSync(appDir).filter((f) => /\.ya?ml$/.test(f)).sort()) {
  for (const doc of parseAll(fs.readFileSync(path.join(appDir, name), "utf8"))) {
    if (!doc || typeof doc !== "object") continue;
    rows.push({ file: name, apiVersion: String(doc.apiVersion ?? "(none)"), kind: String(doc.kind ?? "(none)"), ok: served.has(String(doc.apiVersion)) });
  }
}

const wApi = Math.max(16, ...rows.map((r) => r.apiVersion.length + 1));
const wKind = Math.max(21, ...rows.map((r) => r.kind.length + 1));
for (const r of [...rows.filter((x) => x.ok), ...rows.filter((x) => !x.ok)]) {
  const state = (r.ok ? "served" : "NOT SERVED").padEnd(12);
  const line = `${state} ${r.apiVersion.padEnd(wApi)} ${r.kind.padEnd(wKind)} ${r.file}`;
  console.log(r.ok ? line : `${line}   see the Deprecated API Migration Guide`);
}

const notServed = rows.filter((r) => !r.ok).length;
writeFacts({
  "c11.p2.apis_checked_context": context,
  "c11.p2.apis_checked_count": rows.length,
  "c11.p2.apis_not_served_count": notServed,
  "c11.p2.apis_server_version": server,
});
process.exitCode = notServed > 0 ? 1 : 0;
