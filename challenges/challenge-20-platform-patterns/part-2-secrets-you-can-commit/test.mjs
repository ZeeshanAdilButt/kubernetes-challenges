// test.mjs: challenge 20 part 2. Run: node --test challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { CHALLENGE_DIR, effectiveFiles, gitLsFiles, gitopsFile, isAgeRecipient, scanFiles, sopsRecipients, sopsReport } from "../lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
// KC_PART_DIR: a folder whose files win over this folder's (the reference build checks reference/ with it).
const partDir = process.env.KC_PART_DIR ? path.resolve(process.env.KC_PART_DIR) : here;
const file = (name) => {
  const p = path.join(partDir, name);
  return fs.existsSync(p) ? p : path.join(here, name);
};
// KC_FILES_ONLY=1: run only the checks that need no cluster, no facts and no git history.
const filesOnly = process.env.KC_FILES_ONLY === "1";
const needsRun = filesOnly ? "KC_FILES_ONLY=1: needs facts from run.mjs against kind-kc-c20" : false;

const PART = "part-2-secrets-you-can-commit";
const RUN = `node challenges/challenge-20-platform-patterns/${PART}/run.mjs`;
// gitops/ is shared by the four parts; reference/gitops/<folder> replaces a whole folder (see ../lib.mjs).
const refDir = process.env.KC_PART_DIR ? partDir : null;
const gitops = (rel) => gitopsFile(rel, refDir);
// The challenge's files as you have them on disk (with KC_PART_DIR: as the reference has them),
// without what a .gitignore keeps out of Git. The git: tests below check what is really tracked.
const files = effectiveFiles(PART, refDir);
const devResources = () => readYaml(gitops("overlays/dev/kustomization.yaml"))?.resources ?? [];

test("files: no file in the challenge holds a plain kind: Secret document", () => {
  const { plainSecrets } = scanFiles(files);
  assert.deepEqual(plainSecrets, [], `${plainSecrets.join(", ")}: a plain Secret in Git, readable by anyone who can read the repository (and forever in its history). git rm it, take it out of the dev kustomization.yaml, and seal a new password`);
});

test("files: the dev overlay lists sealed-db.yaml, not db-secret.yaml", () => {
  const res = devResources();
  assert.ok(!res.includes("db-secret.yaml"), "gitops/overlays/dev/kustomization.yaml still lists db-secret.yaml: remove the line when you git rm the file");
  assert.ok(res.includes("sealed-db.yaml"), "gitops/overlays/dev/kustomization.yaml: add sealed-db.yaml to resources, so Argo CD applies it");
});

test("files: sealed-db.yaml is a SealedSecret daftar-db in daftar-dev", () => {
  const f = gitops("overlays/dev/sealed-db.yaml");
  assert.ok(fs.existsSync(f), "gitops/overlays/dev/sealed-db.yaml is missing: seal it with kubeseal --format yaml from a dry run, as the README shows");
  const docs = readYamlAll(f);
  assert.equal(docs.length, 1, "sealed-db.yaml: one document, as kubeseal writes it");
  const s = docs[0];
  assert.equal(s?.kind, "SealedSecret", `sealed-db.yaml is a ${s?.kind}, want SealedSecret (apiVersion bitnami.com/v1alpha1)`);
  assert.equal(s?.apiVersion, "bitnami.com/v1alpha1", "sealed-db.yaml: apiVersion bitnami.com/v1alpha1");
  assert.equal(s?.metadata?.name, "daftar-db", "sealed-db.yaml: the name must be daftar-db, the Secret the Deployment reads");
  assert.equal(s?.metadata?.namespace, "daftar-dev", "sealed-db.yaml: the namespace must be daftar-dev; a SealedSecret opens only under the name and Namespace it was sealed for");
  assert.equal(typeof s?.spec?.encryptedData?.DB_PASSWORD, "string", "sealed-db.yaml: spec.encryptedData.DB_PASSWORD is missing");
});

