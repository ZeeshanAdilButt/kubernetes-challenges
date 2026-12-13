// Tests for toolkit/yaml.js on the shapes the challenges use. No cluster needed.

import assert from "node:assert/strict";
import { test } from "node:test";
import { YamlError, parse, parseAll, resolvePlain } from "./yaml.js";

test("a Deployment with comments, flow maps and lists", () => {
  const d = parse(`# starter
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  labels: { app: daftar-api, "kc.challenge": "5" }
spec:
  replicas: 1                 # TODO: three copies
  selector:
    matchLabels:
      app: daftar-api
  template:
    metadata:
      labels:
        app: daftar-api
    spec:
      containers:
        - name: daftar-api
          image: daftar-api:latest   # TODO: the tag you loaded into kind
          ports:
            - containerPort: 8080
          env:
            - name: DB_URL
              value: "postgres://kapra:kapra-dev-only@postgres:5432/kapra"
            - name: WARMUP_MS
              value: "0"
          args: [--flag, 'two words', 3]
`);
  assert.equal(d.spec.replicas, 1);
  assert.equal(d.metadata.labels["kc.challenge"], "5");
  const c = d.spec.template.spec.containers[0];
  assert.equal(c.image, "daftar-api:latest");
  assert.equal(c.ports[0].containerPort, 8080);
  assert.equal(c.env[0].value, "postgres://kapra:kapra-dev-only@postgres:5432/kapra");
  assert.equal(c.env[1].value, "0");
  assert.deepEqual(c.args, ["--flag", "two words", 3]);
});

test("several documents, empty ones skipped", () => {
  const docs = parseAll("---\napiVersion: v1\nkind: Namespace\nmetadata:\n  name: kapra\n---\n# only a comment\n---\napiVersion: v1\nkind: LimitRange\nmetadata: {name: kc-limits}\n...\n");
  assert.deepEqual(docs.map((d) => d.kind), ["Namespace", "LimitRange"]);
  assert.equal(docs[1].metadata.name, "kc-limits");
});

test("lists at the key's own indentation and nested lists", () => {
  const v = parse("command:\n- sh\n- -c\nmatrix:\n- - a\n  - b\n- x: 1\n  y: [1, {z: 2}]\n");
  assert.deepEqual(v.command, ["sh", "-c"]);
  assert.deepEqual(v.matrix, [["a", "b"], { x: 1, y: [1, { z: 2 }] }]);
});

test("literal and folded block scalars with chomping", () => {
  const v = parse(`a: |
  line one
    indented
  line three
b: |-
  no newline
c: >
  folded
  text

  new paragraph
d: |+
  keep

e: x
`);
  assert.equal(v.a, "line one\n  indented\nline three\n");
  assert.equal(v.b, "no newline");
  assert.equal(v.c, "folded text\nnew paragraph\n");
  assert.equal(v.d, "keep\n\n");
  assert.equal(v.e, "x");
});

test("a kind config with kubeadmConfigPatches keeps the patch text exact", () => {
  const v = parse(`kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    kind: ClusterConfiguration
    apiServer:
      extraArgs:
        - name: audit-log-maxsize
          value: "50"
  extraMounts:
  - hostPath: ./audit
    containerPath: /etc/kubernetes/policies
    readOnly: true
`);
  assert.equal(v.nodes[0].kubeadmConfigPatches[0], 'kind: ClusterConfiguration\napiServer:\n  extraArgs:\n    - name: audit-log-maxsize\n      value: "50"\n');
  assert.deepEqual(v.nodes[0].extraMounts[0], { hostPath: "./audit", containerPath: "/etc/kubernetes/policies", readOnly: true });
});

test("quoted strings, escapes and a hash inside a value", () => {
  const v = parse(`a: "tab\\there"
b: 'it''s'
c: http://x/#frag
d: "# not a comment" # a comment
e: ""
f:
`);
  assert.equal(v.a, "tab\there");
  assert.equal(v.b, "it's");
  assert.equal(v.c, "http://x/#frag");
  assert.equal(v.d, "# not a comment");
  assert.equal(v.e, "");
  assert.equal(v.f, null);
});

test("the YAML 1.2 core schema", () => {
  assert.equal(resolvePlain("true"), true);
  assert.equal(resolvePlain("False"), false);
  assert.equal(resolvePlain("~"), null);
  assert.equal(resolvePlain("42"), 42);
  assert.equal(resolvePlain("-3.5"), -3.5);
  assert.equal(resolvePlain("0x1F"), 31);
  assert.equal(resolvePlain("yes"), "yes");
  assert.equal(resolvePlain("1.37.0"), "1.37.0");
  assert.equal(resolvePlain("256Mi"), "256Mi");
});

test("multi-line plain scalars fold into one line", () => {
  assert.equal(parse("description: a long\n  value here\nnext: 1\n").description, "a long value here");
});

test("anchors, aliases, merge keys, tabs and bad indentation are reported", () => {
  assert.throws(() => parse("a: &x 1\nb: *x\n"), YamlError);
  assert.throws(() => parse("base: {a: 1}\nother:\n  <<: {b: 2}\n"), /merge keys/);
  assert.throws(() => parse("a:\n\tb: 1\n"), /tab/);
  assert.throws(() => parse("a: 1\n b: 2\n"), YamlError);
  assert.throws(() => parse("a: 1\na: 2\n"), /appears twice/);
});
