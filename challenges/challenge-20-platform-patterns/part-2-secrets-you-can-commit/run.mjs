// run.mjs: challenge 20 part 2, secrets you can commit.
//   node challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/run.mjs
//
// Context guard first (kind-kc-c20 only). Then: the Sealed Secrets controller and kubeseal versions,
// the Secret daftar-db in daftar-dev made from the SealedSecret, a scan of the tracked files for a
// plain Secret and an age private key, one experiment (the sealed file copied into kc-c20-scope must
// not open), the SOPS file (name in clear, values encrypted, your recipient, sops decrypt works) and
// daftar-db in daftar-prod. It never prints or stores a Secret value. Writes c20.p2.* and results.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectl, kubectlRun, sleep, waitFor } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { parseAll, readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import * as lib from "../lib.mjs"; // pure helpers, no side effects on import

guard(20);

const here = path.dirname(fileURLToPath(import.meta.url));
const { say, lines } = lib.recorder();
const fail = (msg) => {
  console.error(`run.mjs: ${msg}`);
  process.exit(1);
};
const SCOPE_NS = "kc-c20-scope";

// 1. The controller and kubeseal.
const ctl = kubectlRun(["get", "deployment", "sealed-secrets-controller", "-n", "kube-system", "-o", "jsonpath={.spec.template.spec.containers[0].image}"]);
if (ctl.code !== 0 || !ctl.stdout.trim()) fail("install the Sealed Secrets controller v0.41.2 first (the Part 2 steps in the README)");
const sealedVersion = lib.imageTag(ctl.stdout.trim());
say(`sealed-secrets controller: ${ctl.stdout.trim()}`);
const ks = lib.runTool("kubeseal", ["--version"]);
if (ks.code === 127) fail("kubeseal is not on the PATH: install kubeseal 0.41.2 (the table in the challenge README)");
const kubesealVersion = (`${ks.stdout} ${ks.stderr}`.match(/(\d+\.\d+\.\d+)/) ?? [])[1] ?? "unknown";
say(`kubeseal: ${kubesealVersion}`);

// 2. daftar-db in daftar-dev, owned by the SealedSecret.
let devFromSealed = false;
try {
  await waitFor(() => {
    const r = kubectlRun(["get", "secret", "daftar-db", "-n", "daftar-dev", "-o", "jsonpath={.metadata.ownerReferences[*].kind}"]);
    devFromSealed = r.code === 0 && r.stdout.split(/\s+/).includes("SealedSecret");
    return devFromSealed;
  }, 120000, { intervalMs: 2000 });
} catch {
  fail("no Secret daftar-db made by a SealedSecret in daftar-dev within 120 s: check that sealed-db.yaml is pushed, listed in the dev kustomization.yaml, and that daftar-dev is Synced");
}
say("daftar-dev: Secret daftar-db is owned by SealedSecret daftar-db");

// 3. Tracked files: no plain Secret in this challenge, no age private key anywhere in the repository.
let challengeFiles = lib.gitLsFiles(lib.CHALLENGE_DIR);
let repoFiles = null;
const top = lib.gitTop(lib.CHALLENGE_DIR);
if (challengeFiles && top) {
  repoFiles = lib.gitLsFiles(top).map((r) => [r, path.join(top, r)]);
  challengeFiles = challengeFiles.map((r) => [`${lib.CHALLENGE_REL}/${r}`, path.join(lib.CHALLENGE_DIR, r)]);
  say(`git: ${challengeFiles.length} tracked files in the challenge, ${repoFiles.length} in the repository`);
} else {
  challengeFiles = [...lib.effectiveFiles("part-2-secrets-you-can-commit")].map(([r, a]) => [`${lib.CHALLENGE_REL}/${r}`, a]);
  repoFiles = challengeFiles;
  say("git: not available here, so the files on disk were scanned instead of the tracked ones");
}
const { plainSecrets } = lib.scanFiles(challengeFiles);
if (plainSecrets.length) fail(`a plain Secret is tracked in Git: ${plainSecrets.join(", ")}. git rm it, push, and seal a new password`);
const { ageKeys } = lib.scanFiles(repoFiles);
if (ageKeys.length) fail(`an age private key is tracked in Git: ${ageKeys.join(", ")}. git rm it, make a new key outside the repository, and encrypt again`);
say("scan: 0 plain Secrets, 0 age private keys in tracked files");

