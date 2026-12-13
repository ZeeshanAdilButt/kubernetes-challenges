// Challenge 8 part 2 test: the Namespace labels and the hardened api, then the facts.
//
//   node --test challenges/challenge-8-security/part-2-the-restricted-namespace/test.mjs
//
// "files" reads ../namespaces.yaml, api.yaml and control-pod.yaml; "facts" reads facts.json.
// The api.yaml checks are named the way the PodSecurity admission message names them.

import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readYamlAll } from "../../../toolkit/yaml.js";
import { readFacts } from "../../../toolkit/facts.js";

const file = (name) => new URL(name, import.meta.url);
const RUN = "node challenges/challenge-8-security/part-2-the-restricted-namespace/run.mjs --record";
const PSA = "pod-security.kubernetes.io";

const docs = (name) => readYamlAll(file(name)).filter(Boolean);
const find = (list, kind, name) => list.find((d) => d.kind === kind && d.metadata?.name === name);

function apiParts() {
  const dep = find(docs("./api.yaml"), "Deployment", "daftar-api");
  assert.ok(dep, "api.yaml has no Deployment daftar-api");
  const spec = dep.spec?.template?.spec ?? {};
  const c = (spec.containers ?? []).find((x) => x.name === "daftar-api") ?? (spec.containers ?? [])[0] ?? {};
  return { dep, spec, pod: spec.securityContext ?? {}, sc: c.securityContext ?? {}, c };
}

describe("files", () => {
  test("namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline", () => {
    const list = docs("../namespaces.yaml");
    const kapra = find(list, "Namespace", "kapra");
    const data = find(list, "Namespace", "kapra-data");
    assert.ok(kapra && data, "namespaces.yaml must hold the Namespaces kapra and kapra-data");
    const l = kapra.metadata.labels ?? {};
    assert.equal(l[`${PSA}/enforce`], "restricted", "kapra still enforces baseline: set pod-security.kubernetes.io/enforce to restricted");
    assert.equal(l[`${PSA}/warn`], "restricted", "kapra must keep pod-security.kubernetes.io/warn: restricted");
    assert.equal(l[`${PSA}/audit`], "restricted", "kapra must keep pod-security.kubernetes.io/audit: restricted");
    const ver = l[`${PSA}/enforce-version`];
    if (ver !== undefined) assert.ok(ver === "latest" || ver === "v1.37", `pod-security.kubernetes.io/enforce-version is ${ver}: use latest or v1.37, or leave it out`);
    assert.equal((data.metadata.labels ?? {})[`${PSA}/enforce`], "baseline", "kapra-data stays at enforce baseline in this challenge");
  });

  test("api.yaml: Deployment daftar-api in kapra runs as the ServiceAccount daftar-api", () => {
    const { dep, spec } = apiParts();
    assert.equal(dep.metadata.namespace, "kapra", "the Deployment daftar-api belongs in namespace kapra");
    assert.equal(spec.serviceAccountName, "daftar-api", "the api must run as serviceAccountName: daftar-api from part 1");
  });

  test("api.yaml: allowPrivilegeEscalation != false", () => {
    const { sc } = apiParts();
    assert.equal(sc.allowPrivilegeEscalation, false, "allowPrivilegeEscalation != false (container daftar-api must set securityContext.allowPrivilegeEscalation=false)");
  });

  test("api.yaml: unrestricted capabilities", () => {
    const { sc } = apiParts();
    assert.ok((sc.capabilities?.drop ?? []).includes("ALL"), "unrestricted capabilities (container daftar-api must set securityContext.capabilities.drop=[\"ALL\"])");
    const extra = (sc.capabilities?.add ?? []).filter((x) => x !== "NET_BIND_SERVICE");
    assert.deepEqual(extra, [], `unrestricted capabilities (container daftar-api must not include ${extra.join(", ")} in securityContext.capabilities.add)`);
  });

  test("api.yaml: runAsNonRoot != true, and runAsUser 10001", () => {
    const { pod, sc } = apiParts();
    assert.equal(sc.runAsNonRoot ?? pod.runAsNonRoot, true, "runAsNonRoot != true (pod or container daftar-api must set securityContext.runAsNonRoot=true)");
    assert.equal(sc.runAsUser ?? pod.runAsUser, 10001, "runAsUser (pod or container daftar-api should set securityContext.runAsUser=10001, the image's numeric user)");
  });

  test("api.yaml: seccompProfile", () => {
    const { pod, sc } = apiParts();
    const t = sc.seccompProfile?.type ?? pod.seccompProfile?.type;
    assert.ok(t === "RuntimeDefault" || t === "Localhost", "seccompProfile (pod or container daftar-api must set securityContext.seccompProfile.type to \"RuntimeDefault\" or \"Localhost\")");
  });

  test("api.yaml: read-only root filesystem with an emptyDir at /tmp", () => {
    const { spec, sc, c } = apiParts();
    assert.equal(sc.readOnlyRootFilesystem, true, "readOnlyRootFilesystem (container daftar-api should set securityContext.readOnlyRootFilesystem=true)");
    const mount = (c.volumeMounts ?? []).find((m) => m.mountPath === "/tmp");
    assert.ok(mount, "no volume is mounted at /tmp: the api needs one writable place with a read-only root");
    const vol = (spec.volumes ?? []).find((v) => v.name === mount.name);
    assert.ok(vol && vol.emptyDir !== undefined, `the volume ${mount.name} mounted at /tmp must be an emptyDir`);
  });

  test("api.yaml: requests and limits", () => {
    const { c } = apiParts();
    const r = c.resources ?? {};
    for (const k of ["cpu", "memory"]) {
      assert.ok(r.requests?.[k], `the api container has no ${k} request`);
      assert.ok(r.limits?.[k], `the api container has no ${k} limit`);
    }
  });

  test("control-pod.yaml is unchanged (no securityContext)", () => {
    const pod = find(docs("./control-pod.yaml"), "Pod", "daftar-api-check");
    assert.ok(pod, "control-pod.yaml must hold the Pod daftar-api-check");
    assert.equal(pod.metadata.namespace, "kapra", "the control Pod belongs in namespace kapra");
    assert.equal(pod.spec.securityContext, undefined, "control-pod.yaml is the control: leave it without a securityContext");
    for (const c of pod.spec.containers ?? []) assert.equal(c.securityContext, undefined, "control-pod.yaml is the control: leave it without a securityContext");
  });
});

