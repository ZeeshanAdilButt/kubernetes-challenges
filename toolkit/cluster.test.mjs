// Tests for toolkit/cluster.mjs: argument parsing, the defaults, the --config rewrite, and the
// create and delete flows against a fake kind and kubectl. No Docker needed.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, describe, test } from "node:test";
import { NODE_IMAGE, buildKindConfig, defaultNodes, imageLabel, parseClusterArgs, wantsLimitRange } from "./cluster.mjs";
import { parse } from "./yaml.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kc-cluster-test-"));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("parseClusterArgs", () => {
  test("create and delete with the flags", () => {
    assert.deepEqual(parseClusterArgs(["create", "kc-c3"]), { command: "create", name: "kc-c3", nodes: null, image: null, config: null });
    assert.equal(parseClusterArgs(["create", "kc-c6", "--nodes", "3"]).nodes, 3);
    assert.equal(parseClusterArgs(["create", "kc-c11b", "--nodes=3"]).nodes, 3);
    assert.equal(parseClusterArgs(["create", "kc-c11", "--image", "kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed"]).image.startsWith("kindest/node:v1.36.4@"), true);
    assert.equal(parseClusterArgs(["create", "kc-c17", "--config", "challenges/challenge-17-control-plane/kind-audit.yaml"]).config, "challenges/challenge-17-control-plane/kind-audit.yaml");
    assert.equal(parseClusterArgs(["delete", "kc-c23"]).command, "delete");
  });
  test("refuses other names, counts and mixes", () => {
    assert.throws(() => parseClusterArgs(["create", "prod"]), /not a challenge cluster name/);
    assert.throws(() => parseClusterArgs(["create", "kc-c3-x"]), /not a challenge cluster name/);
    assert.throws(() => parseClusterArgs(["delete", "kind"]), /not a challenge cluster name/);
    assert.throws(() => parseClusterArgs(["create", "kc-c3", "--nodes", "2"]), /1 or 3/);
    assert.throws(() => parseClusterArgs(["create", "kc-c3", "--nodes", "3", "--config", "x.yaml"]), /do not go together/);
    assert.throws(() => parseClusterArgs(["create", "kc-c3", "--image", "kindest/node:latest"]), /never :latest/);
    assert.throws(() => parseClusterArgs(["delete", "kc-c3", "--nodes", "3"]), /only the cluster name/);
    assert.throws(() => parseClusterArgs(["start", "kc-c3"]), /unknown command/);
    assert.throws(() => parseClusterArgs(["create"]), /name is missing/);
  });
});

test("three nodes by default only for kc-c1, kc-c11 and kc-c14", () => {
  assert.equal(defaultNodes("kc-c1"), 3);
  assert.equal(defaultNodes("kc-c11"), 3);
  assert.equal(defaultNodes("kc-c14"), 3);
  for (const n of ["kc-c0", "kc-c6", "kc-c10", "kc-c11b", "kc-c15", "kc-c23"]) assert.equal(defaultNodes(n), 1, n);
});

test("the LimitRange goes to kc-c0 to kc-c5 only", () => {
  assert.deepEqual(["kc-c0", "kc-c5", "kc-c6", "kc-c11b", "kc-c21"].map(wantsLimitRange), [true, true, false, false, false]);
});

test("the pinned configs use the pinned image on every node", () => {
  const one = parse(fs.readFileSync(path.join(here, "kind", "one-node.yaml"), "utf8"));
  const three = parse(fs.readFileSync(path.join(here, "kind", "three-node.yaml"), "utf8"));
  assert.deepEqual(one.nodes.map((n) => n.role), ["control-plane"]);
  assert.deepEqual(three.nodes.map((n) => n.role), ["control-plane", "worker", "worker"]);
  for (const n of [...one.nodes, ...three.nodes]) assert.equal(n.image, NODE_IMAGE);
  assert.equal(imageLabel(NODE_IMAGE), "kindest/node:v1.37.0");
});

