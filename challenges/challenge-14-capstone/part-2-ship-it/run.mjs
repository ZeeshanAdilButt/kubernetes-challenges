// Capstone part 2: a release under load, measured (terminal A).
//
//   node challenges/challenge-14-capstone/part-2-ship-it/run.mjs
//
// It checks the release kapra is deployed, starts the load through kapra-gateway (4 workers,
// one GET / every 200 ms each, about 20 requests a second), and waits for you to release the
// new version from a second terminal. It watches both Deployments until their templates have
// changed and both rollouts are complete, keeps the load 5 s more, waits until helm marks the
// new revision deployed, then runs helm test and checks that every web and api container runs
// by digest.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, helmRun, httpGet, kubectlAsync, serviceAddress, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../../toolkit/load.js";

guard(14);

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "kapra";
const lines = ["context guard: ok (kind-kc-c14)"];
const say = (l) => { console.log(l); lines.push(l); };
const facts = {};
const getJson = async (args) => JSON.parse(await kubectlAsync([...args, "-n", NS, "-o", "json"]));
const envVersion = (d) => (d.spec.template.spec.containers[0].env ?? []).find((e) => e.name === "VERSION")?.value ?? "?";

// 1. The release.
const st = helmRun(["status", "kapra", "-n", NS, "-o", "json"]);
if (st.code !== 0 || JSON.parse(st.stdout).info?.status !== "deployed") {
  console.error("the release kapra is not deployed: install the chart first (helm upgrade --install kapra ... --wait --timeout 5m)");
  process.exit(1);
}
const before = { web: await getJson(["get", "deployment", "daftar-web"]), api: await getJson(["get", "deployment", "daftar-api"]) };
say(`release kapra: deployed, revision ${JSON.parse(st.stdout).version}, web ${envVersion(before.web)}, api ${envVersion(before.api)}`);

// 2. The address.
const addr = await serviceAddress("kapra-gateway", { namespace: NS, kind: "gateway" });
await waitFor(async () => (await httpGet(`${addr.url}/`, { timeoutMs: 3000 })).status === 200, 60000, { message: "GET / through kapra-gateway did not answer 200 within 60 s" });

// 3. Load, and wait for a release.
say(`load running against ${addr.url}, 20 requests a second. Release the new version now from a second terminal.`);
const load = startLoad(`${addr.url}/`, { workers: 4, everyMs: 200, slowMs: 0, timeoutMs: 3000 });
const t0 = Date.now();
const tmpl = (d) => JSON.stringify(d.spec.template);
const changed = { web: false, api: false };
let tChange = null;
let tDone = null;

function complete(d) {
  const s = d.status ?? {};
  const want = d.spec.replicas ?? 1;
  return (s.observedGeneration ?? 0) >= d.metadata.generation && s.updatedReplicas === want && s.readyReplicas === want && s.availableReplicas === want && (s.replicas ?? 0) === want;
}

while (Date.now() - t0 < 600000) {
  await sleep(500);
  let web, api;
  try { [web, api] = await Promise.all([getJson(["get", "deployment", "daftar-web"]), getJson(["get", "deployment", "daftar-api"])]); } catch { continue; }
  if (!changed.web && tmpl(web) !== tmpl(before.web)) changed.web = true;
  if (!changed.api && tmpl(api) !== tmpl(before.api)) changed.api = true;
  if ((changed.web || changed.api) && tChange === null) tChange = Date.now();
  if (changed.web && changed.api && complete(web) && complete(api)) {
    const rs = await getJson(["get", "replicasets"]);
    const old = rs.items.filter((r) => ["daftar-web", "daftar-api"].includes(r.metadata.labels?.app) && (r.status?.replicas ?? 0) > 0);
    if (old.length === 2) { tDone = Date.now(); break; }
  }
}
if (tDone === null) {
  const c = await load.stop();
  console.error(tChange === null ? "no release arrived in 10 minutes: run the helm upgrade line in a second terminal" : `the rollout did not complete in 10 minutes (template changed: web ${changed.web ? "yes" : "no"}, api ${changed.api ? "yes" : "no"})`);
  console.error(summaryLine(c));
  process.exit(1);
}
say(`template changed: ${[changed.web && "web", changed.api && "api"].filter(Boolean).join(" and ")}`);
await sleep(5000);
const counts = await load.stop();
const rollout = Math.round((tDone - tChange) / 100) / 10;
say(summaryLine(counts));
say(`versions seen: ${Object.entries(counts.versions).map(([v, n]) => `${v} ${n}`).join(", ") || "none"}`);
say(`rollout took ${rollout} s`);

// 4. The chart test, and the images by digest.
// helm upgrade --wait marks the release deployed a few seconds after the rollout looks complete.
// Running helm test before that can leave the release stuck in pending-upgrade, so wait for it.
const startRevision = JSON.parse(st.stdout).version;
try {
  await waitFor(() => {
    const s = helmRun(["status", "kapra", "-n", NS, "-o", "json"]);
    if (s.code !== 0) return false;
    const j = JSON.parse(s.stdout);
    return j.info?.status === "deployed" && j.version > startRevision;
  }, 120000, { intervalMs: 2000, showError: false, message: "helm did not mark the new revision deployed within 120 s" });
} catch (err) {
  console.error(`${err.message}: wait for your helm upgrade command to return, then run this script's helm test line yourself (helm test kapra -n kapra)`);
  process.exit(1);
}
const test = helmRun(["test", "kapra", "-n", NS]);
const pods = (await getJson(["get", "pods"])).items.filter((p) => ["daftar-web", "daftar-api"].includes(p.metadata.labels?.app) && !p.metadata.deletionTimestamp);
const images = pods.flatMap((p) => p.spec.containers.map((c) => c.image));
const byDigest = images.length > 0 && images.every((i) => /@sha256:[0-9a-f]{64}$/.test(i));
const after = { web: await getJson(["get", "deployment", "daftar-web"]), api: await getJson(["get", "deployment", "daftar-api"]) };
const rev = JSON.parse(helmRun(["status", "kapra", "-n", NS, "-o", "json"]).stdout || "{}").version;
say(`helm test: ${test.code === 0 ? "passed" : "failed"}   images by digest: ${byDigest ? "yes" : "no"}`);


Object.assign(facts, {
  "c14.p2.total_requests": counts.total,
  "c14.p2.failed_requests": counts.failed,
  "c14.p2.refused_requests": counts.refused,
  "c14.p2.reset_requests": counts.reset,
  "c14.p2.timeout_requests": counts.timeout,
  "c14.p2.http5xx_requests": counts.http5xx,
  "c14.p2.versions_seen_count": Object.keys(counts.versions).length,
  "c14.p2.rollout_s": rollout,
  "c14.p2.helm_revision": rev,
  "c14.p2.api_image": after.api.spec.template.spec.containers[0].image,
  "c14.p2.web_image": after.web.spec.template.spec.containers[0].image,
  "c14.p2.images_by_digest": byDigest,
  "c14.p2.helm_test_passed": test.code === 0,
});
writeFacts(facts);
fs.writeFileSync(path.join(here, "results.md"), [
  "# Results: challenge 14 part 2",
  "",
  `Recorded on ${new Date().toISOString()}, context kind-kc-c14.`,
  "",
  "command: node challenges/challenge-14-capstone/part-2-ship-it/run.mjs",
  "output: |",
  ...lines.map((l) => `  ${l}`),
  `note: "${counts.failed} failed of ${counts.total} through a ${rollout} s rollout to revision ${rev}."`,
  "",
].join("\n"));
console.log("facts written: c14.p2");
