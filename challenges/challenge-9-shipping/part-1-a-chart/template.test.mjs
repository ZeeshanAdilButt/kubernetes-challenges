// template.test.mjs: renders the daftar-api chart with `helm template` and checks what it makes.
// Needs Helm 4 and no cluster, so it runs on your laptop and in the CI job (part 2).
//
//   node --test challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs
//
// The checks read the rendered text with regular expressions and indentation, so they need no
// YAML library. Lines are split on \r?\n, so CRLF files on Windows do not break them.
// Six tests are given. You write the seventh (the last one in this file).

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const chart = path.join(here, "chart", "daftar-api");

/** helm template t <chart> <args>, as text. A failed render fails the test with Helm's first error line. */
export function render(args = []) {
  try {
    return execFileSync("helm", ["template", "t", chart, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    if (err.code === "ENOENT") assert.fail("helm is not installed or not on the PATH: install Helm 4 and check it with helm version");
    const first = String(err.stderr ?? err.message).split(/\r?\n/).find((l) => l.trim()) ?? "(no error text)";
    assert.fail(`helm template failed: fix helm lint first\n${first}`);
  }
}

/** The first document of the rendered text that has a top-level `kind: <kind>` line. */
export function doc(text, kind) {
  const docs = text.split(/^---\r?$/m);
  const found = docs.find((d) => new RegExp(`^kind: ${kind}\\s*$`, "m").test(d));
  assert.ok(found, `the rendered chart has no ${kind}`);
  return found;
}

/**
 * The lines nested under the first line `<key>:` (at any depth) in the text, as one string.
 * Pass several keys to go deeper: section(d, "template", "metadata", "labels").
 */
export function section(text, ...keys) {
  let lines = text.split(/\r?\n/);
  for (const key of keys) {
    const i = lines.findIndex((l) => new RegExp(`^\\s*(- )?${key}:\\s*$`).test(l));
    if (i === -1) return "";
    const indent = lines[i].match(/^\s*/)[0].length + (lines[i].trimStart().startsWith("- ") ? 2 : 0);
    const out = [];
    for (const l of lines.slice(i + 1)) {
      if (l.trim() === "") continue;
      if (l.match(/^\s*/)[0].length <= indent) break;
      out.push(l);
    }
    lines = out;
  }
  return lines.join("\n");
}

/** The `key: value` pairs written directly in a section, as an object. */
function pairs(text) {
  const out = {};
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return out;
  const indent = Math.min(...lines.map((l) => l.match(/^\s*/)[0].length));
  for (const l of lines) {
    if (l.match(/^\s*/)[0].length !== indent) continue;
    const m = l.trim().match(/^([^:]+):\s*(.*)$/);
    if (m && m[2] !== "") out[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  return out;
}

const DIGEST = `sha256:${"a".repeat(64)}`;

describe("helm template", () => {
  test("defaults: image by tag and the probe paths", () => {
    const d = doc(render(["--show-only", "templates/deployment.yaml"]), "Deployment");
    assert.match(d, /^\s+image: daftar-api:1\.0\.0\s*$/m, "the Deployment should use image daftar-api:1.0.0 by default");
    const readiness = section(d, "readinessProbe");
    const liveness = section(d, "livenessProbe");
    assert.ok(readiness, "the Deployment has no readinessProbe");
    assert.match(readiness, /path: \/ready\s*$/m, `readinessProbe checks ${(readiness.match(/path: (\S+)/) ?? [])[1] ?? "nothing"}; it should read .Values.probes.readiness.path (/ready)`);
    assert.match(liveness, /path: \/health\s*$/m, "livenessProbe should check /health (.Values.probes.liveness.path)");
  });

  test("defaults: resources from values", () => {
    const d = doc(render(["--show-only", "templates/deployment.yaml"]), "Deployment");
    const resources = section(d, "resources");
    assert.ok(resources, "no resources in the rendered Deployment: values.yaml has them, but the template never renders them");
    assert.match(section(resources, "limits"), /memory: 128Mi\s*$/m, "resources.limits.memory should be 128Mi, as in values.yaml");
    assert.match(section(resources, "requests"), /cpu: 100m\s*$/m, "resources.requests.cpu should be 100m, as in values.yaml");
  });

  test("replicaCount from --set", () => {
    const d = doc(render(["--set", "replicaCount=3", "--show-only", "templates/deployment.yaml"]), "Deployment");
    assert.match(d, /^\s+replicas: 3\s*$/m, "--set replicaCount=3 should render replicas: 3");
  });

  test("memory limit from --set", () => {
    const d = doc(render(["--set", "resources.limits.memory=256Mi", "--show-only", "templates/deployment.yaml"]), "Deployment");
    const resources = section(d, "resources");
    assert.ok(resources, "no resources in the rendered Deployment: values.yaml has them, but the template never renders them");
    assert.match(section(resources, "limits"), /memory: 256Mi\s*$/m, "--set resources.limits.memory=256Mi should render memory: 256Mi under limits");
  });

  test("image by digest", () => {
    const text = render(["--set", `image.digest=${DIGEST}`]);
    const deploy = doc(text, "Deployment");
    const pod = doc(text, "Pod");
    const want = new RegExp(`^\\s+image: daftar-api@${DIGEST}\\s*$`, "m");
    assert.doesNotMatch(deploy, /daftar-api:1\.0\.0/, "image.digest is set but the image is still daftar-api:1.0.0");
    assert.match(deploy, want, `the Deployment should use image daftar-api@${DIGEST}`);
    assert.match(pod, want, `the test Pod should use image daftar-api@${DIGEST} too`);
  });

  test("Service selects the Pods", () => {
    const text = render();
    const selector = pairs(section(doc(text, "Service"), "spec", "selector"));
    const labels = pairs(section(doc(text, "Deployment"), "template", "metadata", "labels"));
    for (const key of ["app.kubernetes.io/name", "app.kubernetes.io/instance"]) {
      assert.ok(labels[key], `the Pod template has no label ${key}`);
      assert.equal(selector[key], labels[key], `the Service selects ${key}=${selector[key]}, the Pods carry ${key}=${labels[key]}`);
    }
    assert.match(doc(text, "Service"), /targetPort: 8080\s*$/m, "the Service should send to targetPort 8080");
  });

  test("the Service port comes from values", () => {
    assert.fail("write this test: render with --set service.port=8081 and check the Service");
  });
});