test("files: .sops.yaml names your age public key, not age1-REPLACE-ME", () => {
  const recipients = sopsRecipients(readYaml(file(".sops.yaml")));
  assert.ok(recipients.length > 0, ".sops.yaml: a creation rule needs an age: recipient");
  for (const r of recipients) {
    assert.notEqual(r, "age1-REPLACE-ME", ".sops.yaml still says age1-REPLACE-ME: put the public key that age-keygen printed (age1...)");
    assert.ok(isAgeRecipient(r), `.sops.yaml: ${r} is not an age public key (age1 and 58 more characters); use the public key, never the AGE-SECRET-KEY line`);
  }
});

test("files: prod-db.enc.yaml is encrypted with sops, name in clear, values ENC[...]", () => {
  const f = file("prod-db.enc.yaml");
  assert.ok(fs.existsSync(f), "prod-db.enc.yaml is missing: run sops encrypt prod-db.yaml > prod-db.enc.yaml inside the part folder");
  const doc = readYaml(f);
  const rep = sopsReport(doc, sopsRecipients(readYaml(file(".sops.yaml"))));
  assert.ok(rep.hasSops, "prod-db.enc.yaml has no sops: block: it is not a SOPS file");
  assert.equal(rep.name, "daftar-db", "prod-db.enc.yaml: metadata.name should read daftar-db in clear");
  assert.ok(rep.valuesEncrypted, "prod-db.enc.yaml: every value under data or stringData must start with ENC[");
  assert.ok(rep.recipientMatches, `prod-db.enc.yaml is encrypted to ${rep.recipients.join(", ") || "no age key"}, not to the recipient in .sops.yaml: encrypt it again`);
});

test("files: no file in the challenge holds an age private key", () => {
  const { ageKeys } = scanFiles(files);
  assert.deepEqual(ageKeys, [], `${ageKeys.join(", ")} holds an age private key: keep the key in ~/kc-c20-age.txt, outside the repository`);
});

const gitSkip = filesOnly ? "KC_FILES_ONLY=1: reads git" : process.env.KC_PART_DIR ? "KC_PART_DIR is set: the reference build checks files, not your commits" : gitLsFiles(CHALLENGE_DIR) === null ? "not a git repository here" : false;

test("git: no tracked file holds a plain Secret or an age private key", { skip: gitSkip }, () => {
  const tracked = gitLsFiles(CHALLENGE_DIR).map((r) => [r, path.join(CHALLENGE_DIR, r)]);
  const { plainSecrets, ageKeys } = scanFiles(tracked);
  assert.deepEqual(plainSecrets, [], `tracked: ${plainSecrets.join(", ")} is a plain Secret: git rm it and push`);
  assert.deepEqual(ageKeys, [], `tracked: ${ageKeys.join(", ")} holds an age private key: git rm it, and make a new key`);
  const ignoredTracked = gitLsFiles(here).filter((r) => r === "prod-db.yaml" || /age.*\.txt$/.test(r));
  assert.deepEqual(ignoredTracked, [], `tracked: ${ignoredTracked.join(", ")}: these must stay out of Git`);
});

const EXPECT = {
  sealed_secrets_version: "0.41.2",
  plain_secrets_in_git: 0,
  dev_secret_from_sealed: true,
  copied_namespace_unsealed: false,
  sops_values_encrypted: true,
  sops_metadata_readable: true,
  age_key_in_git: false,
  prod_secret_present: true,
};

test("facts: the ten c20.p2 facts exist with the expected values", { skip: needsRun }, () => {
  const facts = readFacts();
  for (const f of ["sealed_secrets_version", "kubeseal_version", "plain_secrets_in_git", "dev_secret_from_sealed", "copied_namespace_unsealed", "sops_version", "sops_values_encrypted", "sops_metadata_readable", "age_key_in_git", "prod_secret_present"]) {
    assert.ok(Object.hasOwn(facts, `c20.p2.${f}`), `c20.p2.${f} is missing: run ${RUN}`);
  }
  for (const f of ["kubeseal_version", "sops_version"]) assert.equal(typeof facts[`c20.p2.${f}`], "string", `c20.p2.${f} should be a version string`);
  for (const [f, want] of Object.entries(EXPECT)) {
    assert.equal(facts[`c20.p2.${f}`], want, `c20.p2.${f} is ${JSON.stringify(facts[`c20.p2.${f}`])}, want ${JSON.stringify(want)}`);
  }
});
