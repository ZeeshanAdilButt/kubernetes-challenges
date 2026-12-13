// Lab 21.3: the checks. Fails on the starter folder and says why; passes when one base and two
// overlays run both environments as the contract says.
//
//   node --test challenges/lab-21-3-two-environments/test.mjs
//
// In order: the files of base/ and overlays/ (read with the toolkit's YAML reader), the builds
// (kubectl kustomize of each overlay), Git (ignored db.env files, no tracked Secret, the copies
// gone, and a scan of the tracked files and the whole history for your two new values), then the
// cluster: the context guard (kind-kc-c21 only), kubectl diff -k, the Deployments, GET /config
// through a port-forward, and the rollout of prod. When every check passes, the last test writes
// the l21.3 facts; l21.3.minutes only on the first full pass.
//
// KC_STATIC_ONLY=1 runs only the file checks (no cluster, no kubectl, no Git history needed).
// KC_LAB_DIR=<folder> reads the files from another folder (used to check the reference answer).

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { guard, kubectlJson } from "../../toolkit/kube.js";
import { readFacts, writeFacts } from "../../toolkit/facts.js";
import { parseAll } from "../../toolkit/yaml.js";
import {
  ENVS, HASHED_CONFIG, HASHED_DB, LAB, MODULE, OLD_PROD_PASSWORD,
  build, deployment, diffClean, getConfig, git, labDir, minutesSince, pageSizeOf, readDbEnv, replicaSets, repoTop, scanHits, templateRefs,
} from "./run.mjs";

const STATIC_ONLY = process.env.KC_STATIC_ONLY === "1";
const live = STATIC_ONLY ? { skip: "live check: needs the cluster kc-c21 (KC_STATIC_ONLY=1)" } : {};
const tool = STATIC_ONLY ? { skip: "tool check: needs kubectl kustomize (KC_STATIC_ONLY=1)" } : {};
const gitCheck = STATIC_ONLY ? { skip: "git check: needs the lab folder inside your Git repository, with its history (KC_STATIC_ONLY=1)" } : {};

const dir = labDir();
const baseDir = path.join(dir, "base");
const overlayDir = (env) => path.join(dir, "overlays", env);
const rel = (p) => path.relative(dir, p).split(path.sep).join("/") || ".";
const passed = new Set();
const measured = {};

// ---------------------------------------------------------------------------
// Reading the files

function allFiles(d) {
  if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? allFiles(path.join(d, e.name)) : [path.join(d, e.name)]));
}

function kustomization(d) {
  const f = ["kustomization.yaml", "kustomization.yml", "Kustomization"].map((n) => path.join(d, n)).find((p) => fs.existsSync(p));
  if (!f) return null;
  const doc = parseAll(fs.readFileSync(f, "utf8"))[0];
  return { file: f, k: doc && typeof doc === "object" ? doc : {} };
}

function docsOf(file) {
  assert.ok(fs.existsSync(file), `${rel(file)} is listed but does not exist`);
  return parseAll(fs.readFileSync(file, "utf8")).filter((d) => d && typeof d === "object");
}

/** "KEY=VALUE" literals of a generator, as an object. */
function literals(gen) {
  const out = {};
  for (const l of gen?.literals ?? []) {
    const s = String(l);
    const i = s.indexOf("=");
    if (i > 0) out[s.slice(0, i)] = s.slice(i + 1);
  }
  return out;
}

/** The file a generator uses for the key config.json ("config.json" or "config.json=path"), or null. */
function configFileOf(gen, d) {
  for (const f of gen?.files ?? []) {
    const s = String(f);
    const i = s.indexOf("=");
    const key = i > 0 ? s.slice(0, i) : path.basename(s);
    if (key === "config.json") return path.join(d, i > 0 ? s.slice(i + 1) : s);
  }
  return null;
}