test("buildKindConfig pins the image and resolves relative mounts", () => {
  const text = `kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  image: kindest/node:v1.30.0
  kubeadmConfigPatches:
  - |
    kind: ClusterConfiguration
    apiServer:
      extraArgs:
        - name: audit-policy-file
          value: /etc/kubernetes/policies/audit-policy.yaml
  extraMounts:
  - hostPath: ./audit
    containerPath: /etc/kubernetes/policies
    readOnly: true
  - hostPath: /already/absolute
    containerPath: /x
`;
  const out = JSON.parse(buildKindConfig(text, { image: NODE_IMAGE, baseDir: "/repo/challenges/challenge-17-control-plane" }));
  assert.equal(out.nodes[0].image, NODE_IMAGE);
  assert.equal(out.nodes[0].extraMounts[0].hostPath, path.resolve("/repo/challenges/challenge-17-control-plane", "audit"));
  assert.equal(out.nodes[0].extraMounts[1].hostPath, "/already/absolute");
  assert.match(out.nodes[0].kubeadmConfigPatches[0], /^kind: ClusterConfiguration\napiServer:\n {2}extraArgs:/);
  assert.throws(() => buildKindConfig("kind: Pod\n", { image: NODE_IMAGE, baseDir: "/" }), /not a kind config/);
});

// A fake kind and kubectl that log their calls; kind keeps a list of clusters in a file.
function fakes() {
  const bin = fs.mkdtempSync(path.join(dir, "bin-"));
  const state = path.join(bin, "state.json");
  const log = path.join(bin, "calls.log");
  fs.writeFileSync(state, JSON.stringify({ clusters: ["kc-c9", "other-team"] }));
  const common = `const fs = require("node:fs"); const args = process.argv.slice(2);
const st = JSON.parse(fs.readFileSync(${JSON.stringify(state)}, "utf8"));
const log = (o) => fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify(o) + "\\n");`;
  fs.writeFileSync(path.join(bin, "kind"), `#!/usr/bin/env node
${common}
const cfgAt = args.indexOf("--config");
log({ tool: "kind", args, config: cfgAt > 0 ? fs.readFileSync(args[cfgAt + 1], "utf8") : null });
if (args[0] === "get" && args[1] === "clusters") { process.stdout.write(st.clusters.join("\\n") + "\\n"); process.exit(0); }
const name = args[args.indexOf("--name") + 1];
if (args[0] === "create") { st.clusters.push(name); fs.writeFileSync(${JSON.stringify(state)}, JSON.stringify(st)); process.stdout.write("Creating cluster...\\n"); process.exit(0); }
if (args[0] === "delete") { st.clusters = st.clusters.filter((c) => c !== name); fs.writeFileSync(${JSON.stringify(state)}, JSON.stringify(st)); process.exit(0); }
process.exit(1);
`, { mode: 0o755 });
  fs.writeFileSync(path.join(bin, "kubectl"), `#!/usr/bin/env node
${common}
log({ tool: "kubectl", args });
if (args.includes("jsonpath={range .items[*]}{.metadata.name}{\\"\\\\n\\"}{end}")) { process.stdout.write(process.env.FAKE_NODES.split(",").join("\\n") + "\\n"); }
process.exit(0);
`, { mode: 0o755 });
  const run = (args, env = {}) => spawnSync(process.execPath, [path.join(here, "cluster.mjs"), ...args], { encoding: "utf8", env: { ...process.env, KC_KIND: path.join(bin, "kind"), KC_KUBECTL: path.join(bin, "kubectl"), ...env } });
  const calls = () => fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const clusters = () => JSON.parse(fs.readFileSync(state, "utf8")).clusters;
  return { run, calls, clusters };
}

