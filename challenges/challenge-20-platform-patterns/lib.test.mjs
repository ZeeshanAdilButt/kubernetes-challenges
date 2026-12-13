// lib.test.mjs: unit tests of challenge 20's lib.mjs. No cluster, no helm, no git changes.
// Run: node --test challenges/challenge-20-platform-patterns/lib.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  allContainersSized, effectiveFiles, gitopsFile, holdsAgeKey, holdsPlainSecret, imageTag, isAgeRecipient,
  normalizeGitHubUrl, parseUnittest, scanFiles, sections, sopsRecipients, sopsReport, validateSchema, walk, withSet,
} from "./lib.mjs";

test("normalizeGitHubUrl: https, ssh and scp forms give one https form", () => {
  const want = "https://github.com/someone/kubernetes-challenges.git";
  for (const u of [
    "https://github.com/someone/kubernetes-challenges.git",
    "https://github.com/someone/kubernetes-challenges",
    "https://github.com/someone/kubernetes-challenges/",
    "https://someone@github.com/someone/kubernetes-challenges.git",
    "git@github.com:someone/kubernetes-challenges.git",
    "ssh://git@github.com/someone/kubernetes-challenges.git",
  ]) assert.equal(normalizeGitHubUrl(u), want, u);
  assert.equal(normalizeGitHubUrl("https://gitlab.com/someone/x.git"), null);
  assert.equal(normalizeGitHubUrl(""), null);
});

test("holdsPlainSecret: a Secret counts, a SOPS file and a SealedSecret do not", () => {
  assert.equal(holdsPlainSecret("apiVersion: v1\nkind: Secret\nmetadata:\n  name: a\nstringData:\n  K: made-up\n"), true);
  assert.equal(holdsPlainSecret("kind: ConfigMap\n---\nkind: Secret\nmetadata:\n  name: b\n"), true);
  assert.equal(holdsPlainSecret("apiVersion: v1\nkind: Secret\ndata:\n  K: ENC[AES256_GCM,data:x,type:str]\nsops:\n  version: 3.13.3\n"), false);
  assert.equal(holdsPlainSecret("apiVersion: bitnami.com/v1alpha1\nkind: SealedSecret\nspec:\n  encryptedData:\n    K: AgB\n"), false);
  // A template that is not valid YAML is read line by line.
  assert.equal(holdsPlainSecret("kind: Secret\nmetadata:\n  name: {{ .Release.Name }}\n  {{- if x }}\n"), true);
});

test("holdsAgeKey: finds a key shape, not the word alone", () => {
  const fake = "AGE-SECRET-" + "KEY-1" + "Q".repeat(58); // built at run time, so this file holds no key
  assert.equal(holdsAgeKey(`# created: today\n${fake}\n`), true);
  assert.equal(holdsAgeKey("the text AGE-SECRET-KEY- in a README"), false);
});

test("scanFiles: names the files and skips binary ones", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c20-lib-"));
  fs.writeFileSync(path.join(dir, "s.yaml"), "kind: Secret\nmetadata:\n  name: a\n");
  fs.writeFileSync(path.join(dir, "k.txt"), "AGE-SECRET-" + "KEY-1" + "Z".repeat(58));
  fs.writeFileSync(path.join(dir, "b.bin"), Buffer.from([0, 1, 2]));
  const r = scanFiles([["s.yaml", path.join(dir, "s.yaml")], ["k.txt", path.join(dir, "k.txt")], ["b.bin", path.join(dir, "b.bin")]]);
  assert.deepEqual(r, { plainSecrets: ["s.yaml"], ageKeys: ["k.txt"] });
  fs.rmSync(dir, { recursive: true, force: true });
});

