// run.mjs: challenge 18 part 3. Reads seccomp and AppArmor from inside containers, the node's
// kernel, and (optional) installs Falco, looks for the terminal shell alert and removes Falco.
//
//   node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs                  measure
//   node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-skip     record the skip
//   node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-install  install Falco, wait
//   node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-check    find the alert, uninstall
//
// Falco's probe loads into the kernel of your Docker host (on Linux: your own kernel).
// Every path that installed Falco and does not leave it ready for --falco-check runs
// `helm uninstall falco --namespace falco` in a finally block; --falco-check always uninstalls.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, dockerExec, helmRun, kubectl, kubectlJson, kubectlRun, sleep } from "../../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../../toolkit/facts.js";

guard(18);

const here = path.dirname(fileURLToPath(import.meta.url));
const NODE = "kc-c18-control-plane";
const NS = "c18";
const ALERT = "A shell was spawned in a container with an attached terminal";
const CHART = ["falcosecurity/falco", "--version", "9.2.2"];
const UNINSTALL = ["uninstall", "falco", "--namespace", "falco"];

function stop(message) {
  console.error(`run.mjs: ${message}`);
  process.exit(1);
}

const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n) : String(s));

function podJson(name) {
  const r = kubectlRun(["get", "pod", name, "-n", NS, "-o", "json"]);
  return r.code === 0 ? JSON.parse(r.stdout) : null;
}

