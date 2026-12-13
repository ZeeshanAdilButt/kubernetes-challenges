// Lab 23.5: move the traffic from kc-c23 (old, 1.36) to kc-c23b (new, 1.37).
//
//   node challenges/lab-23-5-drain-and-upgrade/move.mjs
//
// Challenge 11 part 2's run.mjs, for the namespace kapra and the contexts kind-kc-c23 and
// kind-kc-c23b (guardContexts first; both must exist). It also checks that the platform budget
// coredns exists in kube-system on kc-c23b.
// It reads both server versions, smoke-tests the new cluster with 200 requests, then sends the
// load through a small front on 127.0.0.1 to the old cluster, switches the front to the new one
// after 10 s and stops 10 s later. Every kubectl call names its context. Facts: l23.5.*.

import { guardContexts, kubectlJson, kubectlRun, serviceAddress, httpGet } from "../../toolkit/kube.js";
import { writeFacts } from "../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../toolkit/load.js";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { NEW, NS, OLD, here as labHere } from "./run.mjs";

guardContexts([OLD, NEW], { require: [OLD, NEW] });

const here = labHere;
const facts = {};
const minorOf = (v) => Number(String(v.minor ?? "").replace(/\D+$/, ""));
const isReady = (p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stop(message) {
  writeFacts(facts);
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Both clusters: versions, Ready Pods, addresses

const clusters = {};
for (const [label, context] of [["old", OLD], ["new", NEW]]) {
  const v = kubectlJson(["version"], { context });
  if (label === "old") {
    facts["l23.5.kubectl_client_version"] = v.clientVersion?.gitVersion ?? "unknown";
    facts["l23.5.kubectl_client_minor"] = minorOf(v.clientVersion ?? {});
  }
  facts[`l23.5.${label}_server_version`] = v.serverVersion?.gitVersion ?? "unknown";
  facts[`l23.5.${label}_server_minor`] = minorOf(v.serverVersion ?? {});
  const pods = kubectlJson(["get", "pods", "-n", NS, "-l", "app=daftar-api"], { context }).items.filter(isReady);
  if (pods.length !== 3) stop(`${context} does not have 3 Ready daftar-api Pods in kapra: apply the app and wait for the rollout`);
  const addr = await serviceAddress("daftar-api", { context, namespace: NS });
  clusters[label] = { context, url: addr.url, version: facts[`l23.5.${label}_server_version`] };
}
facts["l23.5.platform_budget_on_new"] = kubectlRun(["get", "pdb", "coredns", "-n", "kube-system"], { context: NEW }).code === 0;
console.log(`platform budget coredns on kc-c23b: ${facts["l23.5.platform_budget_on_new"] ? "yes" : "no: kubectl --context kind-kc-c23b apply -f upgrade/"}`);
console.log(`old kc-c23:  server ${clusters.old.version}   3 api Pods Ready   ${clusters.old.url}`);
console.log(`new kc-c23b: server ${clusters.new.version}   3 api Pods Ready   ${clusters.new.url}`);

// ---------------------------------------------------------------------------
// Smoke test of the new cluster, before any traffic goes there

let smokeFailed = 0;
for (let i = 0; i < 200; i += 1) {
  try {
    const r = await httpGet(`${clusters.new.url}/`, { timeoutMs: 3000 });
    if (r.status !== 200) smokeFailed += 1;
  } catch {
    smokeFailed += 1;
  }
}
facts["l23.5.smoke_requests"] = 200;
facts["l23.5.smoke_failed"] = smokeFailed;
console.log(`smoke test of the new cluster: 200 requests, failed ${smokeFailed}`);
if (smokeFailed > 0) stop("the new cluster failed the smoke test: do not move traffic");

// ---------------------------------------------------------------------------
// The front: a plain HTTP proxy that forwards each request on a new connection

let backend = "old";
const perBackend = { old: 0, new: 0 };
const front = http.createServer((req, res) => {
  const which = backend; // a request keeps the backend it started on
  perBackend[which] += 1;
  const upstream = new URL(req.url, clusters[which].url);
  const out = http.request(upstream, { method: req.method, agent: false, headers: { ...req.headers, host: upstream.host, connection: "close" } }, (r) => {
    res.writeHead(r.statusCode ?? 502, { ...r.headers, connection: "close" });
    r.pipe(res);
  });
  out.setTimeout(5000, () => out.destroy(new Error("upstream timeout")));
  out.on("error", (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { "content-type": "text/plain", connection: "close" });
      res.end(`front: ${which} backend failed: ${err.code ?? err.message}\n`);
    } else {
      res.destroy(err);
    }
  });
  req.pipe(out);
});
await new Promise((resolve) => front.listen(0, "127.0.0.1", resolve));
const frontUrl = `http://127.0.0.1:${front.address().port}`;
console.log(`front: ${frontUrl}  ->  old kc-c23`);

const load = startLoad(`${frontUrl}/`);
await sleep(10000);
backend = "new";
console.log("switch: front  ->  new kc-c23b");
await sleep(10000);
const counts = await load.stop();
await new Promise((resolve) => front.close(resolve));

const lines = [
  `old kc-c23:  server ${clusters.old.version}   3 api Pods Ready   ${clusters.old.url}`,
  `new kc-c23b: server ${clusters.new.version}   3 api Pods Ready   ${clusters.new.url}`,
  `smoke test of the new cluster: 200 requests, failed ${smokeFailed}`,
  `front: ${frontUrl}  ->  old kc-c23`,
  "switch: front  ->  new kc-c23b",
  summaryLine(counts, "move:"),
  `to old cluster ${perBackend.old}, to new cluster ${perBackend.new}`,
  "old cluster still running: delete it when you trust the new one",
];
for (const l of lines.slice(5)) console.log(l);

Object.assign(facts, {
  "l23.5.move_total_requests": counts.total,
  "l23.5.move_failed_requests": counts.failed,
  "l23.5.move_refused_requests": counts.refused,
  "l23.5.move_reset_requests": counts.reset,
  "l23.5.move_timeout_requests": counts.timeout,
  "l23.5.move_http5xx_requests": counts.http5xx,
  "l23.5.move_requests_old": perBackend.old,
  "l23.5.move_requests_new": perBackend.new,
});
writeFacts(facts);

const resultsFile = path.join(here, "results.md");
let text = fs.existsSync(resultsFile) && !/Not recorded yet/.test(fs.readFileSync(resultsFile, "utf8")) ? fs.readFileSync(resultsFile, "utf8") : "# Lab 23.5 results\n\nYour own run, not the reference run.\n";
const section = `## The move\n\n\`\`\`text\n${lines.join("\n")}\n\`\`\`\n`;
const re = /## The move\n[\s\S]*?(?=\n## |$)/;
text = re.test(text) ? text.replace(re, section.trimEnd()) : `${text.trimEnd()}\n\n${section}`;
fs.writeFileSync(resultsFile, `${text.trimEnd()}\n`);
console.log("facts written: node toolkit/facts.js l23.5");
