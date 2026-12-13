// Challenge 17 part 4: who deleted it. Reads only; the API server restart is yours, by hand.
//
//   node challenges/challenge-17-control-plane/part-4-who-deleted-it/run.mjs [--record]
//
// 1. Checks your guess is in prediction.json and committed.
// 2. Evaluates your audit/audit-policy.yaml by first match for three requests: a get of the
//    Secret db-password by amina, a delete of the Deployment daftar-api by amina, and a
//    watch of Services by system:kube-proxy.
// 3. Reads the audit log on the node (and its rotated files) and finds, in time order, the
//    first delete of daftar-api in c17 after the last API server start, the ReplicaSet delete
//    that followed it, and Amina's reads of db-password. Bodies are never printed or stored:
//    only whether the event has one.
// 4. Records whether a delete of Deployments by amina was logged before that start.
// Facts: c17.p4.*.

import { guard, dockerExec } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { readYaml } from "../../../toolkit/yaml.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  NODE, POLICY_QUESTIONS, policyLevel, parseAuditLines, analyzeAudit, containerStartedMs,
  readGuess, gitUnavailable, guessCommittedBeforeRun, reporter, writeResults,
} from "../lib.mjs";

guard(17);

const here = path.dirname(fileURLToPath(import.meta.url));
const COMMAND = "node challenges/challenge-17-control-plane/part-4-who-deleted-it/run.mjs";
const POLICY = path.join(here, "..", "audit", "audit-policy.yaml");
const out = reporter();

function stop(message) {
  console.error(message);
  process.exit(1);
}

// 1. The guess
const GUESS_MESSAGE = "commit your guess in prediction.json first: { \"first_delete_logged_guess\": true } or false, then git add and git commit";
const guessFile = path.join(here, "prediction.json");
const guess = readGuess(guessFile, "first_delete_logged_guess");
if (guess.error || typeof guess.value !== "boolean") stop(GUESS_MESSAGE);
const noGit = gitUnavailable(here);
if (noGit) console.log(`note: ${noGit}, so this script cannot check that your guess is committed`);
else if (!guessCommittedBeforeRun(guessFile, null, "c17.p4").ok) stop(GUESS_MESSAGE);

// 2. Your policy, by first match
const policy = readYaml(POLICY);
const levels = {
  secrets: policyLevel(policy, POLICY_QUESTIONS.secrets),
  deploymentDelete: policyLevel(policy, POLICY_QUESTIONS.deploymentDelete),
  proxyWatch: policyLevel(policy, POLICY_QUESTIONS.proxyWatch),
};
const onNode = dockerExec(NODE, ["cat", "/etc/kubernetes/policies/audit-policy.yaml"], { allowFail: true });
if (onNode.code !== 0) console.log("note: the node has no /etc/kubernetes/policies/audit-policy.yaml: the audit folder did not mount (see the Docker Desktop box)");
else if (onNode.stdout !== fs.readFileSync(POLICY, "utf8")) console.log("note: the policy on the node differs from audit/audit-policy.yaml: check the folder mount, then restart the API server");

// 3. The audit log, and the last start of the API server
const log = dockerExec(NODE, ["sh", "-c", "cat /var/log/kubernetes/kube-apiserver-audit*.log"], { allowFail: true });
if (!log.stdout.trim()) stop("no audit log in /var/log/kubernetes on the node: was kc-c17 created with --config challenges/challenge-17-control-plane/kind-audit.yaml?");
const events = parseAuditLines(log.stdout);
const id = dockerExec(NODE, ["crictl", "ps", "-q", "--name", "kube-apiserver"]).stdout.trim().split("\n")[0];
if (!id) stop("no running kube-apiserver container on the node: wait for kubectl get nodes to answer");
const startMs = containerStartedMs(dockerExec(NODE, ["crictl", "inspect", id]).stdout);
if (!Number.isFinite(startMs)) stop("could not read the start time of the kube-apiserver container from crictl inspect");
const found = analyzeAudit(events, startMs);

out.say(`API server started: ${new Date(startMs).toISOString()} (${events.length} audit events read)`);
out.say(`before fix:     ${found.foundBeforeFix ? "a delete of deployments by amina WAS found" : "no delete of deployments found"}`);
out.say(`after fix:      ${found.delete ? `${found.delete.time}  ${found.delete.user}  c17  daftar-api  ${found.delete.code}` : "no delete of daftar-api in c17 since the restart"}`);
out.say(`ReplicaSet:     ${found.rsDelete ? `deleted by ${found.rsDelete.user}` : "no delete of a daftar-api ReplicaSet found after it"}`);
out.say(`Secret read:    ${found.secretGet ? `amina, level ${found.secretGet.level}, code ${found.secretGet.code}, ${found.secretGet.bodyLogged ? "a body WAS logged" : "no body"}` : "no read of db-password by amina since the restart"}`);
out.say(`your policy:    secrets ${levels.secrets}, delete deployments ${levels.deploymentDelete}`);
out.say(`                kube-proxy watch ${levels.proxyWatch}`);

writeFacts({
  "c17.p4.found_before_fix": found.foundBeforeFix,
  "c17.p4.delete_user": found.delete?.user ?? undefined,
  "c17.p4.delete_code": found.delete?.code ?? undefined,
  "c17.p4.delete_time": found.delete?.time ?? undefined,
  "c17.p4.rs_delete_user": found.rsDelete?.user ?? undefined,
  "c17.p4.secret_get_level": found.secretGet?.level ?? undefined,
  "c17.p4.secret_get_code": found.secretGet?.code ?? undefined,
  "c17.p4.secret_body_logged": found.secretGet ? found.secretGet.bodyLogged : undefined,
  "c17.p4.policy_secrets_level": levels.secrets,
  "c17.p4.policy_deployment_delete_level": levels.deploymentDelete,
  "c17.p4.policy_proxy_watch_level": levels.proxyWatch,
});
out.say("facts written: c17.p4 (node toolkit/facts.js c17.p4)");

if (process.argv.includes("--record")) {
  writeResults(here, "Challenge 17 part 4: results", COMMAND, out.lines);
  console.log("results.md written");
}