const isReady = (pod) => (pod?.status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");

function uninstallFalco() {
  const r = helmRun(UNINSTALL);
  const ok = r.code === 0 || /not found/i.test(r.stderr);
  console.log(ok ? "Falco uninstalled" : `helm uninstall failed: run helm uninstall falco --namespace falco (${r.stderr.trim()})`);
  return ok;
}

// ---------------------------------------------------------------------------

async function measure() {
  // 1. runtime-check must be Ready.
  const pod = podJson("runtime-check");
  if (!isReady(pod)) stop("apply hardened.yaml first");

  // 2. The seccomp mode of the container's first process, and the profile asked for.
  const line = kubectl(["exec", "-n", NS, "runtime-check", "--", "grep", "^Seccomp:", "/proc/1/status"]);
  const mode = Number((line.match(/Seccomp:\s*(\d+)/) ?? [])[1]);
  if (Number.isNaN(mode)) stop(`could not read the Seccomp line: ${line}`);
  const profileType = pod.spec?.securityContext?.seccompProfile?.type ?? pod.spec?.containers?.[0]?.securityContext?.seccompProfile?.type ?? "unset";

  // 3. AppArmor in the node's kernel.
  const aa = dockerExec(NODE, ["cat", "/sys/module/apparmor/parameters/enabled"], { allowFail: true });
  const aaValue = aa.code === 0 ? aa.stdout.trim() : "";
  const apparmorEnabled = aaValue === "Y" || aaValue === "N" ? aaValue : "missing";

  // 4. The Pod that asks for AppArmor by name.
  if (!podJson("apparmor-check")) kubectl(["apply", "-f", path.join(here, "apparmor-check.yaml")]);
  let check = null;
  const deadline = Date.now() + 60000;
  for (;;) {
    check = podJson("apparmor-check");
    const waiting = check?.status?.containerStatuses?.[0]?.state?.waiting;
    if (isReady(check) || check?.status?.phase === "Failed" || /apparmor/i.test(`${check?.status?.message ?? ""} ${waiting?.message ?? ""}`)) break;
    if (Date.now() > deadline) break;
    await sleep(2000);
  }
  let outcome;
  let detail;
  if (isReady(check)) {
    detail = kubectl(["exec", "-n", NS, "apparmor-check", "--", "cat", "/proc/1/attr/current"]).trim();
    outcome = detail.endsWith("(enforce)") ? "enforced" : "other";
  } else {
    const cs = check?.status?.containerStatuses?.[0]?.state ?? {};
    const events = kubectlRun(["get", "events", "-n", NS, "--field-selector", "involvedObject.name=apparmor-check", "-o", "json"]);
    const eventText = events.code === 0 ? JSON.parse(events.stdout).items.map((e) => `${e.reason}: ${e.message}`).join("; ") : "";
    const parts = [check?.status?.reason, check?.status?.message, cs.waiting?.reason, cs.waiting?.message, eventText].filter(Boolean);
    detail = parts.join(" | ") || `phase ${check?.status?.phase ?? "unknown"} after 60 s`;
    // Two different refusals. The kubelet refuses at admission (phase Failed, reason AppArmor, no container status):
    // "not-admitted". On a host kernel with AppArmor the kubelet admits the Pod, then containerd inside the kind node
    // cannot apply a profile and the container fails to start (CreateContainerError, "apparmor is not supported"):
    // "admitted-but-runtime-refused".
    const runtimeRefused = /CreateContainerError|RunContainerError/.test(cs.waiting?.reason ?? "") || /apparmor is not supported/i.test(detail);
    if (/apparmor/i.test(detail)) outcome = runtimeRefused ? "admitted-but-runtime-refused" : "not-admitted";
    else outcome = "other";
  }

  // 5. The kernel under Docker.
  const kernel = dockerExec(NODE, ["uname", "-r"]).stdout.trim();
  const [maj, min] = (kernel.match(/^(\d+)\.(\d+)/) ?? []).slice(1).map(Number);
  const atLeast58 = maj > 5 || (maj === 5 && min >= 8);

  console.log(`seccomp mode:      ${mode}   (${profileType})`);
  console.log(`AppArmor on node:  ${apparmorEnabled}`);
  console.log(`apparmor-check:    ${outcome}   ${clip(detail, 120)}`);
  console.log(`kernel:            ${kernel}   at least 5.8: ${atLeast58 ? "yes" : "no"}`);

  writeFacts({
    "c18.p3.seccomp_mode": mode,
    "c18.p3.seccomp_profile_type": profileType,
    "c18.p3.apparmor_enabled": apparmorEnabled,
    "c18.p3.apparmor_outcome": outcome,
    "c18.p3.apparmor_detail": clip(detail, 300),
    "c18.p3.kernel": kernel,
    "c18.p3.kernel_at_least_5_8": Boolean(atLeast58),
  });
  console.log("facts: c18.p3 written. Next: --falco-skip, or --falco-install");
}

function falcoSkip() {
  // A Falco left over from an earlier --falco-install is removed, so a skip never leaves the probe loaded.
  if (helmRun(["status", "falco", "--namespace", "falco"]).code === 0) uninstallFalco();
  writeFacts({
    "c18.p3.falco_tried": false,
    "c18.p3.falco_ready": false,
    "c18.p3.falco_alert_seen": false,
    "c18.p3.falco_error": "skipped",
  });
  console.log("Falco:             skipped (facts written)");
}

/** The first failing Falco Pod's reason and the last 20 lines of its driver loader or falco log. */
function falcoError() {
  const r = kubectlRun(["get", "pods", "-n", "falco", "-l", "app.kubernetes.io/name=falco", "-o", "json"]);
  if (r.code !== 0) return "no Falco Pod found";
  const pods = JSON.parse(r.stdout).items;
  const pod = pods.find((p) => !isReady(p)) ?? pods[0];
  if (!pod) return "no Falco Pod found";
  const statuses = [...(pod.status?.initContainerStatuses ?? []), ...(pod.status?.containerStatuses ?? [])];
  const reasons = statuses.map((s) => {
    const st = s.state?.waiting ?? s.state?.terminated ?? s.lastState?.terminated;
    return st?.reason ? `${s.name}: ${st.reason}${st.message ? ` ${st.message}` : ""}` : "";
  }).filter(Boolean);
  const reason = clip(reasons.join("; ") || `phase ${pod.status?.phase ?? "unknown"}`, 300);
  const names = [...(pod.spec?.initContainers ?? []), ...(pod.spec?.containers ?? [])].map((c) => c.name);
  const container = names.includes("falco-driver-loader") ? "falco-driver-loader" : "falco";
  const logs = kubectlRun(["logs", pod.metadata.name, "-n", "falco", "-c", container, "--tail=20"]);
  return `${reason}\n${container} log:\n${(logs.stdout || logs.stderr).trim()}`;
}

async function falcoInstall() {
  let interrupted = false;
  const onInt = () => { interrupted = true; };
  process.on("SIGINT", onInt);
  let keep = false;
  let error = "";
  try {
    const add = helmRun(["repo", "add", "falcosecurity", "https://falcosecurity.github.io/charts"]);
    if (add.code !== 0 && !/already exists/i.test(add.stderr)) throw new Error(`helm repo add failed: ${add.stderr.trim()}`);
    const up = helmRun(["repo", "update", "falcosecurity"]);
    if (up.code !== 0) throw new Error(`helm repo update failed: ${up.stderr.trim()}`);
    console.log("installing Falco chart 9.2.2 (driver.kind=modern_ebpf, tty=true), waiting up to 300 s");
    const inst = helmRun(["install", "falco", ...CHART, "--namespace", "falco", "--create-namespace", "--set", "driver.kind=modern_ebpf", "--set", "tty=true"]);
    if (inst.code !== 0) {
      error = clip(`helm install failed: ${inst.stderr.trim()}`, 300);
    } else {
      const rollout = kubectlRun(["rollout", "status", "daemonset/falco", "-n", "falco", "--timeout=300s"]);
      if (rollout.code === 0 && !interrupted) keep = true;
      else error = interrupted ? "interrupted before Falco was ready" : falcoError();
    }
  } catch (err) {
    error = clip(err.message, 300);
  } finally {
    if (!keep) {
      uninstallFalco();
      writeFacts({ "c18.p3.falco_tried": true, "c18.p3.falco_ready": false, "c18.p3.falco_error": error });
      console.log("Falco:             tried, ready no");
      console.log(`error:             ${error.split("\n")[0]}`);
      console.log("facts written: write this error in findings.md, line 6");
    }
    process.off("SIGINT", onInt);
  }
  if (keep) {
    writeFacts({ "c18.p3.falco_tried": true, "c18.p3.falco_ready": true, "c18.p3.falco_error": "" });
    console.log("Falco:             tried, ready yes");
    console.log("now run: kubectl exec -it -n c18 runtime-check -- sh, type exit, then run --falco-check");
  }
}

const alertLines = (text) => text.split("\n").filter((l) => l.includes(ALERT) && l.includes("runtime-check"));
const podLines = (text) => text.split("\n").filter((l) => l.includes("runtime-check"));

async function falcoCheck() {
  if (readFacts()["c18.p3.falco_ready"] !== true) stop("run --falco-install first, or --falco-skip");
  const LOGS = ["logs", "-n", "falco", "-l", "app.kubernetes.io/name=falco", "-c", "falco", "--tail=500"];
  const facts = { "c18.p3.falco_alert_seen": false, "c18.p3.falco_alert": "", "c18.p3.alert_without_tty": false };
  try {
    const first = kubectlRun(LOGS).stdout;
    const alerts = alertLines(first);
    facts["c18.p3.falco_alert_seen"] = alerts.length > 0;
    facts["c18.p3.falco_alert"] = clip(alerts[0] ?? "", 400);
    const before = new Set(podLines(first));
    kubectlRun(["exec", "-n", NS, "runtime-check", "--", "sh", "-c", "true"]);
    await sleep(5000);
    const fresh = podLines(kubectlRun(LOGS).stdout).filter((l) => !before.has(l));
    facts["c18.p3.alert_without_tty"] = fresh.length > 0;
    console.log(`alert:             ${alerts[0] ? clip(alerts[0], 200) : "none found"}`);
    console.log(`without a terminal: ${fresh.length ? "an alert appeared" : "no alert"}`);
  } finally {
    facts["c18.p3.falco_uninstalled"] = uninstallFalco();
    writeFacts(facts);
  }
  if (!facts["c18.p3.falco_alert_seen"]) console.log("no alert found, and Falco is uninstalled: run --falco-install again, open the shell with kubectl exec -it, type exit, then --falco-check");
  console.log("facts: c18.p3 written (node toolkit/facts.js c18.p3)");
}

const arg = process.argv[2];
if (arg === undefined) await measure();
else if (arg === "--falco-skip") falcoSkip();
else if (arg === "--falco-install") await falcoInstall();
else if (arg === "--falco-check") await falcoCheck();
else stop(`unknown option ${arg}: use no option, --falco-skip, --falco-install or --falco-check`);
