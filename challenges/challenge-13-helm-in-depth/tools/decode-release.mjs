// tools/decode-release.mjs: reads one Helm release record, the Secret Helm keeps per revision.
//
//   node challenges/challenge-13-helm-in-depth/tools/decode-release.mjs <release> -n <namespace> [--revision <n>] [--json]
//
// It reads the Secret sh.helm.release.v1.<release>.v<n> (default: the newest revision) and
// decodes data.release: base64 (Kubernetes), base64 again (Helm), gunzip, JSON. It prints the
// name, revision, namespace, status, description, apply method, the keys of the values you
// set, and one line per hook. With --json it prints the whole decoded record. It only reads.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { guard, kubectlJson } from "../../../toolkit/kube.js";

/** Decodes the data.release field of a Helm release Secret into the release object. */
export function decodeReleaseData(b64) {
  const helmText = Buffer.from(b64, "base64").toString("utf8");
  let raw = Buffer.from(helmText, "base64");
  if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
  return JSON.parse(raw.toString("utf8"));
}

/** The hooks of a decoded release as { name, events, weight, phase }. */
export function hookSummary(release) {
  return (release.hooks ?? []).map((h) => ({
    name: h.name,
    events: h.events ?? [],
    weight: h.weight ?? 0,
    phase: h.last_run?.phase ?? h.lastRun?.phase ?? "",
  }));
}

/** The release Secret of one revision (default: the newest), or null. */
export function releaseSecret(release, namespace, revision) {
  const list = kubectlJson(["get", "secrets", "-n", namespace, "-l", `owner=helm,name=${release}`]).items;
  if (!list.length) return null;
  if (revision !== undefined) return list.find((s) => Number(s.metadata.labels?.version) === Number(revision)) ?? null;
  return list.sort((a, b) => Number(a.metadata.labels?.version) - Number(b.metadata.labels?.version)).at(-1);
}

function isMain() {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  guard(13);
  const args = process.argv.slice(2);
  const usage = "usage: node challenges/challenge-13-helm-in-depth/tools/decode-release.mjs <release> -n <namespace> [--revision <n>] [--json]";
  const release = args.find((a, i) => !a.startsWith("-") && !["-n", "--namespace", "--revision"].includes(args[i - 1]));
  const ni = Math.max(args.indexOf("-n"), args.indexOf("--namespace"));
  const ri = args.indexOf("--revision");
  const namespace = ni >= 0 ? args[ni + 1] : undefined;
  const revision = ri >= 0 ? args[ri + 1] : undefined;
  if (!release || !namespace) {
    console.error(usage);
    process.exit(1);
  }
  const secret = releaseSecret(release, namespace, revision);
  if (!secret) {
    console.error(`no release Secret for ${release} in ${namespace}${revision ? ` at revision ${revision}` : ""}`);
    process.exit(1);
  }
  const rel = decodeReleaseData(secret.data.release);
  if (args.includes("--json")) {
    console.log(JSON.stringify(rel, null, 2));
  } else {
    console.log(`secret:       ${secret.metadata.name}`);
    console.log(`name:         ${rel.name}`);
    console.log(`version:      ${rel.version}`);
    console.log(`namespace:    ${rel.namespace}`);
    console.log(`status:       ${rel.info?.status}`);
    console.log(`description:  ${rel.info?.description}`);
    console.log(`apply_method: ${rel.apply_method ?? rel.applyMethod ?? "(not recorded)"}`);
    console.log(`config keys:  ${Object.keys(rel.config ?? {}).join(", ") || "(none)"}`);
    for (const h of hookSummary(rel)) console.log(`hook:         ${h.name}   events ${h.events.join(",")}   weight ${h.weight}   last run ${h.phase || "never"}`);
  }
}