function pageSizeIn(file) {
  assert.ok(fs.existsSync(file), `${rel(file)} does not exist`);
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")).pageSize;
  } catch (err) {
    assert.fail(`${rel(file)} is not valid JSON (${err.message})`);
  }
}

/** What the base says, from its files. */
function readBase() {
  assert.ok(fs.existsSync(baseDir), "base/ does not exist yet: build one base and two overlays");
  const kz = kustomization(baseDir);
  assert.ok(kz, "base/kustomization.yaml does not exist yet: the base lists its resources and generates daftar-config");
  const resources = (kz.k.resources ?? []).map(String);
  const docs = resources.flatMap((r) => docsOf(path.join(baseDir, r)).map((obj) => ({ file: r, obj })));
  const deploys = docs.filter(({ obj }) => obj.kind === "Deployment" && obj.metadata?.name === "daftar-api");
  assert.equal(deploys.length, 1, `base/kustomization.yaml: the resources should hold the Deployment daftar-api once (found ${deploys.length})`);
  const services = docs.filter(({ obj }) => obj.kind === "Service" && obj.metadata?.name === "daftar-api");
  assert.equal(services.length, 1, `base/kustomization.yaml: the resources should hold the Service daftar-api once (found ${services.length})`);
  const plain = docs.filter(({ obj }) => obj.kind === "ConfigMap" && obj.metadata?.name === "daftar-config");
  assert.equal(plain.length, 0, `base/${plain[0]?.file}: a plain ConfigMap daftar-config gets no hash and does not roll the Pods; generate it instead`);
  const gen = (kz.k.configMapGenerator ?? []).find((g) => g?.name === "daftar-config");
  assert.ok(gen, "base/kustomization.yaml: no configMapGenerator for daftar-config");
  const lit = literals(gen);
  assert.equal(lit.LOG_LEVEL, "info", "base/kustomization.yaml: the base's daftar-config should hold LOG_LEVEL=info");
  const cfgFile = configFileOf(gen, baseDir);
  assert.ok(cfgFile, "base/kustomization.yaml: daftar-config should hold a config.json from a file");
  pageSizeIn(cfgFile);
  const d = deploys[0].obj;
  return { kz, d, deployFile: deploys[0].file, logLevel: lit.LOG_LEVEL, cfgFile, replicas: d.spec?.replicas ?? 1, image: d.spec?.template?.spec?.containers?.[0]?.image };
}

/** The replicas a patch sets on the Deployment daftar-api, or undefined. */
function patchReplicas(p, d) {
  if (p?.target?.name && p.target.name !== "daftar-api") return undefined;
  let docs = [];
  if (typeof p === "string") docs = docsOf(path.join(d, p));
  else if (p?.path) docs = docsOf(path.join(d, p.path));
  else if (typeof p?.patch === "string") docs = parseAll(p.patch).filter(Boolean);
  let out;
  for (const doc of docs) {
    if (Array.isArray(doc)) {
      for (const op of doc) if (op?.path === "/spec/replicas" && ["replace", "add"].includes(op.op)) out = op.value;
    } else if ((doc.kind === "Deployment" || p?.target) && (doc.metadata?.name ?? p?.target?.name) === "daftar-api" && doc.spec?.replicas !== undefined) {
      out = doc.spec.replicas;
    }
  }
  return out;
}

