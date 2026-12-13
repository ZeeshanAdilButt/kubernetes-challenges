// challenges/challenge-10-debugging/common.mjs: what part 1 and part 2 share.
// Node 24 ESM, no dependencies. The pure helpers need no cluster; newestPod() and
// waitSettled() use kubectl through the toolkit, so the caller must call guard(10) first.

import fs from "node:fs";
import { kubectlJson, sleep } from "../../toolkit/kube.js";
import { readYamlAll } from "../../toolkit/yaml.js";

// ---------------------------------------------------------------------------
// The STATUS and READY columns, by the rule kubectl get pods uses (printPod)

/**
 * { status, ready, total, restarts, text } for one Pod, the way `kubectl get pods` prints it:
 * the phase, replaced by the Pod's reason, then by the last waiting or terminated reason of
 * the containers (read from the last container to the first), "Running" again when a
 * container still runs after one completed, and "Terminating" for a Pod being deleted.
 */
export function podStatus(pod) {
  const st = pod.status ?? {};
  let reason = st.reason || st.phase || "Unknown";
  let ready = 0;
  let restarts = 0;
  let hasRunning = false;
  const statuses = st.containerStatuses ?? [];
  const initStatuses = st.initContainerStatuses ?? [];
  let initializing = false;
  for (let i = 0; i < initStatuses.length; i += 1) {
    const c = initStatuses[i];
    restarts += c.restartCount ?? 0;
    const term = c.state?.terminated;
    if (term && term.exitCode === 0) continue;
    if (c.started && c.state?.running) continue; // a sidecar that runs
    initializing = true;
    if (term) reason = term.reason ? `Init:${term.reason}` : `Init:ExitCode:${term.exitCode}`;
    else if (c.state?.waiting?.reason && c.state.waiting.reason !== "PodInitializing") reason = `Init:${c.state.waiting.reason}`;
    else reason = `Init:${i}/${(pod.spec?.initContainers ?? []).length}`;
    break;
  }
  if (!initializing) {
    restarts = 0;
    for (let i = statuses.length - 1; i >= 0; i -= 1) {
      const c = statuses[i];
      restarts += c.restartCount ?? 0;
      const w = c.state?.waiting;
      const t = c.state?.terminated;
      if (w && w.reason) reason = w.reason;
      else if (t && t.reason) reason = t.reason;
      else if (t) reason = t.signal ? `Signal:${t.signal}` : `ExitCode:${t.exitCode}`;
      else if (c.ready && c.state?.running) {
        hasRunning = true;
        ready += 1;
      }
    }
    if (reason === "Completed" && hasRunning) {
      const readyCond = (st.conditions ?? []).some((x) => x.type === "Ready" && x.status === "True");
      reason = readyCond ? "Running" : "NotReady";
    }
  }
  if (pod.metadata?.deletionTimestamp) {
    if (st.reason === "NodeLost") reason = "Unknown";
    else if (!["Succeeded", "Failed"].includes(st.phase)) reason = "Terminating";
  }
  const total = (pod.spec?.containers ?? []).length;
  return { status: reason, ready, total, restarts, text: `${reason} ${ready}/${total}` };
}

/** The newest Pod (by creationTimestamp) of a label in a namespace, or null. */
export function newestPod(namespace, app) {
  const list = kubectlJson(["get", "pods", "-n", namespace, "-l", `app=${app}`]);
  const pods = [...(list.items ?? [])].sort((a, b) => String(a.metadata.creationTimestamp).localeCompare(String(b.metadata.creationTimestamp)) || String(a.metadata.name).localeCompare(String(b.metadata.name)));
  return pods.length ? pods[pods.length - 1] : null;
}

/** Every Pod of a label that is not being deleted. */
export function livePods(namespace, app) {
  const list = kubectlJson(["get", "pods", "-n", namespace, "-l", `app=${app}`]);
  return (list.items ?? []).filter((p) => !p.metadata.deletionTimestamp);
}

/**
 * Waits up to timeoutS for the newest Pod of the case to exist and settle: Running with every
 * container ready, or the same STATUS text for settleS seconds. Returns the last status text,
 * or "no Pod" when none appeared.
 */