// 4. The experiment: the same sealed file in another Namespace.
const sealedFile = path.join(lib.CHALLENGE_DIR, "gitops", "overlays", "dev", "sealed-db.yaml");
if (!fs.existsSync(sealedFile)) fail("gitops/overlays/dev/sealed-db.yaml is missing: seal it with kubeseal, as the README shows");
const sealed = readYamlAll(sealedFile).find((d) => d?.kind === "SealedSecret");
if (!sealed) fail("gitops/overlays/dev/sealed-db.yaml holds no SealedSecret");
const copy = structuredClone(sealed);
copy.metadata = { ...copy.metadata, namespace: SCOPE_NS };
let copiedUnsealed = null;
try {
  kubectlRun(["delete", "namespace", SCOPE_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
  kubectl(["apply", "-f", "-"], { input: JSON.stringify({ apiVersion: "v1", kind: "Namespace", metadata: { name: SCOPE_NS, labels: { "kc.challenge": "20" } } }) });
  kubectl(["apply", "-f", "-"], { input: JSON.stringify(copy) });
  say(`scope: applied sealed-db.yaml in ${SCOPE_NS} with only metadata.namespace changed, waiting 20 s`);
  await sleep(20000);
  copiedUnsealed = kubectlRun(["get", "secret", "daftar-db", "-n", SCOPE_NS]).code === 0;
  say(`scope: Secret daftar-db in ${SCOPE_NS}: ${copiedUnsealed ? "appeared (the seal did not hold)" : "none (the seal holds the name and Namespace)"}`);
} finally {
  kubectlRun(["delete", "namespace", SCOPE_NS, "--ignore-not-found", "--wait=true", "--timeout=120s"]);
  say(`scope: deleted ${SCOPE_NS}`);
}

// 5. SOPS: what is readable, what is encrypted, and that you can decrypt it. Values are never printed.
const sv = lib.runTool("sops", ["--version"]);
if (sv.code === 127) fail("sops is not on the PATH: install sops 3.13.3 (the table in the challenge README)");
const sopsVersion = (`${sv.stdout} ${sv.stderr}`.match(/(\d+\.\d+\.\d+)/) ?? [])[1] ?? "unknown";
const encFile = path.join(here, "prod-db.enc.yaml");
if (!fs.existsSync(encFile)) fail("prod-db.enc.yaml is missing: run sops encrypt inside the part folder, as the README shows");
const expected = lib.sopsRecipients(readYaml(path.join(here, ".sops.yaml")));
const rep = lib.sopsReport(readYaml(encFile), expected);
say(`sops ${sopsVersion}: name ${rep.nameReadable ? "readable" : "not readable"} (${rep.name}), keys ${rep.keys.join(", ") || "none"}, values ${rep.valuesEncrypted ? "all ENC[...]" : "NOT all encrypted"}, recipient ${rep.recipientMatches ? "matches .sops.yaml" : "does not match .sops.yaml"}`);
if (!rep.hasSops) fail("prod-db.enc.yaml has no sops: block");
if (!rep.recipientMatches) fail(`prod-db.enc.yaml is encrypted to ${rep.recipients.join(", ") || "no age key"}, not to the recipient in .sops.yaml`);
if (!process.env.SOPS_AGE_KEY_FILE) fail("set SOPS_AGE_KEY_FILE in this terminal: export SOPS_AGE_KEY_FILE=~/kc-c20-age.txt");
const dec = lib.runTool("sops", ["decrypt", encFile]);
if (dec.code !== 0) fail(`sops decrypt failed (exit ${dec.code}): set SOPS_AGE_KEY_FILE in this terminal to the key that encrypted the file`);
let decKeys = [];
try {
  const d = parseAll(dec.stdout).find((x) => x?.kind === "Secret") ?? {};
  decKeys = [...Object.keys(d.data ?? {}), ...Object.keys(d.stringData ?? {})].sort();
} catch {
  fail("sops decrypt gave no Secret");
}
const decryptOk = JSON.stringify(decKeys) === JSON.stringify(rep.keys);
say(`sops decrypt: ok, keys ${decKeys.join(", ")}${decryptOk ? " (the same as the encrypted file)" : " (NOT the same keys)"}`);

// 6. daftar-db in daftar-prod, applied by hand from sops decrypt.
const prodPresent = kubectlRun(["get", "secret", "daftar-db", "-n", "daftar-prod"]).code === 0;
say(`daftar-prod: Secret daftar-db ${prodPresent ? "present" : "missing (run the sops decrypt | kubectl apply line)"}`);

const facts = {
  "c20.p2.sealed_secrets_version": sealedVersion,
  "c20.p2.kubeseal_version": kubesealVersion,
  "c20.p2.plain_secrets_in_git": plainSecrets.length,
  "c20.p2.dev_secret_from_sealed": devFromSealed,
  "c20.p2.copied_namespace_unsealed": copiedUnsealed,
  "c20.p2.sops_version": sopsVersion,
  "c20.p2.sops_values_encrypted": rep.valuesEncrypted && decryptOk,
  "c20.p2.sops_metadata_readable": rep.nameReadable && rep.name === "daftar-db",
  "c20.p2.age_key_in_git": ageKeys.length > 0,
  "c20.p2.prod_secret_present": prodPresent,
};
writeFacts(facts);
say("facts written: c20.p2");
fs.writeFileSync(path.join(here, "results.md"), lib.resultsMarkdown("Challenge 20 part 2: secrets you can commit", lines, facts));
