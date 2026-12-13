// test.mjs: challenge 17 part 3. Run: node --test challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { CHALLENGE_DIR, parseCheckExpiration, residualDays, residualYears, sameSerial, missingIgnores, gitUnavailable, trackedSensitiveFiles, SENSITIVE_FILE } from "../lib.mjs";
import { fillRequest } from "./fill-request.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c17" : false;

const RUN = "node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run.mjs";
const noGit = gitUnavailable(here);

function fact(name) {
  const facts = readFacts();
  assert.ok(Object.hasOwn(facts, name), `${name} is missing: run ${RUN} first`);
  return facts[name];
}

function rbac() {
  const docs = readYamlAll(file("rbac.yaml")).filter(Boolean);
  const role = docs.find((d) => d.kind === "Role" && d.metadata?.name === "kapra-dev");
  const binding = docs.find((d) => d.kind === "RoleBinding" && d.metadata?.name === "kapra-dev");
  assert.ok(role, "rbac.yaml has no Role kapra-dev");
  assert.ok(binding, "rbac.yaml has no RoleBinding kapra-dev");
  return { role, binding };
}

// ---------------------------------------------------------------------------
// files

test("files: amina-csr.yaml asks the client signer for client auth", () => {
  const csr = readYaml(file("amina-csr.yaml"));
  assert.equal(csr?.kind, "CertificateSigningRequest", "amina-csr.yaml is not a CertificateSigningRequest");
  assert.equal(csr.metadata?.name, "amina", "the CertificateSigningRequest must be named amina");
  const MSG = "the signer and usages must be the ones for a client of the API server: signerName kubernetes.io/kube-apiserver-client and usages [client auth]";
  assert.equal(csr.spec?.signerName, "kubernetes.io/kube-apiserver-client", MSG);
  assert.deepEqual(csr.spec?.usages, ["client auth"], MSG);
  const exp = csr.spec?.expirationSeconds;
  assert.ok(Number.isInteger(exp) && exp >= 600 && exp <= 86400, "expirationSeconds must be between 600 and 86400: keep 86400, one day");
});

test("files: the Role does not read Secrets", () => {
  const { role } = rbac();
  const secrets = (role.rules ?? []).filter((r) => (r.resources ?? []).includes("secrets") || (r.resources ?? []).includes("*"));
  assert.equal(secrets.length, 0, "the Role kapra-dev still lets the team read Secrets: Amina does not need them, take secrets out");
  const pods = (role.rules ?? []).find((r) => (r.apiGroups ?? []).includes("") && (r.resources ?? []).includes("pods"));
  assert.ok(pods && ["get", "list", "watch"].every((v) => pods.verbs?.includes(v)), "keep the pods rule (get, list, watch): the team needs to see its Pods");
  const deploy = (role.rules ?? []).find((r) => (r.apiGroups ?? []).includes("apps") && (r.resources ?? []).includes("deployments"));
  assert.ok(deploy && deploy.verbs?.includes("delete"), "keep the deployments rule in apps: the team manages its Deployments");
});

test("files: the RoleBinding names the group kapra-devs, not the user Amina", () => {
  const { binding } = rbac();
  const subjects = binding.subjects ?? [];
  assert.ok(!subjects.some((s) => s.name === "Amina"),
    "the RoleBinding names the user Amina, but her certificate says amina: names are case sensitive. Bind the group kapra-devs from her O instead");
  assert.ok(subjects.some((s) => s.kind === "Group" && s.name === "kapra-devs" && s.apiGroup === "rbac.authorization.k8s.io"),
    "the RoleBinding should have the subject kind: Group, name: kapra-devs, apiGroup: rbac.authorization.k8s.io");
  assert.equal(binding.roleRef?.name, "kapra-dev", "the RoleBinding must point at the Role kapra-dev");
});

test("files: every line of findings.md is filled in", () => {
  const p = file("findings.md");
  assert.ok(fs.existsSync(p), "findings.md is missing: it came with the challenge, restore it with git checkout");
  const text = fs.readFileSync(p, "utf8");
  assert.ok(!text.includes("____"), "fill in every ____ in findings.md");
  assert.ok(text.split("\n").filter((l) => /^\s*\d+\.\s+\S/.test(l)).length >= 5, "fill in every ____ in findings.md (5 numbered lines expected)");
});

test("files: the challenge's .gitignore keeps keys and certificates out of Git", () => {
  const gi = path.join(CHALLENGE_DIR, ".gitignore");
  assert.ok(fs.existsSync(gi), "challenges/challenge-17-control-plane/.gitignore is missing: restore it with git checkout");
  const missing = missingIgnores(fs.readFileSync(gi, "utf8"));
  assert.deepEqual(missing, [], `.gitignore lacks ${missing.join(", ")}: amina.key, amina.csr and amina.crt must never be committed`);
});

// ---------------------------------------------------------------------------
// git