export async function waitSettled(namespace, app, { timeoutS = 60, settleS = 10, pollMs = 2000 } = {}) {
  const deadline = Date.now() + timeoutS * 1000;
  let last = null;
  let since = Date.now();
  for (;;) {
    let text = "no Pod";
    try {
      const pod = newestPod(namespace, app);
      if (pod) {
        const s = podStatus(pod);
        text = s.text;
        if (s.status === "Running" && s.ready === s.total && s.total > 0) return text;
      }
    } catch {
      text = "no Pod";
    }
    if (text !== last) {
      last = text;
      since = Date.now();
    } else if (text !== "no Pod" && Date.now() - since >= settleS * 1000) {
      return text;
    }
    if (Date.now() + pollMs > deadline) return last;
    await sleep(pollMs);
  }
}

// ---------------------------------------------------------------------------
// Reading case files (tests and scripts)

/** Every document of a case file. */
export function readCase(file) {
  return readYamlAll(file);
}

/** The first document of a kind (and name, when given). */
export function findDoc(docs, kind, name) {
  return docs.find((d) => d && d.kind === kind && (name === undefined || d.metadata?.name === name)) ?? null;
}

/** The first container of a Deployment's Pod template. */
export function firstContainer(deploy) {
  return deploy?.spec?.template?.spec?.containers?.[0] ?? null;
}

/** Every container (init containers included) of every Pod template in the documents. */
export function allContainers(docs) {
  const out = [];
  for (const d of docs) {
    const spec = d?.spec?.template?.spec ?? (d?.kind === "Pod" ? d.spec : null);
    if (!spec) continue;
    for (const c of [...(spec.initContainers ?? []), ...(spec.containers ?? [])]) out.push({ doc: d, container: c });
  }
  return out;
}

// ---------------------------------------------------------------------------
// notes.md

/**
 * Checks notes.md: one section per case, each with Symptom:, Evidence: and Fix: lines of at
 * least 15 characters after the label, none holding TODO, and an Evidence line holding one
 * of the case's words (any case). Returns a list of problems (empty when all is well).
 */
export function checkNotes(text, words) {
  const problems = [];
  const sections = new Map();
  let current = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const h = raw.match(/^##\s+(\S.*?)\s*$/);
    if (h) {
      current = h[1];
      sections.set(current, []);
      continue;
    }
    if (current) sections.get(current).push(raw);
  }
  for (const [name, list] of Object.entries(words)) {
    const lines = sections.get(name);
    if (!lines) {
      problems.push(`notes.md: the heading "## ${name}" is missing`);
      continue;
    }
    for (const label of ["Symptom", "Evidence", "Fix"]) {
      const line = lines.find((l) => l.trim().startsWith(`${label}:`));
      if (!line) {
        problems.push(`notes.md, ${name}: no "${label}:" line`);
        continue;
      }
      const value = line.trim().slice(label.length + 1).trim();
      if (/TODO/.test(value)) problems.push(`notes.md, ${name}: the ${label} line still says TODO`);
      else if (value.length < 15) problems.push(`notes.md, ${name}: the ${label} line has fewer than 15 characters`);
      else if (label === "Evidence" && !list.some((w) => value.toLowerCase().includes(w.toLowerCase()))) {
        problems.push(`notes.md, ${name}: the Evidence line holds none of the words that prove this case (looked for ${list.map((w) => `"${w}"`).join(" or ")}); quote the line your own command printed`);
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// results.md

/** Writes results.md in the shape the replay canvas uses: command, output, note. */
export function writeResults(file, { title, command, lines, note }) {
  const out = [
    `# ${title}`,
    "",
    `Recorded by \`${command}\` on ${new Date().toISOString()}, context kind-kc-c10.`,
    "",
    `command: ${command}`,
    "output: |",
    ...lines.map((l) => `  ${l}`),
    `note: "${note.replace(/"/g, "'")}"`,
    "",
  ];
  fs.writeFileSync(file, out.join("\n"));
}

/** Pads case names so the columns line up. */
export function pad(s, n) {
  return String(s).padEnd(n);
}