describe("facts", () => {
  const GOALS = {
    "c8.p2.namespace_enforce": "restricted",
    "c8.p2.namespace_warn": "restricted",
    "c8.p2.namespace_audit": "restricted",
    "c8.p2.control_admitted": false,
    "c8.p2.control_failed_checks": 4,
    "c8.p2.control_created": false,
    "c8.p2.api_service_account": "daftar-api",
    "c8.p2.api_token_volume": false,
    "c8.p2.api_uid": 10001,
    "c8.p2.api_tmp_write": "ok",
    "c8.p2.items_status": 200,
  };
  const get = (name) => {
    const facts = readFacts();
    assert.ok(name in facts, `${name} is missing: run ${RUN}`);
    return facts[name];
  };
  for (const [name, goal] of Object.entries(GOALS)) {
    test(`${name} is ${goal}`, () => {
      const v = get(name);
      assert.equal(v, goal, `${name} is ${JSON.stringify(v)}, the goal is ${JSON.stringify(goal)}`);
    });
  }
  test("c8.p2.api_ready_replicas is 1 or more", () => {
    const v = get("c8.p2.api_ready_replicas");
    assert.ok(typeof v === "number" && v >= 1, `c8.p2.api_ready_replicas is ${v}, the goal is 1 or more`);
  });
  test("c8.p2.api_root_write is refused", () => {
    const v = get("c8.p2.api_root_write");
    assert.ok(typeof v === "string" && v !== "ok", "c8.p2.api_root_write is ok: the root filesystem is writable; set readOnlyRootFilesystem: true");
  });
});
