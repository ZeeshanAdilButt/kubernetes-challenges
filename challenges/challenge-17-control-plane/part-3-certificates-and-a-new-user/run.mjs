// Challenge 17 part 3: certificates and a new user. Reads only; the renewal and the restart
// are yours, by hand, as in the chapter.
//
//   node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run.mjs [--record]
//
// 1. kubeadm certs check-expiration: the residual time of apiserver (days) and ca (years).
// 2. /etc/kubernetes/pki/apiserver.crt: its serial and start date; renewed when it starts
//    after the node was created.
// 3. The start time of the kube-apiserver, kube-controller-manager and kube-scheduler
//    containers against the time apiserver.crt was written. The API server reloads its
//    serving certificate by itself; the others read their client certificates only at start.
// 4. The CertificateSigningRequest amina: signer, usages, conditions, hours of validity.
// 5. auth whoami with Amina's credentials, and four can-i questions as amina in kapra-devs.
//
// The toolkit pins every kubectl call to kind-kc-c17. Amina's whoami therefore runs with
// --user amina on that context: the same cluster and the same credentials as amina@kc-c17,
// which the script checks first. The current context never changes. Facts: c17.p3.*.

import { guard, kubectl, kubectlRun, dockerExec } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NODE, NS, parseCheckExpiration, residualDays, residualYears, certInfo, reporter, writeResults } from "../lib.mjs";

const CONTEXT = guard(17);

const here = path.dirname(fileURLToPath(import.meta.url));
const COMMAND = "node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run.mjs";
const out = reporter();
const yes = (b) => (b ? "yes" : "no");