describe("create and delete with a fake kind", () => {
  test("create kc-c3: one node, context, LimitRange, the printed lines", () => {
    const f = fakes();
    const r = f.run(["create", "kc-c3"], { FAKE_NODES: "kc-c3-control-plane" });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.stdout.trim().split("\n");
    assert.equal(lines[0], "cluster.mjs: creating kc-c3 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)");
    assert.equal(lines[1], "cluster.mjs: node kc-c3-control-plane is Ready");
    assert.equal(lines[2], "cluster.mjs: current context is now kind-kc-c3");
    assert.equal(lines[3], "cluster.mjs: LimitRange kc-defaults applied in namespace default");
    assert.match(lines[4], /^cluster\.mjs: done in \d+ s$/);
    const create = f.calls().find((c) => c.tool === "kind" && c.args[0] === "create");
    assert.deepEqual(create.args.slice(0, 4), ["create", "cluster", "--name", "kc-c3"]);
    assert.ok(create.args.includes("--wait"));
    const kubectlCalls = f.calls().filter((c) => c.tool === "kubectl");
    assert.deepEqual(kubectlCalls[0].args, ["config", "use-context", "kind-kc-c3"]);
    for (const c of kubectlCalls.slice(1)) assert.deepEqual(c.args.slice(0, 2), ["--context", "kind-kc-c3"], "every later call names the context");
    assert.ok(f.clusters().includes("kc-c3"));
  });

  test("create kc-c14 uses three nodes and no LimitRange", () => {
    const f = fakes();
    const r = f.run(["create", "kc-c14"], { FAKE_NODES: "kc-c14-worker2,kc-c14-control-plane,kc-c14-worker" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /from toolkit\/kind\/three-node\.yaml/);
    assert.deepEqual(r.stdout.match(/node (\S+) is Ready/g), ["node kc-c14-control-plane is Ready", "node kc-c14-worker is Ready", "node kc-c14-worker2 is Ready"]);
    assert.doesNotMatch(r.stdout, /LimitRange/);
  });

  test("create --image prints the image and passes it to kind", () => {
    const f = fakes();
    const img = "kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed";
    const r = f.run(["create", "kc-c11", "--image", img], { FAKE_NODES: "kc-c11-control-plane" });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /creating kc-c11 from toolkit\/kind\/three-node\.yaml \(kindest\/node:v1\.36\.4\)/);
    const create = f.calls().find((c) => c.tool === "kind" && c.args[0] === "create");
    assert.equal(create.args[create.args.indexOf("--image") + 1], img);
  });

  test("create --config writes the pinned image and absolute mounts", () => {
    const f = fakes();
    const chDir = path.join(dir, "challenge-17-control-plane");
    fs.mkdirSync(path.join(chDir, "audit"), { recursive: true });
    fs.writeFileSync(path.join(chDir, "kind-audit.yaml"), "kind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n- role: control-plane\n  extraMounts:\n  - hostPath: ./audit\n    containerPath: /etc/kubernetes/policies\n    readOnly: true\n");
    const r = f.run(["create", "kc-c17", "--config", path.join(chDir, "kind-audit.yaml")], { FAKE_NODES: "kc-c17-control-plane" });
    assert.equal(r.status, 0, r.stderr);
    const cfg = JSON.parse(f.calls().find((c) => c.tool === "kind" && c.args[0] === "create").config);
    assert.equal(cfg.nodes[0].image, NODE_IMAGE);
    assert.equal(cfg.nodes[0].extraMounts[0].hostPath, path.join(chDir, "audit"));
  });

  test("create refuses a cluster that exists", () => {
    const f = fakes();
    const r = f.run(["create", "kc-c9"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /kc-c9 already exists\. Delete it first: node toolkit\/cluster\.mjs delete kc-c9/);
  });

  test("delete removes only the named cluster", () => {
    const f = fakes();
    const r = f.run(["delete", "kc-c9"]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, "cluster.mjs: deleting kc-c9\ncluster.mjs: done\n");
    assert.deepEqual(f.clusters(), ["other-team"]);
    assert.deepEqual(f.calls().filter((c) => c.args[0] === "delete").map((c) => c.args), [["delete", "cluster", "--name", "kc-c9"]]);
  });

  test("delete of a missing cluster exits 0 and deletes nothing", () => {
    const f = fakes();
    const r = f.run(["delete", "kc-c23"]);
    assert.equal(r.status, 0);
    assert.equal(r.stdout, "cluster.mjs: no cluster kc-c23, nothing to delete\n");
    assert.equal(f.calls().filter((c) => c.args[0] === "delete").length, 0);
    assert.deepEqual(f.clusters(), ["kc-c9", "other-team"]);
  });

  test("a bad name prints the usage and exits 1", () => {
    const f = fakes();
    const r = f.run(["delete", "other-team"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /usage: node toolkit\/cluster\.mjs create/);
    assert.deepEqual(f.clusters(), ["kc-c9", "other-team"]);
  });
});
