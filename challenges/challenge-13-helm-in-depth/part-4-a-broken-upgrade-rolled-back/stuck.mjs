// stuck.mjs: leaves the release daftar-api in pending-upgrade, the way a CI runner that is shut
// down mid-upgrade does.
//
//   node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/stuck.mjs
//
// It starts an upgrade that waits on a readiness path that never answers, waits until Helm
// has written the new revision as pending-upgrade, waits 5 s more, and kills Helm with
// SIGKILL, so Helm has no chance to clean up. Recover with helm rollback, as chapter 14.8 shows.

import { spawn } from "node:child_process";
import path from "node:path";
import { guard, kubectlJson, sleep } from "../../../toolkit/kube.js";
import { CHART, VALUES } from "../lib.mjs";

const context = guard(13);

const before = kubectlJson(["get", "secrets", "-n", "daftar", "-l", "owner=helm,name=daftar-api"]).items.map((s) => Number(s.metadata.labels?.version)).sort((a, b) => a - b).at(-1) ?? 0;
console.log(`newest revision before: ${before}`);
// Only revisions newer than `before` count: an old pending-upgrade revision from an earlier stuck run stays in the history.
const pending = () => kubectlJson(["get", "secrets", "-n", "daftar", "-l", "owner=helm,name=daftar-api,status=pending-upgrade"]).items
  .filter((s) => Number(s.metadata.labels?.version) > before);

const child = spawn(process.env.KC_HELM || "helm", [
  "--kube-context", context,
  "upgrade", "daftar-api", CHART, "-n", "daftar", "-f", path.join(VALUES, "dev.yaml"),
  "--set", "probes.readiness.path=/never-ready", "--wait", "--timeout", "5m",
], { stdio: ["ignore", "pipe", "pipe"] });
let exited = false;
child.on("exit", () => { exited = true; });

const deadline = Date.now() + 60000;
let found = null;
while (Date.now() < deadline) {
  if (exited) {
    console.error("helm finished before it could be stopped: run stuck.mjs again");
    process.exit(1);
  }
  const p = pending();
  if (p.length) { found = p[0]; break; }
  await sleep(1000);
}
if (!found) {
  child.kill("SIGKILL");
  console.error("no pending revision appeared in 60 s");
  process.exit(1);
}
await sleep(5000);
if (exited) {
  console.error("helm finished before it could be stopped: run stuck.mjs again");
  process.exit(1);
}
child.kill("SIGKILL");
const rev = found.metadata.labels.version;
console.log(`stopped helm with SIGKILL while revision ${rev} was pending-upgrade`);
await sleep(1000);
const again = kubectlJson(["get", "secret", found.metadata.name, "-n", "daftar"]);
console.log(`revision ${rev} status label now: ${again.metadata.labels?.status}`);
process.exit(0);