function stop(message) {
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 1. Expiry as kubeadm sees it

const expiry = parseCheckExpiration(dockerExec(NODE, ["kubeadm", "certs", "check-expiration"]).stdout);
const apiserverDays = residualDays(expiry.certs.apiserver);
const caYears = residualYears(expiry.cas.ca);
if (apiserverDays === null || caYears === null) stop("could not read the apiserver and ca rows of kubeadm certs check-expiration");
out.say(`certificates:      apiserver ${expiry.certs.apiserver} left, ca ${expiry.cas.ca} left`);

// ---------------------------------------------------------------------------
// 2. The file on disk, and 3. whether the control plane started after the renewal

const file = certInfo(dockerExec(NODE, ["cat", "/etc/kubernetes/pki/apiserver.crt"]).stdout);
const created = Date.parse(kubectl(["get", "node", NODE, "-o", "jsonpath={.metadata.creationTimestamp}"]));
const renewed = Date.parse(file.validFrom) > created;
out.say(`apiserver.crt:     serial ${file.serial}, valid from ${file.validFrom}, renewed after the cluster was made: ${yes(renewed)}`);

// The API server reloads its own serving certificate from disk, so its served serial would
// match the file with no restart at all. The parts that read a client certificate only once,
// at start, are the proof: each control plane container must have started after the renewal.
const RESTART_PARTS = ["kube-apiserver", "kube-controller-manager", "kube-scheduler"];
const renewedAtSeconds = Number(dockerExec(NODE, ["stat", "-c", "%Y", "/etc/kubernetes/pki/apiserver.crt"]).stdout.trim());
const startedAt = {};
try {
  const pods = JSON.parse(kubectl(["get", "pods", "-n", "kube-system", "-l", "tier=control-plane", "-o", "json"])).items ?? [];
  for (const part of RESTART_PARTS) {
    const pod = pods.find((p) => p.metadata?.labels?.component === part);
    const started = Date.parse(pod?.status?.containerStatuses?.[0]?.state?.running?.startedAt ?? "");
    if (Number.isFinite(started)) startedAt[part] = started / 1000;
  }
} catch (err) {
  console.log(`note: could not read the control plane Pods (${err.message})`);
}
const restarted = Number.isFinite(renewedAtSeconds) && RESTART_PARTS.every((part) => startedAt[part] !== undefined && startedAt[part] >= renewedAtSeconds);
const lateParts = RESTART_PARTS.filter((part) => startedAt[part] === undefined || startedAt[part] < renewedAtSeconds);
out.say(`restart:           every control plane part started after apiserver.crt was written: ${yes(restarted)}${restarted ? "" : ` (not yet: ${lateParts.join(", ")})`}`);

writeFacts({
  "c17.p3.apiserver_residual_days": apiserverDays,
  "c17.p3.ca_residual_years": caYears,
  "c17.p3.apiserver_renewed": renewed,
  "c17.p3.restarted_after_renewal": restarted,
});

// ---------------------------------------------------------------------------
// 4. The CertificateSigningRequest

const csrRun = kubectlRun(["get", "csr", "amina", "-o", "json"]);
if (csrRun.code !== 0) stop("apply and approve amina-csr.yaml first");
const csr = JSON.parse(csrRun.stdout);
const signer = csr.spec?.signerName ?? "";
// The API stores only Approved or Denied. kubectl adds "Issued" when status.certificate is set, so do the same here.
const conditions = [...(csr.status?.conditions ?? []).map((c) => c.type), ...(csr.status?.certificate ? ["Issued"] : [])].join(",");
let hours = null;
if (csr.status?.certificate) hours = certInfo(Buffer.from(csr.status.certificate, "base64").toString("utf8")).hours;
out.say(`csr amina:         ${signer}, usages ${(csr.spec?.usages ?? []).join(", ")}, ${conditions || "no condition"}, ${hours === null ? "no certificate" : `${hours} h`}`);
writeFacts({
  "c17.p3.csr_signer": signer,
  "c17.p3.csr_condition": conditions,
  "c17.p3.amina_cert_hours": hours ?? undefined,
});

// ---------------------------------------------------------------------------
// 5. Who Amina is, and what she may do

const kubeconfig = JSON.parse(kubectl(["config", "view", "-o", "json"]));
const aminaContext = (kubeconfig.contexts ?? []).find((c) => c.name === "amina@kc-c17")?.context;
if (!aminaContext || aminaContext.cluster !== "kind-kc-c17" || aminaContext.user !== "amina") {
  console.log("note: the context amina@kc-c17 (cluster kind-kc-c17, user amina) is missing: run the set-credentials and set-context lines of the chapter");
} else {
  const who = kubectlRun(["--user", "amina", "auth", "whoami", "-o", "json"]);
  if (who.code !== 0) {
    console.log(`note: auth whoami with Amina's certificate failed: ${who.stderr.trim()}`);
  } else {
    const info = JSON.parse(who.stdout).status?.userInfo ?? {};
    out.say(`amina:             user ${info.username}, groups ${(info.groups ?? []).join(", ")}`);
    writeFacts({ "c17.p3.amina_user": info.username ?? "", "c17.p3.amina_groups": (info.groups ?? []).join(",") });
  }
}

const canI = (verb, resource, ns) => kubectlRun(["auth", "can-i", verb, resource, "-n", ns, "--as=amina", "--as-group=kapra-devs"]).stdout.trim() === "yes";
const can = {
  deleteDeployments: canI("delete", "deployments", NS),
  listPods: canI("list", "pods", NS),
  getSecrets: canI("get", "secrets", NS),
  listPodsDefault: canI("list", "pods", "default"),
};
out.say(`can-i as amina:    delete deployments in c17: ${can.deleteDeployments ? "yes" : "no"}   list pods in c17: ${can.listPods ? "yes" : "no"}   get secrets in c17: ${can.getSecrets ? "yes" : "no"}   list pods in default: ${can.listPodsDefault ? "yes" : "no"}`);
writeFacts({
  "c17.p3.amina_can_delete_deployments": can.deleteDeployments,
  "c17.p3.amina_can_list_pods": can.listPods,
  "c17.p3.amina_can_get_secrets": can.getSecrets,
  "c17.p3.amina_can_list_pods_in_default": can.listPodsDefault,
});
out.say("facts written: c17.p3 (node toolkit/facts.js c17.p3)");

if (process.argv.includes("--record")) {
  writeResults(here, "Challenge 17 part 3: results", COMMAND, out.lines);
  console.log("results.md written");
}
