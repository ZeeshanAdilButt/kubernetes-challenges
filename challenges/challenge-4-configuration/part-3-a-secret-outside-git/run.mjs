// Challenge 4, part 3: a Secret from a file Git ignores, and a scan of the repository.
//
//   node challenges/challenge-4-configuration/part-3-a-secret-outside-git/run.mjs
//
// Applies the dev overlay (prod is built, not applied), checks the ignore rule and scans every
// tracked file and the whole history for your two values and their base64. Prints counts only.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { guard, kubectlJson, kubectlRun } from "../../../toolkit/kube.js";
import { writeFacts } from "../../../toolkit/facts.js";
import { build, find, hashed, readConfig, referencedNames, waitForPods } from "../tools/config.mjs";
import { git, readDbEnv, repoRoot, scanRepository, trackedSecretManifests } from "../tools/scan.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const NS = "c4-p3-dev";
const HASH = hashed("daftar-db");

function stop(message) {
  console.error(message);
  process.exit(1);
}

guard("kc-c4");

// 2. Both db.env files must exist.
const envs = {};
for (const e of ["dev", "prod"]) {
  const file = path.join(here, "overlays", e, "db.env");
  envs[e] = { file, ...readDbEnv(file) };
  if (!envs[e].exists) stop(`overlays/${e}/db.env is missing: copy overlays/${e}/db.env.example to overlays/${e}/db.env and put a made-up value in it`);
}

// 3. Apply dev and ask the Pod whether DB_PASSWORD is set.
const applied = kubectlRun(["apply", "-k", path.join(here, "overlays", "dev")]);
if (applied.code !== 0) stop(`kubectl apply -k overlays/dev failed:\n  ${(applied.stderr || applied.stdout).trim()}`);
const rolled = kubectlRun(["-n", NS, "rollout", "status", "deployment/daftar-api", "--timeout=120s"]);
if (rolled.code !== 0) stop(`the dev Deployment did not become ready within 120 s: ${(rolled.stderr || rolled.stdout).trim()}`);
await waitForPods(NS, 1);
const cfg = await readConfig(NS);
const passwordSet = cfg?.dbPasswordSet === true;
console.log(`dev: DB_PASSWORD set in the Pod: ${passwordSet ? "yes" : "no"}`);

// 4. The Secret the dev template names.
const devSecret = referencedNames(kubectlJson(["-n", NS, "get", "deployment", "daftar-api"])).secrets[0] ?? null;
const devHashed = HASH.test(devSecret ?? "");
console.log(`dev template uses the Secret ${devSecret}`);

// 5. Build prod only.
let prodHasSecret = false;
try {
  const secret = find(build(path.join(here, "overlays", "prod")).docs, "Secret", "daftar-db");
  prodHasSecret = Boolean(secret) && HASH.test(secret.metadata.name);
} catch (err) {
  console.log(`prod build failed: ${err.message}`);
}
console.log(`prod build holds a daftar-db Secret with a hash suffix: ${prodHasSecret ? "yes" : "no"}`);

// 6. Both files ignored by Git.
const ignored = ["dev", "prod"].every((e) => git(here, ["check-ignore", "-q", envs[e].file]).code === 0);
console.log(`both db.env files ignored by Git: ${ignored ? "yes" : "no"}`);

// 7. The scan.
const root = repoRoot(here);
const scan = scanRepository(root, [envs.dev.value, envs.prod.value]);
const challengeDir = path.relative(root, path.resolve(here, "..")).split(path.sep).join("/");
const manifests = trackedSecretManifests(root, challengeDir);
console.log(`hits for your two values or their base64: ${scan.tracked} in tracked files, ${scan.history} in history`);
console.log(`tracked files in ${challengeDir} with kind Secret: ${manifests.length}`);

const facts = {
  "c4.p3.dev_secret_hashed": devHashed,
  "c4.p3.dev_db_password_set": passwordSet,
  "c4.p3.prod_build_has_secret": prodHasSecret,
  "c4.p3.secret_files_ignored": ignored,
  "c4.p3.committed_secret_hits": scan.total,
  "c4.p3.secret_manifests_tracked": manifests.length,
};
writeFacts(facts);
console.log(`wrote ${Object.keys(facts).length} facts to facts.json (c4.p3.*); no value was printed or saved`);
