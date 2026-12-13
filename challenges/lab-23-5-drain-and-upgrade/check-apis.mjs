// Lab 23.5: does a cluster serve every apiVersion the files in app/ and upgrade/ use?
//
//   node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs kind-kc-c23b
//
// guardContexts first: the context must start with kind-kc-c23 and exist in the kubeconfig.
// It asks the cluster for kubectl api-versions and prints one line per document: served, or
// NOT SERVED. Exit 1 when anything is not served. Applies nothing.
// Facts: l23.5.apis_checked_context, apis_checked_count, apis_not_served_count, apis_server_version.

import fs from "node:fs";
import path from "node:path";
import { guardContexts, kubectl } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import { OLD, here } from "./run.mjs";

const context = process.argv[2];
if (!context) {
  console.error("usage: node challenges/lab-23-5-drain-and-upgrade/check-apis.mjs <context>   for example kind-kc-c23b");
  process.exit(1);
}
guardContexts([OLD, context], { require: [context], quiet: true });

/** Every document of app/*.yaml and upgrade/*.yaml, with the file name (upgrade/ files with the folder). */
export function documents(dir = here) {
  const rows = [];
  for (const folder of ["app", "upgrade"]) {
    const d = path.join(dir, folder);
    for (const name of fs.readdirSync(d).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      for (const doc of parseAll(fs.readFileSync(path.join(d, name), "utf8"))) {
        if (!doc || typeof doc !== "object") continue;
        rows.push({ file: folder === "app" ? name : `upgrade/${name}`, apiVersion: String(doc.apiVersion ?? "(none)"), kind: String(doc.kind ?? "(none)") });
      }
    }
  }
  return rows;
}

const version = JSON.parse(kubectl(["version", "-o", "json"], { context }));
const server = version.serverVersion?.gitVersion ?? "unknown";
console.log(`context ${context}: server ${server}`);
const served = new Set(kubectl(["api-versions"], { context }).split("\n").map((s) => s.trim()).filter(Boolean));

const rows = documents().map((r) => ({ ...r, ok: served.has(r.apiVersion) }));
const wApi = Math.max(16, ...rows.map((r) => r.apiVersion.length + 1));
const wKind = Math.max(21, ...rows.map((r) => r.kind.length + 1));
for (const r of [...rows.filter((x) => x.ok), ...rows.filter((x) => !x.ok)]) {
  const line = `${(r.ok ? "served" : "NOT SERVED").padEnd(12)} ${r.apiVersion.padEnd(wApi)} ${r.kind.padEnd(wKind)} ${r.file}`;
  console.log(r.ok ? line : `${line}   see the Deprecated API Migration Guide`);
}
const notServed = rows.filter((r) => !r.ok).length;
writeFacts({
  "l23.5.apis_checked_context": context,
  "l23.5.apis_checked_count": rows.length,
  "l23.5.apis_not_served_count": notServed,
  "l23.5.apis_server_version": server,
});
process.exitCode = notServed > 0 ? 1 : 0;