/** What one overlay makes of the base, from the files (the build itself is checked with kubectl kustomize). */
function readOverlay(env) {
  const d = overlayDir(env);
  assert.ok(fs.existsSync(d), `overlays/${env} does not exist yet: build one base and two overlays`);
  const kz = kustomization(d);
  assert.ok(kz, `overlays/${env}/kustomization.yaml does not exist yet`);
  const k = kz.k;
  const base = readBase();
  const resources = (k.resources ?? []).map(String);
  assert.ok(resources.some((r) => path.resolve(d, r) === path.resolve(baseDir)), `overlays/${env}/kustomization.yaml: the resources do not list the base`);
  let replicas = base.replicas;
  for (const p of [...(k.patchesStrategicMerge ?? []), ...(k.patches ?? [])]) {
    const r = patchReplicas(p, d);
    if (r !== undefined) replicas = r;
  }
  for (const r of k.replicas ?? []) if (r?.name === "daftar-api" && r.count !== undefined) replicas = r.count;
  let logLevel = base.logLevel;
  let cfgFile = base.cfgFile;
  const gen = (k.configMapGenerator ?? []).find((g) => g?.name === "daftar-config");
  if (gen) {
    assert.ok(["merge", "replace"].includes(gen.behavior), `overlays/${env}/kustomization.yaml: daftar-config is generated a second time instead of changing the base's (behavior)`);
    const lit = literals(gen);
    if (gen.behavior === "replace") logLevel = lit.LOG_LEVEL;
    else if (lit.LOG_LEVEL !== undefined) logLevel = lit.LOG_LEVEL;
    const f = configFileOf(gen, d);
    if (f) cfgFile = f;
    else if (gen.behavior === "replace") cfgFile = null;
  }
  let image = base.image;
  for (const i of k.images ?? []) {
    if (i?.name !== "daftar-api" && i?.name !== String(base.image).split(":")[0]) continue;
    image = `${i.newName ?? String(base.image).split(":")[0]}:${i.newTag ?? String(base.image).split(":")[1]}`;
  }
  const sg = (k.secretGenerator ?? []).find((g) => g?.name === "daftar-db");
  assert.ok(sg, `overlays/${env}/kustomization.yaml: no secretGenerator for daftar-db, so the Pods name a Secret that does not exist`);
  const envs = [...(sg.envs ?? []), ...(sg.env ? [sg.env] : [])].map(String);
  assert.ok(envs.some((e) => path.basename(e) === "db.env"), `overlays/${env}/kustomization.yaml: daftar-db should be generated from db.env (envs)`);
  return { k, namespace: k.namespace, replicas, logLevel, pageSize: cfgFile ? pageSizeIn(cfgFile) : undefined, image, dbEnv: path.join(d, envs.find((e) => path.basename(e) === "db.env")) };
}

function checkOverlay(env) {
  const want = ENVS[env];
  const o = readOverlay(env);
  const where = `overlays/${env}`;
  assert.equal(o.namespace, want.ns, `${where}: namespace should be ${want.ns}`);
  assert.equal(o.replicas, want.replicas, `${where}: the Deployment would run ${o.replicas} replicas, the contract says ${want.replicas}`);
  assert.equal(o.logLevel, want.logLevel, `${where}: LOG_LEVEL would be ${o.logLevel}, the contract says ${want.logLevel}`);
  assert.equal(o.pageSize, want.pageSize, `${where}: config.json would say pageSize ${o.pageSize}, the contract says ${want.pageSize}`);
  assert.equal(o.image, "daftar-api:1.0.0", `${where}: the image would be ${o.image}; both environments run daftar-api:1.0.0 from the base`);
  const db = readDbEnv(o.dbEnv);
  assert.ok(db.exists, `${rel(o.dbEnv)} does not exist yet: write DB_PASSWORD=<a made-up value> in it, after .gitignore`);
}

// ---------------------------------------------------------------------------
// The files

test("overlays/dev and overlays/prod exist", () => {
  for (const env of ["dev", "prod"]) {
    assert.ok(fs.existsSync(overlayDir(env)), `overlays/${env} does not exist yet: build one base and two overlays`);
    assert.ok(kustomization(overlayDir(env)), `overlays/${env}/kustomization.yaml does not exist yet`);
  }
  passed.add("overlays");
});

