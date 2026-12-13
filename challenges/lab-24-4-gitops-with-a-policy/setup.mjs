// Lab 24.4: the starting point. Installs nothing: you install each tool yourself.
//
//   node challenges/lab-24-4-gitops-with-a-policy/setup.mjs
//
// The context guard first (kind-kc-c24 only). Prints the number of CRDs the fresh cluster has,
// so you can compare it after each tool, and writes .lab-start.json (in .gitignore).

import fs from "node:fs";
import path from "node:path";
import { guard, kubectlJson } from "../../toolkit/kube.js";
import { MODULE, here } from "./run.mjs";

guard(MODULE);
const crds = kubectlJson(["get", "crds"]).items;
console.log(`CRDs on the cluster now: ${crds.length}`);
const file = path.join(here, ".lab-start.json");
if (!fs.existsSync(file)) fs.writeFileSync(file, `${JSON.stringify({ started_at: new Date().toISOString() })}\n`);
console.log(`start time: ${JSON.parse(fs.readFileSync(file, "utf8")).started_at} (in .lab-start.json)`);
console.log("next: install Argo CD, Kyverno and Sealed Secrets, and read kubectl get crds after each");
