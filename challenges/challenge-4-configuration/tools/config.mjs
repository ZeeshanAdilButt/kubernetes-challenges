// Challenge 4: helpers the three parts share.

import { httpGet, kubectlJson, kubectlRun, portForward, waitFor } from "../../../toolkit/kube.js";
import { parseAll } from "../../../toolkit/yaml.js";

/** A name Kustomize made from `base` and a 10 character hash suffix. */
export const hashed = (base) => new RegExp(`^${base}-[a-z0-9]{10}$`);

/**
 * kubectl kustomize <dir> (local, no cluster). Resolves to { docs, text }; throws with
 * kubectl's message when the build fails.
 */
export function build(dir) {
  const r = kubectlRun(["kustomize", dir]);
  if (r.code === 127) throw new Error("kubectl is not on the PATH: node toolkit/check-setup.mjs");
  if (r.code !== 0) throw new Error(`kubectl kustomize ${dir} failed: ${(r.stderr || r.stdout).trim()}`);
  return { docs: parseAll(r.stdout), text: r.stdout };
}

export const find = (docs, kind, prefix) => docs.find((d) => d?.kind === kind && String(d.metadata?.name ?? "").startsWith(prefix));

/** The ConfigMap and Secret names a Deployment's Pod template refers to. */
export function referencedNames(deploy) {
  const spec = deploy?.spec?.template?.spec ?? {};
  const configMaps = new Set();
  const secrets = new Set();
  for (const c of [...(spec.containers ?? []), ...(spec.initContainers ?? [])]) {
    for (const e of c.env ?? []) {
      if (e.valueFrom?.configMapKeyRef?.name) configMaps.add(e.valueFrom.configMapKeyRef.name);
      if (e.valueFrom?.secretKeyRef?.name) secrets.add(e.valueFrom.secretKeyRef.name);
    }
    for (const e of c.envFrom ?? []) {
      if (e.configMapRef?.name) configMaps.add(e.configMapRef.name);
      if (e.secretRef?.name) secrets.add(e.secretRef.name);
    }
  }
  for (const v of spec.volumes ?? []) {
    if (v.configMap?.name) configMaps.add(v.configMap.name);
    if (v.secret?.secretName) secrets.add(v.secret.secretName);
  }
  return { configMaps: [...configMaps], secrets: [...secrets] };
}

/** The newest daftar-api Pod in a namespace that is Ready and not being deleted. */
export function newestReadyPod(namespace) {
  const pods = kubectlJson(["get", "pods", "-n", namespace, "-l", "app=daftar-api"]).items
    .filter((p) => !p.metadata.deletionTimestamp && (p.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True"))
    .sort((a, b) => String(b.metadata.creationTimestamp).localeCompare(String(a.metadata.creationTimestamp)));
  return pods[0]?.metadata?.name ?? null;
}

/** Waits until exactly `n` daftar-api Pods run in the namespace and none is being deleted. */
export async function waitForPods(namespace, n, timeoutMs = 120000) {
  await waitFor(() => {
    const pods = kubectlJson(["get", "pods", "-n", namespace, "-l", "app=daftar-api"]).items;
    return pods.length === n && pods.every((p) => !p.metadata.deletionTimestamp);
  }, timeoutMs, { intervalMs: 1000, message: `the old daftar-api Pods in ${namespace} did not go away within ${Math.round(timeoutMs / 1000)} s` });
}

/** Opens a port-forward to the newest ready Pod. Resolves to { url, stop(), get(path) }. */
export async function forwardTo(namespace) {
  const pod = newestReadyPod(namespace);
  if (!pod) throw new Error(`no Ready daftar-api Pod in ${namespace}: kubectl get pods -n ${namespace}`);
  const pf = await portForward(`pod/${pod}`, 8080, { namespace });
  return {
    pod,
    url: pf.url,
    stop: pf.stop,
    get: async (p) => (await httpGet(`${pf.url}${p}`, { timeoutMs: 5000 })).json,
  };
}

/** GET /config from the newest ready Pod, through a port-forward that is closed again. */
export async function readConfig(namespace) {
  const f = await forwardTo(namespace);
  try {
    return await f.get("/config");
  } finally {
    await f.stop();
  }
}
