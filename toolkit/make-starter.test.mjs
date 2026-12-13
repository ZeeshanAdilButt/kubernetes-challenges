// Tests for tools/make-starter.mjs on a small fake tree.

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { checkDestination, checkOneLineCases, makeStarter, skipped } from "../tools/make-starter.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-starter-test-"));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

function tree(root, files) {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
}

function list(root) {
  const out = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else out.push(r);
    }
  };
  walk("");
  return out.sort();
}

test("skipped()", () => {
  assert.equal(skipped("facts.json", false), true);
  assert.equal(skipped("NOTES.md", false), true);
  assert.equal(skipped(path.join("challenges", "c1", "facts.json"), false), false);
  assert.equal(skipped(path.join("challenges", "c1", "part-1", "reference"), true), true);
  assert.equal(skipped(path.join("challenges", "c1", "part-1", "reference", "deployment.yaml"), false), true);
  assert.equal(skipped(path.join("challenges", "c1", "part-1", "deployment.yaml"), false), false);
});

test("copies the tree without reference folders, facts.json or NOTES.md", () => {
  const src = path.join(dir, "challenges-reference");
  tree(src, {
    "README.md": "r",
    "NOTES.md": "n",
    "facts.json": "{}",
    "toolkit/kube.js": "k",
    ".devcontainer/devcontainer.json": "{}",
    "challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml": "starter",
    "challenges/challenge-1-first-deployment/part-1-apply-and-watch/reference/deployment.yaml": "fixed",
    "challenges/challenge-1-first-deployment/part-2-stop-a-node/prediction.json": "{}",
    "challenges/challenge-1-first-deployment/part-2-stop-a-node/reference/prediction.json": "{}",
  });
  const dest = path.join(dir, "challenges");
  const r = makeStarter(src, dest);
  assert.equal(r.files, 5);
  assert.deepEqual(list(dest), [
    ".devcontainer/devcontainer.json",
    "README.md",
    "challenges/challenge-1-first-deployment/part-1-apply-and-watch/deployment.yaml",
    "challenges/challenge-1-first-deployment/part-2-stop-a-node/prediction.json",
    "toolkit/kube.js",
  ]);
  fs.writeFileSync(path.join(dest, "stale.txt"), "old");
  assert.equal(makeStarter(src, dest).replaced, true);
  assert.equal(fs.existsSync(path.join(dest, "stale.txt")), false, "an earlier starter is replaced, not merged");
});

test("refuses a destination it should not replace", () => {
  const src = path.join(dir, "src2");
  tree(src, { "toolkit/kube.js": "k", "x/reference/a": "a" });
  assert.throws(() => checkDestination(src, src), /inside the reference tree/);
  assert.throws(() => checkDestination(src, path.join(src, "out")), /inside the reference tree/);
  const other = path.join(dir, "someone-else");
  tree(other, { "important.txt": "keep" });
  assert.throws(() => checkDestination(src, other), /refusing to replace/);
  const looksLikeReference = path.join(dir, "ref-copy");
  tree(looksLikeReference, { "toolkit/kube.js": "k", "c/reference/x": "x" });
  assert.throws(() => checkDestination(src, looksLikeReference), /refusing to replace/);
  assert.equal(fs.readFileSync(path.join(other, "important.txt"), "utf8"), "keep");
});

test("each case file is exactly one line away from its fix (challenge 10)", () => {
  const src = path.join(dir, "src-cases");
  const part = "challenges/challenge-10-debugging/part-1-wont-run";
  tree(src, {
    "toolkit/kube.js": "k",
    [`${part}/cases/01-image-tag.yaml`]: "a: 1\nimage: x:1.0.1\nb: 2\n",
    [`${part}/reference/cases/01-image-tag.yaml`]: "a: 1\nimage: x:1.0.0\nb: 2\n",
  });
  assert.deepEqual(checkOneLineCases(src), []);
  tree(src, { [`${part}/reference/cases/01-image-tag.yaml`]: "a: 9\nimage: x:1.0.0\nb: 2\n" });
  assert.match(checkOneLineCases(src)[0], /in 2 lines, not exactly one/);
  assert.throws(() => makeStarter(src, path.join(dir, "out-cases")), /not one line away from its fix/);
  tree(src, { [`${part}/cases/02-secret-key.yaml`]: "k: v\n" });
  assert.ok(checkOneLineCases(src).some((p) => /no reference\/cases\/02-secret-key.yaml/.test(p)));
});