test("git: no .key, .crt or .csr file under challenge-17-control-plane is tracked", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git" : noGit ?? false }, () => {
  const tracked = trackedSensitiveFiles(CHALLENGE_DIR);
  assert.deepEqual(tracked, [], `these files must never be in Git: ${tracked.join(", ")}. Run git rm --cached on each; a private key that was pushed must be replaced`);
});

// ---------------------------------------------------------------------------
// logic (no cluster)

test("logic: check-expiration rows, residual times, serials, the sensitive file names and fill-request", () => {
  const sample = [
    "[check-expiration] Reading configuration from the 'kubeadm-config' ConfigMap in namespace 'kube-system'...",
    "",
    "CERTIFICATE                EXPIRES                  RESIDUAL TIME   CERTIFICATE AUTHORITY   EXTERNALLY MANAGED",
    "admin.conf                 Nov 15, 2027 10:02 UTC   364d            ca                      no",
    "apiserver                  Nov 15, 2027 10:02 UTC   364d            ca                      no",
    "",
    "CERTIFICATE AUTHORITY   EXPIRES                  RESIDUAL TIME   EXTERNALLY MANAGED",
    "ca                      Nov 12, 2036 10:02 UTC   9y              no",
  ].join("\n");
  const e = parseCheckExpiration(sample);
  assert.equal(e.certs.apiserver, "364d");
  assert.equal(e.cas.ca, "9y");
  assert.equal(residualDays("364d"), 364);
  assert.equal(residualYears("9y"), 9);
  assert.equal(residualYears("3649d"), 10);
  assert.equal(sameSerial("0a1B", "A1b"), true);
  assert.equal(sameSerial("", ""), false);
  for (const f of ["part-3-certificates-and-a-new-user/amina.key", "x/amina.crt", "amina.csr", "kc-c17-snapshot.db", "backup/a.txt"]) assert.ok(SENSITIVE_FILE.test(f), f);
  for (const f of ["amina-csr.yaml", "rbac.yaml", "lib.mjs"]) assert.ok(!SENSITIVE_FILE.test(f), f);
  const filled = fillRequest("spec:\n  request: REPLACE_WITH_BASE64_OF_AMINA_CSR\n  expirationSeconds: 86400\n", "QUJD");
  assert.equal(filled, "spec:\n  request: QUJD\n  expirationSeconds: 86400\n");
});

// ---------------------------------------------------------------------------
// facts (written by run.mjs)

test("facts: the renewed certificate has about a year left, the CA years", { skip: needsRun }, () => {
  const d = fact("c17.p3.apiserver_residual_days");
  assert.ok(d >= 300 && d <= 366, `c17.p3.apiserver_residual_days is ${d}: after kubeadm certs renew all it should be about 364`);
  assert.ok(fact("c17.p3.ca_residual_years") >= 8, "c17.p3.ca_residual_years should be 8 or more: the CA lasts ten years");
});

test("facts: apiserver.crt was renewed and the API server was restarted", { skip: needsRun }, () => {
  assert.equal(fact("c17.p3.apiserver_renewed"), true, "apiserver.crt is the one from cluster creation: run kubeadm certs renew all");
  assert.equal(fact("c17.p3.restarted_after_renewal"), true, "the kube-apiserver, kube-controller-manager or kube-scheduler started before the renewal: restart the static Pods after kubeadm certs renew all (move the files out, wait, move them back)");
});

test("facts: Amina's request was issued by the client signer, for at most a day", { skip: needsRun }, () => {
  assert.equal(fact("c17.p3.csr_signer"), "kubernetes.io/kube-apiserver-client", "the CertificateSigningRequest amina used another signer");
  assert.ok(String(fact("c17.p3.csr_condition")).split(",").includes("Issued"), "the CertificateSigningRequest amina is not Issued: approve it with kubectl certificate approve amina");
  assert.ok(fact("c17.p3.amina_cert_hours") <= 25, "Amina's certificate lasts more than 25 hours: keep expirationSeconds: 86400");
});

test("facts: the API server knows Amina as amina in kapra-devs", { skip: needsRun }, () => {
  assert.equal(fact("c17.p3.amina_user"), "amina", "auth whoami with Amina's context did not say amina");
  assert.ok(String(fact("c17.p3.amina_groups")).split(",").includes("kapra-devs"), "Amina is not in the group kapra-devs: make the CSR with -subj \"/CN=amina/O=kapra-devs\"");
});

test("facts: Amina may manage Deployments and see Pods in c17, and nothing more", { skip: needsRun }, () => {
  assert.equal(fact("c17.p3.amina_can_delete_deployments"), true, "Amina cannot delete Deployments in c17: apply your fixed rbac.yaml");
  assert.equal(fact("c17.p3.amina_can_list_pods"), true, "Amina cannot list Pods in c17: apply your fixed rbac.yaml");
  assert.equal(fact("c17.p3.amina_can_get_secrets"), false, "Amina can read Secrets in c17: take secrets out of the Role and apply it");
  assert.equal(fact("c17.p3.amina_can_list_pods_in_default"), false, "Amina can list Pods in default: her access must stay in c17");
});