test("the base holds the Deployment and the Service once, with no namespace, and generates daftar-config", () => {
  const base = readBase();
  const kzText = fs.readFileSync(base.kz.file, "utf8");
  assert.match(kzText, /configMapGenerator/, "base/kustomization.yaml: no configMapGenerator");
  for (const f of allFiles(baseDir).filter((n) => /\.ya?ml$/.test(n))) {
    for (const obj of parseAll(fs.readFileSync(f, "utf8")).filter((x) => x && typeof x === "object")) {
      assert.equal(obj.metadata?.namespace, undefined, `${rel(f)}: ${obj.kind} ${obj.metadata?.name} names a namespace; the base must not, or the overlays' patches find no match`);
    }
  }
  const d = base.d;
  assert.deepEqual(d.spec?.selector?.matchLabels, { app: "daftar-api" }, `base/${base.deployFile}: the selector should stay app: daftar-api (a selector cannot change after the Deployment exists)`);
  assert.equal(d.spec?.template?.metadata?.labels?.app, "daftar-api", `base/${base.deployFile}: the Pod label should stay app: daftar-api`);
  assert.equal(base.image, "daftar-api:1.0.0", `base/${base.deployFile}: image is ${base.image}; the contract runs daftar-api:1.0.0 in both environments`);
  const refs = templateRefs(d.spec?.template?.spec);
  assert.ok(refs.configMaps.includes("daftar-config"), `base/${base.deployFile}: the Pods should read daftar-config`);
  assert.ok(refs.secrets.includes("daftar-db"), `base/${base.deployFile}: DB_PASSWORD should come from the Secret daftar-db`);
  passed.add("base");
});

test("no overlay holds a copy of the Deployment", () => {
  assert.ok(fs.existsSync(path.join(dir, "overlays")), "overlays/ does not exist yet: build one base and two overlays");
  for (const f of allFiles(path.join(dir, "overlays"))) {
    assert.ok(!/^\s*containers:/m.test(fs.readFileSync(f, "utf8")), `${rel(f)} holds containers: a copy of the Deployment; keep it in the base and patch only what differs`);
  }
  passed.add("no-copy");
});

test("the dev overlay: daftar-dev, 1 replica, LOG_LEVEL debug, pageSize 5, image from the base", () => {
  checkOverlay("dev");
  passed.add("dev-files");
});

test("the prod overlay: daftar-prod, 3 replicas, LOG_LEVEL warn, pageSize 40, image from the base", () => {
  checkOverlay("prod");
  passed.add("prod-files");
});

