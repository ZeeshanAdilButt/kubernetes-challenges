// Challenge 11 part 2: move the traffic from kc-c11 (old) to kc-c11b (new).
//
//   node challenges/challenge-11-operations/part-2-upgrade-by-replacement/run.mjs
//
// It reads both server versions, smoke-tests the new cluster with 200 requests, then sends the
// load through a small front on 127.0.0.1 to the old cluster, switches the front to the new one
// after 10 s and stops 10 s later. Every kubectl call names its context. Facts: c11.p2.*.

import { guardContexts, kubectlJson, serviceAddress, httpGet } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { startLoad, summaryLine } from "../../../toolkit/load.js";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLD = "kind-kc-c11";
const NEW = "kind-kc-c11b";
guardContexts([OLD, NEW], { require: [OLD, NEW] });

const here = path.dirname(fileURLToPath(import.meta.url));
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
    facts["c11.p2.kubectl_client_version"] = v.clientVersion?.gitVersion ?? "unknown";
    facts["c11.p2.kubectl_client_minor"] = minorOf(v.clientVersion ?? {});
  }
  facts[`c11.p2.${label}_server_version`] = v.serverVersion?.gitVersion ?? "unknown";
  facts[`c11.p2.${label}_server_minor`] = minorOf(v.serverVersion ?? {});
  const pods = kubectlJson(["get", "pods", "-n", "default", "-l", "app=daftar-api"], { context }).items.filter(isReady);
  if (pods.length !== 3) stop(`${context} does not have 3 Ready daftar-api Pods: apply the app and wait for the rollout`);
  const addr = await serviceAddress("daftar-api", { context, namespace: "default" });
  clusters[label] = { context, url: addr.url, version: facts[`c11.p2.${label}_server_version`] };
}
console.log(`old kc-c11:  server ${clusters.old.version}   3 Pods Ready   ${clusters.old.url}`);
console.log(`new kc-c11b: server ${clusters.new.version}   3 Pods Ready   ${clusters.new.url}`);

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
facts["c11.p2.smoke_requests"] = 200;
facts["c11.p2.smoke_failed"] = smokeFailed;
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
console.log(`front: ${frontUrl}  ->  old kc-c11`);

const load = startLoad(`${frontUrl}/`);
await sleep(10000);
backend = "new";
console.log("switch: front  ->  new kc-c11b");
await sleep(10000);
const counts = await load.stop();
await new Promise((resolve) => front.close(resolve));

const lines = [
  `old kc-c11:  server ${clusters.old.version}   3 Pods Ready   ${clusters.old.url}`,
  `new kc-c11b: server ${clusters.new.version}   3 Pods Ready   ${clusters.new.url}`,
  `smoke test of the new cluster: 200 requests, failed ${smokeFailed}`,
  `front: ${frontUrl}  ->  old kc-c11`,
  "switch: front  ->  new kc-c11b",
  summaryLine(counts, "move:"),
  `to old cluster ${perBackend.old}, to new cluster ${perBackend.new}`,
  "old cluster still running: delete it when you trust the new one",
];
for (const l of lines.slice(5)) console.log(l);

Object.assign(facts, {
  "c11.p2.move_total_requests": counts.total,
  "c11.p2.move_failed_requests": counts.failed,
  "c11.p2.move_refused_requests": counts.refused,
  "c11.p2.move_reset_requests": counts.reset,
  "c11.p2.move_timeout_requests": counts.timeout,
  "c11.p2.move_http5xx_requests": counts.http5xx,
  "c11.p2.move_requests_old": perBackend.old,
  "c11.p2.move_requests_new": perBackend.new,
});
writeFacts(facts);

const resultsFile = path.join(here, "results.md");
let text = fs.existsSync(resultsFile) ? fs.readFileSync(resultsFile, "utf8") : "# Results: challenge 11 part 2\n";
const section = `## The move\n\n\`\`\`text\n${lines.join("\n")}\n\`\`\`\n`;
const re = /## The move\n[\s\S]*?(?=\n## |$)/;
text = re.test(text) ? text.replace(re, section.trimEnd()) : `${text.trimEnd()}\n\n${section}`;
fs.writeFileSync(resultsFile, `${text.trimEnd()}\n`);
console.log("facts written: c11.p2 (node toolkit/facts.js c11.p2)");
