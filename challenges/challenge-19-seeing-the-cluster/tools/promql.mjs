// tools/promql.mjs: challenge 19, one named PromQL query to Prometheus's HTTP API (chapter 19.4).
//
//   node challenges/challenge-19-seeing-the-cluster/tools/promql.mjs peak|cpu|request
//
// Port-forwards svc/kps-prometheus (monitoring, port 9090) to a free local port, sends the query to
// /api/v1/query and prints the JSON reply as Prometheus sent it. Needs the full path of part 3
// (kube-prometheus-stack installed by install-stack.mjs).

import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { guard, portForward, httpGet } from "../../../toolkit/kube.js";

export const QUERIES = {
  peak: 'max_over_time(container_memory_working_set_bytes{namespace="kapra",container="daftar-api"}[1h])',
  cpu: 'rate(container_cpu_usage_seconds_total{namespace="kapra",container="daftar-api"}[5m])',
  request: 'kube_pod_container_resource_requests{namespace="kapra",container="daftar-api",resource="memory"}',
};

/** Sends one PromQL query through a port-forward and returns { status, body, json }. */
export async function promQuery(query) {
  const pf = await portForward("svc/kps-prometheus", 9090, { namespace: "monitoring" });
  try {
    const r = await httpGet(`${pf.url}/api/v1/query?query=${encodeURIComponent(query)}`, { timeoutMs: 10000 });
    return { status: r.status, body: r.body, json: r.json };
  } finally {
    await pf.stop();
  }
}

async function main() {
  guard(19, { quiet: true });
  const name = process.argv[2];
  if (!QUERIES[name]) {
    console.error(`usage: node challenges/challenge-19-seeing-the-cluster/tools/promql.mjs ${Object.keys(QUERIES).join("|")}`);
    process.exit(2);
  }
  let r;
  try {
    r = await promQuery(QUERIES[name]);
  } catch (err) {
    console.error(`promql.mjs: ${err.message}\n  is the stack installed? node challenges/challenge-19-seeing-the-cluster/part-3-metrics-and-right-sizing/install-stack.mjs`);
    process.exit(1);
  }
  console.log(r.body.trim());
  if (r.status !== 200) process.exit(1);
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) await main();