test("walk: honours .gitignore and skips reference/", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c20-walk-"));
  fs.mkdirSync(path.join(dir, "p", "reference"), { recursive: true });
  fs.mkdirSync(path.join(dir, "p", "dist"), { recursive: true });
  fs.writeFileSync(path.join(dir, "p", ".gitignore"), "prod-db.yaml\n*age*.txt\ndist/\n");
  for (const f of ["p/prod-db.yaml", "p/prod-db.enc.yaml", "p/kc-c20-age.txt", "p/dist/x.tgz", "p/reference/r.yaml", "p/a.yaml"]) fs.writeFileSync(path.join(dir, f), "x");
  assert.deepEqual(walk(dir), ["p/.gitignore", "p/a.yaml", "p/prod-db.enc.yaml"]);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("effectiveFiles and gitopsFile: a reference gitops folder replaces the starter's folder", () => {
  const files = effectiveFiles("part-2-secrets-you-can-commit", path.join(import.meta.dirname, "part-2-secrets-you-can-commit", "reference"));
  assert.equal(files.has("gitops/overlays/dev/db-secret.yaml"), false);
  assert.equal(files.has("gitops/overlays/dev/sealed-db.yaml"), true);
  assert.equal(files.has("gitops/base/deployment.yaml"), true);
  assert.match(files.get("part-2-secrets-you-can-commit/.sops.yaml"), /\/reference\//);
  const starter = effectiveFiles("part-2-secrets-you-can-commit");
  assert.equal(starter.has("gitops/overlays/dev/db-secret.yaml"), true);
  assert.match(gitopsFile("overlays/prod/kustomization.yaml", path.join(import.meta.dirname, "part-1-argo-cd-and-two-environments", "reference")), /\/reference\//);
  assert.doesNotMatch(gitopsFile("base/deployment.yaml", path.join(import.meta.dirname, "part-1-argo-cd-and-two-environments", "reference")), /\/reference\//);
});

test("isAgeRecipient and sopsRecipients", () => {
  assert.equal(isAgeRecipient("age1-REPLACE-ME"), false);
  assert.equal(isAgeRecipient(`age1${"q".repeat(58)}`), true);
  assert.equal(isAgeRecipient(`age1${"b".repeat(58)}`), false);
  assert.deepEqual(sopsRecipients({ creation_rules: [{ age: "age1a, age1b" }, { age: ["age1c"] }] }), ["age1a", "age1b", "age1c"]);
});

test("sopsReport: key names only, encrypted values, recipient match", () => {
  const r = sopsReport({
    kind: "Secret",
    metadata: { name: "daftar-db" },
    data: { DB_PASSWORD: "ENC[AES256_GCM,data:x,iv:y,tag:z,type:str]" },
    sops: { age: [{ recipient: "age1x" }] },
  }, ["age1x"]);
  assert.deepEqual(r, { hasSops: true, name: "daftar-db", nameReadable: true, keys: ["DB_PASSWORD"], valuesEncrypted: true, recipients: ["age1x"], recipientMatches: true });
  assert.equal(sopsReport({ data: { A: "plain" } }).valuesEncrypted, false);
  assert.equal(sopsReport({ data: {} }).valuesEncrypted, false);
});

test("allContainersSized: all four numbers on every container", () => {
  const full = { requests: { cpu: "50m", memory: "64Mi" }, limits: { cpu: "200m", memory: "128Mi" } };
  assert.equal(allContainersSized({ containers: [{ resources: full }] }), true);
  assert.equal(allContainersSized({ containers: [{ resources: full }, { resources: { limits: full.limits } }] }), false);
  assert.equal(allContainersSized({ containers: [{ resources: full }], initContainers: [{}] }), false);
  assert.equal(allContainersSized({ containers: [] }), false);
});

test("parseUnittest: reads the summary lines", () => {
  const out = "### Chart [ stock-api ] chart\n\n FAIL  labels\n\nCharts:      1 failed, 1 total\nTest Suites: 1 failed, 1 total\nTests:       3 failed, 3 total\nSnapshot:    0 passed, 0 total\n";
  assert.deepEqual(parseUnittest(out), { suites: { passed: 0, failed: 1, total: 1 }, tests: { passed: 0, failed: 3, total: 3 } });
  const ok = "\u001b[32mTest Suites: 2 passed, 2 total\u001b[0m\nTests:       5 passed, 5 total\n";
  assert.deepEqual(parseUnittest(ok).tests, { passed: 5, failed: 0, total: 5 });
  assert.equal(parseUnittest("nothing").tests.passed, null);
});

test("validateSchema: the chapter 20.6 rules", () => {
  const schema = {
    type: "object",
    required: ["replicaCount", "image"],
    properties: {
      replicaCount: { type: "integer", minimum: 1 },
      image: { type: "object", required: ["tag"], properties: { tag: { type: "string", not: { const: "latest" } } } },
    },
  };
  const good = { replicaCount: 2, image: { tag: "1.0.0" } };
  assert.deepEqual(validateSchema(schema, good), []);
  assert.deepEqual(validateSchema(schema, withSet(good, "replicaCount", 0)), ["at '/replicaCount': minimum: got 0, want 1"]);
  assert.deepEqual(validateSchema(schema, withSet(good, "image.tag", "latest")), ["at '/image/tag': 'not' failed"]);
  assert.deepEqual(validateSchema(schema, { image: { tag: "1.0.0" } }), ["at '/': missing property 'replicaCount'"]);
  assert.equal(good.image.tag, "1.0.0", "withSet copies");
});

test("sections and imageTag", () => {
  const s = sections("# T\n## Lint\nappVersion was a number\n## Namespaces\n<!-- write here -->\n");
  assert.equal(s.get("Lint"), "appVersion was a number");
  assert.equal(s.get("Namespaces"), "");
  assert.equal(imageTag("quay.io/argoproj/argocd:v3.6.1"), "v3.6.1");
  assert.equal(imageTag("localhost:5001/x@sha256:abc"), null);
  assert.equal(imageTag("docker.io/bitnami/sealed-secrets-controller:0.41.2@sha256:abc"), "0.41.2");
});
