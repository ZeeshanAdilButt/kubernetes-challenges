// Tests for toolkit/kube.js: the pure helpers and the context guard with a fake kubectl.
// No Docker, kind or cluster needed:  node --test toolkit/kube.test.mjs

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, describe, test } from "node:test";
import {
  GuardError,
  checkNodeContainer,
  clusterFor,
  compareResourceVersions,
  dockerExec,
  guard,
  guardContexts,
  guardMessage,
  kubectl,
  kubectlRun,
  kubectlRunAsync,
  median,
  memUsageMiB,
  parseCpuMillis,
  parseMemBytes,
  pickMappedPort,
  podCpuRequestMillis,
  resetGuard,
  waitFor,
  withContext,
} from "./kube.js";

// A fake kubectl and docker: they log their arguments and answer from environment variables.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-kube-test-"));
const logFile = path.join(dir, "calls.log");
const fake = `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ tool: process.env.FAKE_TOOL_NAME || "tool", args }) + "\\n");
if (args[0] === "config" && args[1] === "current-context") {
  const c = process.env.FAKE_CONTEXT || "";
  if (!c) { process.stderr.write("error: current-context is not set\\n"); process.exit(1); }
  process.stdout.write(c + "\\n"); process.exit(0);
}
if (args[0] === "config" && args[1] === "get-contexts") {
  process.stdout.write((process.env.FAKE_CONTEXTS || "").split(",").filter(Boolean).join("\\n") + "\\n"); process.exit(0);
}
if (process.env.FAKE_FAIL) { process.stderr.write("boom: " + process.env.FAKE_FAIL + "\\n"); process.exit(3); }
process.stdout.write(process.env.FAKE_STDOUT || "done\\n");
`;
fs.writeFileSync(path.join(dir, "kubectl"), fake.replace('process.env.FAKE_TOOL_NAME || "tool"', '"kubectl"'), { mode: 0o755 });
fs.writeFileSync(path.join(dir, "docker"), fake.replace('process.env.FAKE_TOOL_NAME || "tool"', '"docker"'), { mode: 0o755 });