test(".gitignore in the lab folder ignores db.env, and no Secret manifest sits in base/ or overlays/", () => {
  const gi = path.join(dir, ".gitignore");
  assert.ok(fs.existsSync(gi), ".gitignore does not exist in the lab folder: write it before any db.env");
  const lines = fs.readFileSync(gi, "utf8").split(/\r?\n/).map((l) => l.trim());
  assert.ok(lines.some((l) => ["db.env", "/**/db.env", "**/db.env", "*.env"].includes(l)), ".gitignore in the lab folder has no line for db.env");
  for (const f of [...allFiles(baseDir), ...allFiles(path.join(dir, "overlays"))]) {
    assert.ok(!/^\s*kind:\s*["']?Secret["']?\s*$/m.test(fs.readFileSync(f, "utf8")), `${rel(f)} holds kind: Secret: a Secret manifest ends up in Git; generate daftar-db from db.env`);
  }
  passed.add("ignore-file");
});

test("each db.env holds DB_PASSWORD with 8 or more characters, and the prod value is new", () => {
  for (const env of ["dev", "prod"]) {
    const file = path.join(overlayDir(env), "db.env");
    const db = readDbEnv(file);
    assert.ok(db.exists, `overlays/${env}/db.env does not exist yet`);
    assert.ok(!db.hasCR, `overlays/${env}/db.env has Windows line endings (a carriage return would become part of the password); save it with LF`);
    assert.ok(db.value !== null, `overlays/${env}/db.env has no line DB_PASSWORD=<a made-up value>`);
    assert.ok(db.value.length >= 8, `overlays/${env}/db.env: DB_PASSWORD holds ${db.value.length} characters; use a made-up value of 8 or more`);
    if (env === "prod") {
      assert.notEqual(db.value, OLD_PROD_PASSWORD, "overlays/prod/db.env holds the committed value of prod/secret.yaml: it is in Git history, so choose a new made-up value");
      measured.prod_password_changed = true;
    }
  }
  passed.add("db-env");
});

// ---------------------------------------------------------------------------
// The builds (kubectl kustomize needs kubectl, not the cluster)

test("kubectl kustomize builds both overlays, with hashed daftar-config and daftar-db the Deployment refers to", tool, () => {
  for (const [env, want] of Object.entries(ENVS)) {
    const b = build(overlayDir(env));
    assert.equal(b.code, 0, `kubectl kustomize overlays/${env} failed: ${b.stderr}`);
    const deploys = b.docs.filter((o) => o.kind === "Deployment");
    assert.equal(deploys.length, 1, `overlays/${env}: the build holds ${deploys.length} Deployments, expected 1`);
    const d = deploys[0];
    assert.equal(d.metadata?.namespace, want.ns, `overlays/${env}: the Deployment is in ${d.metadata?.namespace}, expected ${want.ns}`);
    assert.equal(d.spec?.replicas, want.replicas, `overlays/${env}: the build has replicas: ${d.spec?.replicas}, expected ${want.replicas}`);
    assert.equal(d.spec?.template?.spec?.containers?.[0]?.image, "daftar-api:1.0.0", `overlays/${env}: the build runs ${d.spec?.template?.spec?.containers?.[0]?.image}, expected daftar-api:1.0.0`);
    const cms = b.docs.filter((o) => o.kind === "ConfigMap" && HASHED_CONFIG.test(o.metadata?.name ?? ""));
    assert.equal(cms.length, 1, `overlays/${env}: the build should hold one ConfigMap daftar-config- plus a hash (found ${b.docs.filter((o) => o.kind === "ConfigMap").map((o) => o.metadata.name).join(", ") || "none"})`);
    assert.equal(cms[0].data?.LOG_LEVEL, want.logLevel, `overlays/${env}: the built ConfigMap has LOG_LEVEL ${cms[0].data?.LOG_LEVEL}, expected ${want.logLevel}`);
    assert.equal(pageSizeOf(cms[0]), want.pageSize, `overlays/${env}: the built config.json has pageSize ${pageSizeOf(cms[0])}, expected ${want.pageSize}`);
    const secrets = b.docs.filter((o) => o.kind === "Secret" && HASHED_DB.test(o.metadata?.name ?? ""));
    assert.equal(secrets.length, 1, `overlays/${env}: the build should hold one Secret daftar-db- plus a hash`);
    const refs = templateRefs(d.spec.template.spec);
    assert.ok(refs.configMaps.length > 0 && refs.configMaps.every((n) => n === cms[0].metadata.name), `overlays/${env}: the Deployment refers to ${refs.configMaps.join(", ")}, not to ${cms[0].metadata.name}`);
    assert.ok(refs.secrets.length > 0 && refs.secrets.every((n) => n === secrets[0].metadata.name), `overlays/${env}: the Deployment refers to ${refs.secrets.join(", ")}, not to ${secrets[0].metadata.name}`);
  }
  passed.add("build");
});

// ---------------------------------------------------------------------------
// Git

test("git ignores both db.env files, tracks none and no Secret, and dev/ and prod/ are gone", gitCheck, () => {
  assert.ok(repoTop(dir), `${dir} is not inside a Git repository: work in your clone of the course repository`);
  for (const env of ["dev", "prod"]) {
    const r = git(["check-ignore", "-q", `overlays/${env}/db.env`], dir);
    assert.equal(r.code, 0, `git does not ignore overlays/${env}/db.env (git check-ignore -v overlays/${env}/db.env)`);
  }
  const tracked = git(["ls-files", "-z"], dir).stdout.split("\0").filter(Boolean).filter((f) => !f.startsWith("reference/"));
  const envFiles = tracked.filter((f) => path.basename(f) === "db.env");
  assert.deepEqual(envFiles, [], `Git tracks ${envFiles.join(", ")}: git rm --cached it, and choose a new value`);
  const copies = tracked.filter((f) => f.startsWith("dev/") || f.startsWith("prod/"));
  assert.deepEqual(copies, [], `Git still tracks ${copies.length} files of the copies (${copies.slice(0, 3).join(", ")}): git rm -r dev prod`);
  for (const f of tracked) {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) continue;
    assert.ok(!/^\s*kind:\s*["']?Secret["']?\s*$/m.test(fs.readFileSync(p, "utf8")), `Git tracks ${f}, which holds kind: Secret`);
  }
  for (const d of ["dev", "prod"]) assert.ok(!fs.existsSync(path.join(dir, d)), `${d}/ still exists on disk: the overlays replace it (git rm -r dev prod)`);
  passed.add("git");
});

test("0 hits for your two new values, and their base64, in tracked files and in the whole history", gitCheck, () => {
  const top = repoTop(dir);
  assert.ok(top, `${dir} is not inside a Git repository`);
  let hits = 0;
  const where = [];
  for (const env of ["dev", "prod"]) {
    const db = readDbEnv(path.join(overlayDir(env), "db.env"));
    assert.ok(db.value, `overlays/${env}/db.env has no DB_PASSWORD value to scan for`);
    for (const [label, v] of [["value", db.value], ["base64", Buffer.from(db.value).toString("base64")]]) {
      const h = scanHits(v, top);
      hits += h.tracked + h.history;
      if (h.tracked) where.push(`the ${env} ${label} in ${h.tracked} tracked lines`);
      if (h.history) where.push(`the ${env} ${label} ${h.history} times in git log --all -p`);
    }
  }
  measured.committed_secret_hits = hits;
  assert.equal(hits, 0, `${hits} hits: ${where.join("; ")}. A value that reached Git is spent: choose a new one, and remove the file from Git`);
  passed.add("scan");
});

// ---------------------------------------------------------------------------
// The cluster

let guardOk = false;

function needGuard() {
  if (!guardOk) assert.fail("the context guard did not pass (see the first live check)");
}

test("live: the context guard passes and start.mjs has run", live, () => {
  guard(MODULE);
  guardOk = true;
  assert.ok(readFacts()[`l${LAB}.started_at`], "no l21.3.started_at in facts.json: run start.mjs first");
  passed.add("guard");
});

test("live: kubectl diff -k on each overlay prints nothing", live, () => {
  needGuard();
  for (const env of ["dev", "prod"]) {
    assert.ok(diffClean(overlayDir(env)), `kubectl diff -k overlays/${env} shows a difference: apply the overlay, and change files, not the cluster`);
  }
  passed.add("diff");
});

test("live: dev runs 1 Pod and prod 3, both rolled out, both reading hashed daftar-config and daftar-db", live, () => {
  needGuard();
  for (const [env, want] of Object.entries(ENVS)) {
    const d = deployment(want.ns);
    assert.ok(d, `no Deployment daftar-api in ${want.ns}: kubectl apply -k overlays/${env}`);
    const st = d.status ?? {};
    assert.equal(st.availableReplicas ?? 0, want.replicas, `${want.ns}: ${st.availableReplicas ?? 0} available replicas, expected ${want.replicas} (kubectl get pods -n ${want.ns})`);
    assert.equal(st.updatedReplicas ?? 0, d.spec.replicas, `${want.ns}: ${st.updatedReplicas ?? 0} of ${d.spec.replicas} Pods run the newest template; wait for kubectl -n ${want.ns} rollout status deployment/daftar-api`);
    const refs = templateRefs(d.spec.template.spec);
    assert.ok(refs.configMaps.length > 0 && refs.configMaps.every((n) => HASHED_CONFIG.test(n)), `${want.ns}: the Pod template names ConfigMap ${refs.configMaps.join(", ") || "none"}; expected daftar-config- plus a hash`);
    assert.ok(refs.secrets.length > 0 && refs.secrets.every((n) => HASHED_DB.test(n)), `${want.ns}: the Pod template names Secret ${refs.secrets.join(", ") || "none"}; expected daftar-db- plus a hash`);
    if (env === "prod") measured.prod_ready_replicas = st.readyReplicas ?? 0;
  }
  passed.add("deployments");
});

test("live: GET /config says debug and 5 in dev, warn and 40 in prod, and dbPasswordSet true in both", live, async () => {
  needGuard();
  for (const [env, want] of Object.entries(ENVS)) {
    const cfg = await getConfig(want.ns);
    assert.equal(cfg.logLevel, want.logLevel, `${want.ns}: GET /config says logLevel ${cfg.logLevel}, expected ${want.logLevel}`);
    assert.equal(cfg.config?.pageSize, want.pageSize, `${want.ns}: GET /config says pageSize ${cfg.config?.pageSize}, expected ${want.pageSize}`);
    assert.equal(cfg.dbPasswordSet, true, `${want.ns}: GET /config says dbPasswordSet ${cfg.dbPasswordSet}; DB_PASSWORD is empty or missing`);
    measured[`${env}_log_level`] = cfg.logLevel;
    if (env === "prod") measured.prod_page_size = cfg.config?.pageSize;
  }
  passed.add("config");
});

test("live: the change to pageSize 40 rolled the prod Pods", live, () => {
  needGuard();
  const { owned, current } = replicaSets(ENVS.prod.ns);
  assert.ok(owned.length >= 2, `daftar-prod: the Deployment owns ${owned.length} ReplicaSet; a change that rolls the Pods makes a new one`);
  assert.ok(current, "daftar-prod: no ReplicaSet matches the Deployment's current revision");
  const names = templateRefs(current.spec.template.spec).configMaps;
  assert.ok(names.length > 0, "daftar-prod: the current ReplicaSet names no ConfigMap");
  for (const name of names) {
    const cm = kubectlJson(["get", "configmap", name, "-n", ENVS.prod.ns]);
    assert.equal(pageSizeOf(cm), 40, `daftar-prod: the current Pods read ConfigMap ${name} with pageSize ${pageSizeOf(cm)}, expected 40; change overlays/prod/config.json and apply the overlay`);
  }
  passed.add("rollout");
});

test("live: every check passed, facts written", live, () => {
  const want = ["overlays", "base", "no-copy", "dev-files", "prod-files", "ignore-file", "db-env", "build", "git", "scan", "guard", "diff", "deployments", "config", "rollout"];
  const missing = want.filter((w) => !passed.has(w));
  assert.deepEqual(missing, [], `fix the failed checks above first; no facts written (failed: ${missing.join(", ")})`);
  const facts = readFacts();
  const add = {
    [`l${LAB}.dev_log_level`]: measured.dev_log_level,
    [`l${LAB}.prod_log_level`]: measured.prod_log_level,
    [`l${LAB}.prod_page_size`]: measured.prod_page_size,
    [`l${LAB}.prod_ready_replicas`]: measured.prod_ready_replicas,
    [`l${LAB}.committed_secret_hits`]: measured.committed_secret_hits,
    [`l${LAB}.prod_password_changed`]: measured.prod_password_changed === true,
    [`l${LAB}.passed`]: true,
  };
  if (facts[`l${LAB}.minutes`] === undefined) add[`l${LAB}.minutes`] = minutesSince(facts[`l${LAB}.started_at`]);
  writeFacts(add);
});
