// test.mjs: challenge 20 part 1. Run: node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readYaml, readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";
import { gitopsFile, inGitRepo, lastCommitOf, normalizeGitHubUrl } from "../lib.mjs";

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

const RUN = "node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs";
// gitops/ is shared by the four parts; reference/gitops/<folder> replaces a whole folder (see ../lib.mjs).
const gitops = (rel) => gitopsFile(rel, process.env.KC_PART_DIR ? partDir : null);
const app = (name) => readYaml(gitops(`apps/${name}.yaml`));

test("files: both Applications name your repository, not YOUR-NAME", () => {
  for (const name of ["daftar-dev", "daftar-prod"]) {
    const url = app(name)?.spec?.source?.repoURL ?? "";
    assert.ok(!url.includes("YOUR-NAME"), `gitops/apps/${name}.yaml: put your repository in repoURL (it still names YOUR-NAME; git remote get-url origin shows yours)`);
    assert.equal(normalizeGitHubUrl(url), url, `gitops/apps/${name}.yaml: repoURL ${url} is not in the form https://github.com/<you>/<repo>.git`);
  }
  assert.equal(app("daftar-dev").spec.source.repoURL, app("daftar-prod").spec.source.repoURL, "dev and prod must read the same repository");
});

test("files: prod has selfHeal, dev does not", () => {
  const prod = app("daftar-prod")?.spec?.syncPolicy?.automated ?? {};
  const dev = app("daftar-dev")?.spec?.syncPolicy?.automated ?? {};
  assert.equal(prod.prune, true, "gitops/apps/daftar-prod.yaml: keep prune: true under automated");
  assert.equal(prod.selfHeal, true, "gitops/apps/daftar-prod.yaml: add selfHeal: true under automated, so a hand edit in prod is undone");
  assert.equal(dev.selfHeal, undefined, "gitops/apps/daftar-dev.yaml: leave dev without selfHeal, so run.mjs can compare the two");
});

test("files: the prod overlay runs the image the node has (newTag 1.0.0)", () => {
  const k = readYaml(gitops("overlays/prod/kustomization.yaml"));
  const img = (k?.images ?? []).find((i) => i?.name === "daftar-api");
  assert.ok(img, "gitops/overlays/prod/kustomization.yaml: keep the images entry for daftar-api");
  assert.equal(img.newTag, "1.0.0", `gitops/overlays/prod/kustomization.yaml: newTag is ${JSON.stringify(img.newTag)}; daftar-api:1.0.1 was never built, so prod sits in ImagePullBackOff. Set newTag: "1.0.0"`);
  const rep = (k?.replicas ?? []).find((r) => r?.name === "daftar-api");
  assert.equal(rep?.count, 2, "gitops/overlays/prod/kustomization.yaml: prod keeps 2 replicas");
});

test("files: prediction.json holds your guess (true or false)", () => {
  const f = file("prediction.json");
  assert.ok(fs.existsSync(f), "prediction.json is missing");
  const v = JSON.parse(fs.readFileSync(f, "utf8")).prod_manual_scale_stays;
  assert.equal(typeof v, "boolean", "prediction.json: write true or false for prod_manual_scale_stays, then commit it before you scale");
});

test("git: prediction.json is committed", { skip: filesOnly ? "KC_FILES_ONLY=1: needs git history" : !inGitRepo(here) ? "not a git repository here" : process.env.KC_PART_DIR ? "KC_PART_DIR is set: the reference build checks files, not your commits" : false }, () => {
  assert.ok(lastCommitOf(path.join(here, "prediction.json")), "prediction.json is not committed: git add it and commit, before the drift");
});

const FACTS = [
  "argocd_version", "apps_synced", "apps_healthy", "repo_matches_origin", "git_revision", "prod_image_tag",
  "prod_ready_replicas", "dev_drift_left", "dev_sync_status_after_drift", "prod_drift_reverted", "prod_revert_s",
  "prediction_prod_manual_scale_stays",
];

test("facts: the twelve c20.p1 facts exist", { skip: needsRun }, () => {
  const facts = readFacts();
  for (const f of FACTS) assert.ok(Object.hasOwn(facts, `c20.p1.${f}`), `c20.p1.${f} is missing: run ${RUN}`);
});

test("facts: both Applications are Synced and Healthy, and repoURL matches your origin", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(facts["c20.p1.apps_synced"], 2, `c20.p1.apps_synced is ${facts["c20.p1.apps_synced"]}, want 2: run ${RUN}`);
  assert.equal(facts["c20.p1.apps_healthy"], 2, `c20.p1.apps_healthy is ${facts["c20.p1.apps_healthy"]}, want 2: fix prod in Git and refresh`);
  assert.equal(facts["c20.p1.repo_matches_origin"], true, "c20.p1.repo_matches_origin is not true: repoURL must be your origin, in https form");
});

test("facts: dev keeps the drift, prod undoes it within 120 s", { skip: needsRun }, () => {
  const facts = readFacts();
  assert.equal(facts["c20.p1.dev_drift_left"], true, "c20.p1.dev_drift_left is not true: dev has no selfHeal, so the hand scale should stay");
  assert.equal(facts["c20.p1.prod_drift_reverted"], true, "c20.p1.prod_drift_reverted is not true: add selfHeal: true to daftar-prod and kubectl apply it");
  const s = facts["c20.p1.prod_revert_s"];
  assert.equal(typeof s, "number", `c20.p1.prod_revert_s is missing: run ${RUN}`);
  assert.ok(s < 120, `c20.p1.prod_revert_s is ${s}, want below 120`);
});