const saved = { ...process.env };
function calls() {
  if (!fs.existsSync(logFile)) return [];
  return fs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

beforeEach(() => {
  resetGuard();
  fs.rmSync(logFile, { force: true });
  process.env.KC_KUBECTL = path.join(dir, "kubectl");
  process.env.KC_DOCKER = path.join(dir, "docker");
  delete process.env.FAKE_CONTEXT;
  delete process.env.FAKE_CONTEXTS;
  delete process.env.FAKE_FAIL;
  delete process.env.FAKE_STDOUT;
});

after(() => {
  for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
  Object.assign(process.env, saved);
  fs.rmSync(dir, { recursive: true, force: true });
});

const quiet = { quiet: true };

describe("clusterFor", () => {
  test("numbers and names give the cluster name", () => {
    assert.equal(clusterFor(5), "kc-c5");
    assert.equal(clusterFor("12"), "kc-c12");
    assert.equal(clusterFor("kc-c4"), "kc-c4");
    assert.equal(clusterFor("kind-kc-c4"), "kc-c4");
    assert.equal(clusterFor("kc-c11b"), "kc-c11b");
  });
  test("with no argument it reads the script folder", () => {
    assert.equal(clusterFor(undefined, "/x/challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs"), "kc-c5");
    assert.equal(clusterFor(undefined, "/x/challenges/lab-23-2-network-policy/run.mjs"), "kc-c23");
    assert.throws(() => clusterFor(undefined, "/x/tools/something.mjs"), /call guard\(N\)/);
  });
  test("refuses anything else", () => {
    assert.throws(() => clusterFor("prod"), /not a challenge number/);
    assert.throws(() => clusterFor(-1), /not a challenge number/);
    assert.throws(() => clusterFor("kind-kc-c4-extra"), /not a challenge number/);
  });
});

describe("guard", () => {
  test("passes on the exact context and pins later kubectl calls to it", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c3";
    assert.equal(guard(3, quiet), "kind-kc-c3");
    kubectl(["get", "pods"]);
    const last = calls().at(-1);
    assert.deepEqual(last.args, ["--context", "kind-kc-c3", "get", "pods"]);
  });

  test("refuses another context with the exact message, and sends only the config read", () => {
    process.env.FAKE_CONTEXT = "work-prod";
    assert.throws(() => guard(0, quiet), (err) => {
      assert.ok(err instanceof GuardError);
      assert.equal(err.current, "work-prod");
      assert.equal(err.expected, "kind-kc-c0");
      assert.equal(err.message, [
        "context guard: stopped",
        "  current kubectl context: work-prod",
        "  this script runs only against: kind-kc-c0",
        "  switch with: kubectl config use-context kind-kc-c0",
      ].join("\n"));
      return true;
    });
    assert.deepEqual(calls().map((c) => c.args), [["config", "current-context"]]);
  });

  test("a near miss is refused (kind-kc-c1 is not kind-kc-c11)", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c1";
    assert.throws(() => guard(11, quiet), GuardError);
    process.env.FAKE_CONTEXT = "kind-kc-c11b";
    assert.throws(() => guard(11, quiet), GuardError);
  });

  test("no current context prints none", () => {
    assert.throws(() => guard(2, quiet), (err) => err instanceof GuardError && err.message.includes("current kubectl context: none"));
  });

  test("the message names the cluster to switch to", () => {
    assert.match(guardMessage("", "kind-kc-c7"), /switch with: kubectl config use-context kind-kc-c7/);
  });

  test("kubectl before guard is refused, local-only commands are not", () => {
    assert.throws(() => kubectl(["get", "pods"]), GuardError);
    assert.deepEqual(withContext(["kustomize", "dir"]), ["kustomize", "dir"]);
    assert.deepEqual(withContext(["version", "--client", "-o", "json"]), ["version", "--client", "-o", "json"]);
    assert.equal(calls().length, 0);
  });

  test("a refused guard clears an earlier pass", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c3";
    guard(3, quiet);
    process.env.FAKE_CONTEXT = "other";
    assert.throws(() => guard(3, quiet), GuardError);
    assert.throws(() => kubectl(["get", "pods"]), GuardError);
  });

  test("a context the guard did not clear is refused", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c3";
    guard(3, quiet);
    assert.throws(() => kubectl(["get", "pods"], { context: "work-prod" }), /was not cleared/);
  });
});

describe("guardContexts", () => {
  test("passes when the required contexts exist; every call must name one", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c11,kind-kc-c11b,work";
    const found = guardContexts(["kind-kc-c11", "kind-kc-c11b"], quiet);
    assert.deepEqual(found, ["kind-kc-c11", "kind-kc-c11b"]);
    assert.throws(() => kubectl(["get", "nodes"]), /pass \{ context \}/);
    kubectl(["get", "nodes"], { context: "kind-kc-c11b" });
    assert.deepEqual(calls().at(-1).args, ["--context", "kind-kc-c11b", "get", "nodes"]);
    assert.throws(() => kubectl(["get", "nodes"], { context: "work" }), /was not cleared/);
  });

  test("a missing required context stops with the create command", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c11";
    assert.throws(() => guardContexts(["kind-kc-c11", "kind-kc-c11b"], { require: ["kind-kc-c11", "kind-kc-c11b"], quiet: true }), (err) => {
      assert.ok(err instanceof GuardError);
      assert.equal(err.message, "context kind-kc-c11b not found. Create the cluster first: node toolkit/cluster.mjs create kc-c11b --nodes 3");
      return true;
    });
  });

  test("a context that is not required may be missing", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c23";
    assert.deepEqual(guardContexts(["kind-kc-c23", "kind-kc-c23b"], { require: ["kind-kc-c23"], quiet: true }), ["kind-kc-c23"]);
  });

  test("names outside the first name's prefix are refused", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c11,kind-kc-c12";
    assert.throws(() => guardContexts(["kind-kc-c11", "kind-kc-c12"], quiet), GuardError);
    assert.throws(() => guardContexts(["kind-kc-c11", "work-prod"], quiet), GuardError);
    assert.throws(() => guardContexts(["minikube"], quiet), GuardError);
  });

  test("it never reads or changes the current context", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c11,kind-kc-c11b";
    guardContexts(["kind-kc-c11", "kind-kc-c11b"], quiet);
    assert.deepEqual(calls().map((c) => c.args), [["config", "get-contexts", "-o", "name"]]);
  });
});

