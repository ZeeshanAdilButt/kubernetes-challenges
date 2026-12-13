// Challenge 4, part 3: checks your db.env files, the ignore rule, the whole repository and
// its history, both builds, and two facts. It runs its own scan; it does not trust the facts
// for it. Only counts are printed, never a value.
//
//   node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFacts } from "../../../toolkit/facts.js";
import { build, find, hashed, referencedNames } from "../tools/config.mjs";
import { git, readDbEnv, repoRoot, scanRepository, trackedSecretManifests } from "../tools/scan.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const facts = readFacts();
const HASH = hashed("daftar-db");
const envOf = (e) => ({ name: `overlays/${e}/db.env`, file: path.join(here, "overlays", e, "db.env"), example: path.join(here, "overlays", e, "db.env.example") });

test("both db.env files exist and hold a made-up value", () => {
  for (const e of ["dev", "prod"]) {
    const { name, file, example } = envOf(e);
    const d = readDbEnv(file);
    assert.ok(d.exists, `${name} is missing: copy ${name}.example to ${name} and put a made-up value in it`);
    assert.ok(!d.hasCR, `${name} has Windows line endings: save it with LF, so the value the test scans for is exactly the one you typed`);
    assert.equal(d.lines.length, 1, `${name} should hold one line, DB_PASSWORD=<a made-up value>`);
    assert.ok(d.value !== null, `${name} has no DB_PASSWORD= line`);
    assert.ok(d.value.length >= 8, `the value in ${name} is shorter than 8 characters`);
    const ex = readDbEnv(example).value;
    assert.notEqual(d.value, ex, `${name} still holds the example value: make up your own fake`);
  }
});

test("both db.env files are ignored and untracked", () => {
  for (const e of ["dev", "prod"]) {
    const { name, file } = envOf(e);
    assert.equal(git(here, ["ls-files", "--error-unmatch", file]).code === 0, false, `${name} is tracked by Git: git rm --cached ${name}, then change its value (it is in history now)`);
    assert.equal(git(here, ["check-ignore", "-q", file]).code, 0, `${name} is not ignored: add the line db.env to this part's .gitignore`);
  }
});

test("no tracked file and no commit holds either value or its base64", () => {
  const values = ["dev", "prod"].map((e) => readDbEnv(envOf(e).file).value).filter(Boolean);
  assert.equal(values.length, 2, "both db.env files need a value first");
  const scan = scanRepository(repoRoot(here), values);
  assert.equal(scan.tracked, 0, `${scan.tracked} hits in tracked files: find the file with git grep and remove the value, then change the value in db.env`);
  assert.equal(scan.history, 0, `${scan.history} hits in history: a db.env value was committed once. Change the value in that db.env and run again; for a fake value there is no need to rewrite history`);
});

test("no tracked file in challenge 4 contains kind: Secret", () => {
  const root = repoRoot(here);
  const dir = path.relative(root, path.resolve(here, "..")).split(path.sep).join("/");
  const files = trackedSecretManifests(root, dir);
  assert.deepEqual(files, [], `${files.join(", ")} still holds a Secret manifest: git rm it and drop it from resources`);
});

test("both overlays build a daftar-db Secret with a hash suffix", () => {
  for (const e of ["dev", "prod"]) {
    const { docs } = build(path.join(here, "overlays", e));
    const secret = find(docs, "Secret", "daftar-db");
    assert.ok(secret, `the ${e} build has no Secret daftar-db: add a secretGenerator that reads db.env`);
    assert.match(secret.metadata.name, HASH, `the ${e} Secret is called ${secret.metadata.name}, with no hash suffix: generate it from db.env instead of committing it`);
    const deploy = find(docs, "Deployment", "daftar-api");
    assert.deepEqual(referencedNames(deploy).secrets, [secret.metadata.name], `the ${e} Deployment should refer to ${secret.metadata.name}`);
  }
  assert.ok(!fs.existsSync(path.join(here, "overlays", "prod", "secret.yaml")), "overlays/prod/secret.yaml still exists: git rm it");
});

test("the dev Pod reports that DB_PASSWORD is set", () => {
  assert.ok("c4.p3.dev_db_password_set" in facts, "no c4.p3 facts yet: run node challenges/challenge-4-configuration/part-3-a-secret-outside-git/run.mjs");
  assert.equal(facts["c4.p3.dev_db_password_set"], true, "the dev Pod did not see DB_PASSWORD: apply the dev overlay and run run.mjs again");
  assert.equal(facts["c4.p3.dev_secret_hashed"], true, "the dev template did not use a hashed daftar-db Secret");
});
