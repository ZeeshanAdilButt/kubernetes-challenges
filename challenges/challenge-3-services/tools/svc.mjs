// Challenge 3: helpers parts 1 and 2 share. Call guard("kc-c3") before any of them.

import { kubectl, kubectlJson, kubectlRun, waitFor } from "../../../toolkit/kube.js";
import { readYamlAll } from "../../../toolkit/yaml.js";

export const NS = "kapra";
export const BUSYBOX = "busybox:1.37.0";

/** The endpoints of a Service from its EndpointSlices: { ready, readyIps, allIps }. */
export function endpointsOf(service, namespace = NS) {
  const slices = kubectlJson(["get", "endpointslices", "-n", namespace, "-l", `kubernetes.io/service-name=${service}`]).items;
  const eps = slices.flatMap((s) => s.endpoints ?? []);
  const ready = eps.filter((e) => e.conditions?.ready === true);
  return {
    ready: ready.length,
    readyIps: ready.flatMap((e) => e.addresses ?? []),
    allIps: eps.flatMap((e) => e.addresses ?? []),
  };
}

/**
 * Runs one command in a throwaway busybox Pod, waits for it to finish, reads its log and
 * deletes the Pod. Resolves to { code, output }. The Pod carries kc.challenge=3.
 */
export async function runOnce(namespace, prefix, command, { timeoutMs = 180000 } = {}) {
  const pod = `${prefix}-${Math.random().toString(36).slice(2, 7)}`;
  kubectl(["run", pod, "-n", namespace, "--restart=Never", `--image=${BUSYBOX}`, "--labels=kc.challenge=3", "--command", "--", ...command]);
  try {
    const done = await waitFor(() => {
      const p = kubectlJson(["get", "pod", pod, "-n", namespace]);
      const t = p.status?.containerStatuses?.[0]?.state?.terminated;
      if (t) return { code: t.exitCode };
      if (p.status?.phase === "Succeeded") return { code: 0 };
      if (p.status?.phase === "Failed") return { code: 1 };
      return false;
    }, timeoutMs, { intervalMs: 1000, message: `the Pod ${pod} did not finish within ${Math.round(timeoutMs / 1000)} s (is ${BUSYBOX} pulled? kubectl describe pod ${pod} -n ${namespace})` });
    const logs = kubectlRun(["logs", pod, "-n", namespace]);
    return { code: done.code, output: `${logs.stdout}${logs.stderr}` };
  } finally {
    kubectlRun(["delete", "pod", pod, "-n", namespace, "--wait=false", "--ignore-not-found"]);
  }
}

/** The documents of a manifest file, or a clear error naming the file. */
export function docsOf(file) {
  try {
    return readYamlAll(file);
  } catch (err) {
    throw new Error(`${file} is not valid YAML: ${err.message}`);
  }
}

/** The Pod template labels of the Deployment in a file. */
export function templateLabels(file) {
  const d = docsOf(file).find((x) => x?.kind === "Deployment");
  return d?.spec?.template?.metadata?.labels ?? {};
}

/** Selector pairs (key=value) that the labels do not hold. */
export function unmatched(selector, labels) {
  return Object.entries(selector ?? {}).filter(([k, v]) => labels[k] !== v).map(([k, v]) => `${k}=${v}`);
}