describe("kubectl and kubectlRun", () => {
  test("kubectl throws with stderr on failure; kubectlRun returns the code", async () => {
    process.env.FAKE_CONTEXT = "kind-kc-c12";
    guard(12, quiet);
    process.env.FAKE_FAIL = "forbidden";
    assert.throws(() => kubectl(["apply", "-f", "x.yaml"]), /exit 3.*boom: forbidden/s);
    const r = kubectlRun(["apply", "-f", "x.yaml"], { allowFail: true });
    assert.equal(r.code, 3);
    assert.match(r.stderr, /boom: forbidden/);
    assert.equal(typeof r.ms, "number");
    const a = await kubectlRunAsync(["get", "ns"]);
    assert.equal(a.code, 3);
    delete process.env.FAKE_FAIL;
    process.env.FAKE_STDOUT = '{"items":[]}\n';
    assert.equal(kubectl(["get", "ns", "-o", "json"]), '{"items":[]}');
  });

  test("input reaches stdin", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c16";
    guard(16, quiet);
    const r = kubectlRun(["create", "-f", "-"], { input: "{}" });
    assert.equal(r.code, 0);
  });
});

describe("dockerExec", () => {
  test("refuses containers outside the guarded cluster", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c12";
    guard(12, quiet);
    assert.throws(() => dockerExec("kc-c1-control-plane", ["ls"]), (err) => err instanceof GuardError && err.message === "dockerExec: refusing container kc-c1-control-plane: this script may only use the nodes of kc-c12");
    assert.throws(() => dockerExec("kc-c120-control-plane", ["ls"]), GuardError);
    assert.throws(() => dockerExec("postgres", ["ls"]), GuardError);
    assert.equal(calls().filter((c) => c.tool === "docker").length, 0);
  });

  test("runs in a node of the guarded cluster and honours allowFail", () => {
    process.env.FAKE_CONTEXT = "kind-kc-c17";
    guard(17, quiet);
    const r = dockerExec("kc-c17-control-plane", ["ls", "/etc/kubernetes/manifests"]);
    assert.equal(r.code, 0);
    assert.deepEqual(calls().at(-1), { tool: "docker", args: ["exec", "kc-c17-control-plane", "ls", "/etc/kubernetes/manifests"] });
    process.env.FAKE_FAIL = "no such file";
    assert.throws(() => dockerExec("kc-c17-control-plane", ["cat", "/nope"]));
    assert.equal(dockerExec("kc-c17-control-plane", ["cat", "/nope"], { allowFail: true }).code, 3);
  });

  test("before any guard nothing is allowed", () => {
    assert.throws(() => checkNodeContainer("kc-c3-control-plane"), /call guard\(N\) first/);
  });

  test("after guardContexts both clusters' nodes are allowed", () => {
    process.env.FAKE_CONTEXTS = "kind-kc-c11,kind-kc-c11b";
    guardContexts(["kind-kc-c11", "kind-kc-c11b"], quiet);
    checkNodeContainer("kc-c11-worker");
    checkNodeContainer("kc-c11b-worker2");
    assert.throws(() => checkNodeContainer("kc-c12-worker"), GuardError);
  });
});

describe("compareResourceVersions", () => {
  test("length first, then string order", () => {
    assert.equal(compareResourceVersions("999", "1000"), -1);
    assert.equal(compareResourceVersions("1000", "999"), 1);
    assert.equal(compareResourceVersions("12345", "12345"), 0);
    assert.equal(compareResourceVersions("12345", "12346"), -1);
    assert.equal(compareResourceVersions("20000", "19999"), 1);
    assert.equal(compareResourceVersions(42, "42"), 0);
  });
  test("sorts a list the way the chapter does", () => {
    const sorted = ["1000", "99", "101", "9", "100"].sort(compareResourceVersions);
    assert.deepEqual(sorted, ["9", "99", "100", "101", "1000"]);
  });
});

