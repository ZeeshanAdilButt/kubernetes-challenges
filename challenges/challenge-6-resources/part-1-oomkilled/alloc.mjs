// alloc.mjs: send the monthly export (GET /alloc?mb=<mb>) to the daftar-api Pod of kc-c6.
//
//   node challenges/challenge-6-resources/part-1-oomkilled/alloc.mjs 160
//
// It checks the context, finds the ready Pod with app=daftar-api, opens a port-forward to it,
// sends one request and prints whether the answer came back or the connection was cut.
// run.mjs imports sendAlloc() and readyPod() from here.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, portForward, httpGet, waitFor } from "../../../toolkit/kube.js";

/** The name of a ready Pod with app=<app> that is not being deleted. Waits up to timeoutMs. */
export async function readyPod(app, timeoutMs = 120000) {
  return waitFor(() => {
    const list = kubectlJson(["get", "pods", "-l", `app=${app}`]);
    const pod = list.items.find((p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"));
    return pod ? pod.metadata.name : null;
  }, timeoutMs, { intervalMs: 2000, message: `no ready Pod with app=${app} after ${Math.round(timeoutMs / 1000)} s` });
}

/**
 * GET /alloc?mb=<mb> on one Pod through a port-forward.
 * Resolves to { status } when an answer came back, or { cut: true, code } when the connection was cut.
 */
export async function sendAlloc(pod, mb) {
  const pf = await portForward(`pod/${pod}`, 8080);
  try {
    const r = await httpGet(`${pf.url}/alloc?mb=${mb}`, { timeoutMs: 30000 });
    return { status: r.status };
  } catch (err) {
    return { cut: true, code: err.code ?? err.message };
  } finally {
    await pf.stop();
  }
}

async function main(argv) {
  guard(6, { quiet: true });
  console.log("context kind-kc-c6: ok");
  const mb = Number(argv[0]);
  if (!Number.isInteger(mb) || mb < 1 || mb > 2048) {
    console.error("usage: node alloc.mjs <mb>   for example: node alloc.mjs 160");
    return 2;
  }
  const pod = await readyPod("daftar-api");
  console.log(`GET /alloc?mb=${mb} on ${pod}`);
  const r = await sendAlloc(pod, mb);
  console.log(r.cut ? "connection cut before an answer" : `answer ${r.status}`);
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
  process.exitCode = await main(process.argv.slice(2));
}
