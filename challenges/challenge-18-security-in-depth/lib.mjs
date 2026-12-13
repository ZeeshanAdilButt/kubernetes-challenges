// lib.mjs: shared helpers of challenge 18 (given, not changed).
//
//   import { TRIVY, trivyJson, summarize, canI } from "../lib.mjs";
//
// TRIVY pins the scanner by digest (chapter 18.2): the tag says which release, the digest
// says which bytes. Change the pin on purpose only, after checking the release feed.
// The vulnerability database lives in the Docker volume c18-trivy-cache, so it is downloaded
// once; cleanup removes it with `docker volume rm c18-trivy-cache`.
//
// summarize() and parseCanI() are pure, so part 1 and part 4 test them without a cluster.
// trivyJson() runs docker (no cluster involved); canI() runs kubectl and needs guard(18) first.

import path from "node:path";
import { docker, kubectlRun } from "../../toolkit/kube.js";

export const TRIVY = "ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb";
export const ALLOWED_PREFIX = "registry.kapra.example/";
export const TENANT = { user: "dana", group: "tenant-b-devs", ns: "tenant-b" };
export const TRIVY_CACHE = "c18-trivy-cache";

/** The docker run arguments that mount the tar's folder at /work and the cache volume. */
export function trivyRunArgs(tarPath, trivyArgs) {
  const abs = path.resolve(tarPath);
  return ["run", "--rm", "-v", `${path.dirname(abs)}:/work`, "-v", `${TRIVY_CACHE}:/root/.cache`, TRIVY, ...trivyArgs(`/work/${path.basename(abs)}`)];
}

/**
 * Scans a saved image (docker save ... -o <tar>) with the pinned Trivy and returns the parsed
 * JSON report. Only HIGH and CRITICAL findings are asked for.
 */
export function trivyJson(tarPath) {
  const out = docker(trivyRunArgs(tarPath, (input) => ["image", "--input", input, "--format", "json", "--severity", "HIGH,CRITICAL", "--quiet"]));
  try {
    return JSON.parse(out);
  } catch (err) {
    throw new Error(`trivy did not print a JSON report for ${tarPath} (${err.message})`);
  }
}

const SEVERITY_ORDER = { CRITICAL: 0, HIGH: 1 };

/**
 * A Trivy JSON report in, the triage summary out:
 *   { eosl, critical, high, fixable, findings: [{ id, pkg, severity, installed, fixed }] }
 * eosl is true only when Metadata.OS.EOSL is true (the base is past its end of life).
 * Only HIGH and CRITICAL findings count. A finding that Trivy lists twice for the same
 * package and installed version (one package found in two places) counts once.
 * fixable counts the findings with a non-empty FixedVersion. Findings are sorted by
 * severity (CRITICAL first), then id, then package.
 */
export function summarize(report) {
  const seen = new Map();
  for (const result of report?.Results ?? []) {
    for (const v of result?.Vulnerabilities ?? []) {
      const severity = String(v.Severity ?? "").toUpperCase();
      if (!(severity in SEVERITY_ORDER)) continue;
      const finding = {
        id: String(v.VulnerabilityID ?? ""),
        pkg: String(v.PkgName ?? ""),
        severity,
        installed: String(v.InstalledVersion ?? ""),
        fixed: String(v.FixedVersion ?? ""),
      };
      const key = `${finding.id}\u0000${finding.pkg}\u0000${finding.installed}`;
      if (!seen.has(key)) seen.set(key, finding);
    }
  }
  const findings = [...seen.values()].sort((a, b) =>
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.id.localeCompare(b.id) || a.pkg.localeCompare(b.pkg));
  return {
    eosl: report?.Metadata?.OS?.EOSL === true,
    critical: findings.filter((f) => f.severity === "CRITICAL").length,
    high: findings.filter((f) => f.severity === "HIGH").length,
    fixable: findings.filter((f) => f.fixed.trim() !== "").length,
    findings,
  };
}

/** The answer of `kubectl auth can-i`: "yes" or "no". Throws on anything else. */
export function parseCanI(result) {
  const first = String(result.stdout ?? "").trim().split("\n")[0].trim();
  if (first === "yes" || first === "no") return first;
  const detail = String(result.stderr ?? "").trim() || first || `exit ${result.code}`;
  throw new Error(`kubectl auth can-i gave no yes or no: ${detail}`);
}

/**
 * kubectl auth can-i <verb> <resource> -n <ns> --as=dana --as-group=tenant-b-devs.
 * Returns "yes" or "no". kubectl exits 1 for "no", which is an answer, not an error.
 */
export function canI(verb, resource, ns) {
  const r = kubectlRun(["auth", "can-i", verb, resource, "-n", ns, `--as=${TENANT.user}`, `--as-group=${TENANT.group}`], { allowFail: true });
  return parseCanI(r);
}