describe("quantities and requested CPU", () => {
  test("parseCpuMillis", () => {
    assert.equal(parseCpuMillis("250m"), 250);
    assert.equal(parseCpuMillis("0.5"), 500);
    assert.equal(parseCpuMillis("2"), 2000);
    assert.equal(parseCpuMillis(1.5), 1500);
    assert.equal(parseCpuMillis(undefined), 0);
    assert.equal(parseCpuMillis("100000u"), 100);
    assert.throws(() => parseCpuMillis("lots"));
  });

  test("parseMemBytes", () => {
    assert.equal(parseMemBytes("64Mi"), 64 * 1024 * 1024);
    assert.equal(parseMemBytes("1G"), 1e9);
    assert.equal(parseMemBytes("512"), 512);
  });

  test("a plain Pod sums its containers", () => {
    const pod = { spec: { containers: [{ resources: { requests: { cpu: "100m" } } }, { resources: { requests: { cpu: "0.25" } } }, { resources: {} }] } };
    assert.equal(podCpuRequestMillis(pod), 350);
  });

  test("init containers count only when they need more than the app", () => {
    const pod = { spec: { initContainers: [{ resources: { requests: { cpu: "500m" } } }], containers: [{ resources: { requests: { cpu: "100m" } } }] } };
    assert.equal(podCpuRequestMillis(pod), 500);
  });

  test("sidecars add to the app and to the init containers after them", () => {
    const pod = {
      spec: {
        initContainers: [
          { name: "sidecar", restartPolicy: "Always", resources: { requests: { cpu: "50m" } } },
          { name: "migrate", resources: { requests: { cpu: "300m" } } },
        ],
        containers: [{ resources: { requests: { cpu: "100m" } } }],
        overhead: { cpu: "10m" },
      },
    };
    // init step: 300 + 50 = 350; app: 100 + 50 = 150; max 350, plus overhead 10
    assert.equal(podCpuRequestMillis(pod), 360);
  });

  test("a request missing but a limit set counts the limit (the API default)", () => {
    assert.equal(podCpuRequestMillis({ spec: { containers: [{ resources: { limits: { cpu: "200m" } } }] } }), 200);
  });

  test("memUsageMiB reads docker stats", () => {
    assert.equal(memUsageMiB("612.3MiB / 7.654GiB"), 612.3);
    assert.equal(memUsageMiB("1.5GiB / 8GiB"), 1536);
    assert.equal(memUsageMiB("512KiB / 1GiB"), 0.5);
  });

  test("median", () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([4, 1, 3, 2]), 2.5);
    assert.equal(median([]), null);
  });
});

describe("waitFor", () => {
  test("returns the first truthy value", async () => {
    let n = 0;
    const v = await waitFor(() => (++n >= 3 ? `after ${n}` : null), 2000, { intervalMs: 10 });
    assert.equal(v, "after 3");
  });
  test("an exception counts as not yet", async () => {
    let n = 0;
    const v = await waitFor(async () => { n += 1; if (n < 2) throw new Error("not ready"); return true; }, 1000, { intervalMs: 10 });
    assert.equal(v, true);
  });
  test("times out with the message", async () => {
    await assert.rejects(waitFor(() => false, 60, { intervalMs: 10, message: "the Pod did not start" }), /the Pod did not start/);
  });
});

describe("pickMappedPort (Docker Desktop localhost mapping)", () => {
  const containers = [
    { Name: "/kindccm-other", NetworkSettings: { Networks: { kind: { IPAddress: "172.18.0.9" } }, Ports: { "80/tcp": [{ HostIp: "0.0.0.0", HostPort: "55001" }] } }, Config: { Labels: {} } },
    { Name: "/kindccm-abc", NetworkSettings: { Networks: { kind: { IPAddress: "172.18.0.5" } }, Ports: { "80/tcp": [{ HostIp: "0.0.0.0", HostPort: "55002" }], "10000/tcp": [] } }, Config: { Labels: {} } },
  ];
  test("finds the container by the load balancer IP", () => {
    assert.deepEqual(pickMappedPort(containers, { ip: "172.18.0.5", port: 80 }), { host: "127.0.0.1", port: 55002, container: "kindccm-abc" });
  });
  test("returns null when nothing matches", () => {
    assert.equal(pickMappedPort(containers, { ip: "172.18.0.7", port: 80 }), null);
    assert.equal(pickMappedPort(containers, { ip: "172.18.0.5", port: 8080 }), null);
  });
});
