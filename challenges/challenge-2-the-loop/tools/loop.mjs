// Challenge 2: small helpers the three parts share. Call guard("kc-c2") before any of them.
// Everything runs in the namespace default, against the Deployment daftar-api.

import { guard, GuardError, kubectlJson, waitFor } from "../../../toolkit/kube.js";

export const DEPLOYMENT = "daftar-api";
export const SELECTOR = "app=daftar-api";
export const ESCAPED = "app=daftar-escaped";

export const isReady = (pod) => (pod.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
export const isTerminating = (pod) => Boolean(pod.metadata?.deletionTimestamp);

/** Pods for a label selector, terminating ones included. */
export function podsFor(selector = SELECTOR) {
  return kubectlJson(["get", "pods", "-l", selector]).items;
}

/** Ready Pods that are not being deleted. */
export function readyLive(pods) {
  return pods.filter((p) => !isTerminating(p) && isReady(p));
}

function ownedByDeployment(rs) {
  return (rs.metadata.ownerReferences ?? []).some((o) => o.kind === "Deployment" && o.name === DEPLOYMENT);
}

/** Every ReplicaSet the Deployment owns. */
export function ownedReplicaSets() {
  return kubectlJson(["get", "replicasets", "-l", SELECTOR]).items.filter(ownedByDeployment);
}

/** The Deployment's current ReplicaSet: owned by it, spec.replicas above 0 (the newest if two). */
export function currentReplicaSet() {
  const list = ownedReplicaSets().filter((rs) => (rs.spec?.replicas ?? 0) > 0);
  list.sort((a, b) => String(b.metadata.creationTimestamp).localeCompare(String(a.metadata.creationTimestamp)));
  return list[0] ?? null;
}

/**
 * Waits until exactly `n` Pods match app=daftar-api, are Ready and are not being deleted.
 * With { noTerminating: true }, also until no matching Pod is being deleted.
 */
export async function waitForMatching(n, { timeoutMs = 120000, noTerminating = false } = {}) {
  return waitFor(() => {
    const pods = podsFor();
    const live = pods.filter((p) => !isTerminating(p));
    if (live.length !== n || readyLive(pods).length !== n) return false;
    if (noTerminating && pods.some(isTerminating)) return false;
    return live;
  }, timeoutMs, { intervalMs: 1000, message: `${n} Ready Pods with ${SELECTOR} did not appear within ${Math.round(timeoutMs / 1000)} s (kubectl get pods --show-labels)` });
}

/** The events on one object with one reason (core v1 events, namespace default). */
export function eventsFor(kind, name, reason) {
  const sel = `involvedObject.kind=${kind},involvedObject.name=${name}${reason ? `,reason=${reason}` : ""}`;
  return kubectlJson(["get", "events", "--field-selector", sel]).items;
}

/** The time of an event in ms: lastTimestamp, else eventTime, series or first time. */
export function eventTimeMs(e) {
  const t = e.lastTimestamp ?? e.series?.lastObservedTime ?? e.eventTime ?? e.firstTimestamp ?? e.metadata?.creationTimestamp;
  const ms = Date.parse(t);
  return Number.isNaN(ms) ? 0 : ms;
}

/** The Pod name in "Created pod: x" or "Deleted pod: x" (also inside a combined event's message). */
export function podFromMessage(message) {
  const m = String(message ?? "").match(/(?:Created|Deleted) pod: (\S+)/);
  return m ? m[1] : null;
}

/**
 * For tests: the guard, with what to do when the cluster is gone.
 * Throws an Error with the guard lines and the create command.
 */
export function liveGuard() {
  try {
    guard("kc-c2", { quiet: true });
  } catch (err) {
    if (!(err instanceof GuardError)) throw err;
    throw new Error(`${err.message}\n  if kc-c2 is gone, create it again: node toolkit/cluster.mjs create kc-c2 (your facts are still in facts.json)`);
  }
}
