// Tests for toolkit/check-setup.mjs with a fake command runner. No Docker needed.

import assert from "node:assert/strict";
import { test } from "node:test";
import { formatLine, runChecks } from "./check-setup.mjs";

function runner(answers) {
  return (tool, args) => {
    const key = `${tool} ${args.join(" ")}`;
    const a = answers[key];
    if (a === undefined) return { code: 127, stdout: "", stderr: `${tool}: command not found` };
    return typeof a === "string" ? { code: 0, stdout: `${a}\n`, stderr: "" } : a;
  };
}

const good = {
  "docker version --format {{.Server.Version}}": "29.1.2",
  "docker info --format {{.CgroupVersion}}": "2",
  "docker info --format {{.MemTotal}}": String(Math.round(7.6 * 1024 * 1024 * 1024)),
  "docker info --format {{.DockerRootDir}}": "/var/lib/docker",
  "kind version": "kind v0.33.0 go1.25.4 linux/amd64",
  "kubectl version --client -o json": JSON.stringify({ clientVersion: { major: "1", minor: "37", gitVersion: "v1.37.2" } }),
  "kubectl config current-context": "kind-kc-c0",
};
const statfs = () => ({ bavail: 50e9 / 4096, bsize: 4096 });

test("a good machine: no FAIL, every fact written", () => {
  const { lines, facts } = runChecks({ run: runner(good), nodeVersion: "24.11.1", statfs, exists: () => true });
  assert.deepEqual(lines.map((l) => l.label), ["Node.js 24", "Docker engine reachable", "Docker cgroup version 2", "kind v0.33.0", "kubectl 1.36 to 1.38", "Memory Docker can use", "Free disk for Docker", "Current kubectl context"]);
  assert.deepEqual(lines.map((l) => l.status), ["ok", "ok", "ok", "ok", "ok", "info", "ok", "info"]);
  assert.deepEqual(facts, {
    "c0.p1.node_major": 24,
    "c0.p1.docker_engine_version": "29.1.2",
    "c0.p1.cgroup_version": 2,
    "c0.p1.kind_version": "v0.33.0",
    "c0.p1.kubectl_client_version": "v1.37.2",
    "c0.p1.docker_mem_total_mb": 7782,
    "c0.p1.disk_free_gb": 50,
    "c0.p1.failed_checks": 0,
  });
  assert.equal(lines[7].detail, "kind-kc-c0");
});

test("cgroup v1, an old kind, Node 22 and no context", () => {
  const answers = { ...good, "docker info --format {{.CgroupVersion}}": "1", "kind version": "kind v0.31.0 go1.24 linux/amd64", "kubectl config current-context": { code: 1, stdout: "", stderr: "error: current-context is not set" } };
  const { lines, facts } = runChecks({ run: runner(answers), nodeVersion: "22.12.0", statfs, exists: () => true });
  const by = Object.fromEntries(lines.map((l) => [l.label, l]));
  assert.equal(by["Node.js 24"].status, "FAIL");
  assert.equal(by["Docker cgroup version 2"].status, "FAIL");
  assert.match(by["Docker cgroup version 2"].detail, /use the Codespace path/);
  assert.match(by["kind v0.33.0"].detail, /found v0\.31\.0/);
  assert.equal(by["Current kubectl context"].detail, "none set");
  assert.equal(facts["c0.p1.failed_checks"], 3);
  assert.equal(facts["c0.p1.cgroup_version"], 1);
});

test("no Docker and no tools", () => {
  const { lines, facts } = runChecks({ run: runner({}), nodeVersion: "24.0.0", statfs, exists: () => false, repoDir: "/repo" });
  assert.deepEqual(lines.map((l) => l.status), ["ok", "FAIL", "FAIL", "FAIL", "FAIL", "info", "ok", "info"]);
  assert.equal(facts["c0.p1.docker_engine_version"], null);
  assert.equal(facts["c0.p1.kind_version"], null);
  assert.equal(facts["c0.p1.failed_checks"], 4);
});

test("Docker Desktop: the root dir is inside the VM, so the repository disk is measured; low disk is info", () => {
  const seen = [];
  const small = (dir) => { seen.push(dir); return { bavail: 4e9 / 4096, bsize: 4096 }; };
  const { lines } = runChecks({ run: runner(good), nodeVersion: "24.11.1", statfs: small, exists: () => false, repoDir: "/Users/me/kubernetes-challenges" });
  const disk = lines.find((l) => l.label === "Free disk for Docker");
  assert.equal(disk.status, "info");
  assert.match(disk.detail, /4 GB free .*inside its VM.*low disk can make kind create cluster fail/);
  assert.deepEqual(seen, ["/Users/me/kubernetes-challenges"]);
});

test("kubectl 1.39 fails; 1.36 passes", () => {
  const v = (minor) => ({ ...good, "kubectl version --client -o json": JSON.stringify({ clientVersion: { minor, gitVersion: `v1.${minor}.0` } }) });
  assert.equal(runChecks({ run: runner(v("39")), nodeVersion: "24.1.0", statfs, exists: () => true }).lines[4].status, "FAIL");
  assert.equal(runChecks({ run: runner(v("36+")), nodeVersion: "24.1.0", statfs, exists: () => true }).lines[4].status, "ok");
});

test("formatLine aligns the columns", () => {
  assert.equal(formatLine({ status: "ok", label: "kind v0.33.0", detail: "v0.33.0" }), "kind v0.33.0                   ok     v0.33.0");
});
