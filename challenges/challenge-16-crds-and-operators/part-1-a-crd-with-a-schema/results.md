# Challenge 16, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The starter CRD was installed first and showed its faults (a Backup with 9 retries and one with no database were accepted); then the reference `crd.yaml` was laid over it. A small note: the refusal for `no-database` is two lines (`spec.database: Required value` and a line about validation rules not checked), and `run.mjs` records only the first line of it, which is empty (see challenge-bugs-batch3.md, note 1).

Update 2026-12-14: No fix was made to the challenge. Note 1 (`run.mjs` records only the first line of a refusal) is left as it is, because the test passes either way and the chapter shows the full text.

Key numbers: the CRD was Established in **86 ms** (already served after the apply); allowed: nightly; refused: bad-name, no-database, too-many, typo; the typo is pruned with `--validate=false`; default `retries` **2**; generation **1** at create, **1** after a status write, **2** after a spec change; a status block on the main endpoint is ignored; changing `database` is refused by the CEL rule. The test passes (9 of 9).

```text
Challenge 16, reference run: tools
============================================================


$ node --version
v24.22.3

$ docker version --format "{{.Server.Version}}"
28.0.4

$ kind version
kind v0.33.0 go1.26.7 linux/amd64

$ kubectl version --client
Client Version: v1.37.2
Kustomize Version: v5.8.1

$ git log --oneline | head -n 3
b7a9149 base

Before part 1: the cluster, the image and the namespace
============================================================


$ node toolkit/check-setup.mjs
Node.js 24                     ok     v24.22.3
Docker engine reachable        ok     28.0.4
Docker cgroup version 2        ok     2
kind v0.33.0                   ok     v0.33.0
kubectl 1.36 to 1.38           ok     v1.37.2
Memory Docker can use          info   7776 MB
Free disk for Docker           ok     16.2 GB free
Current kubectl context        info   none set
wrote 8 facts to facts.json (c0.p1.*); no check failed

$ node toolkit/cluster.mjs create kc-c16
cluster.mjs: creating kc-c16 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c16-control-plane is Ready
cluster.mjs: current context is now kind-kc-c16
cluster.mjs: done in 44 s

$ kubectl config current-context
kind-kc-c16

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c16-control-plane   Ready    control-plane   22s   v1.37.0

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 ...

#3 [auth] library/node:pull token for registry-1.docker.io
#3 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.8s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.2s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 30.41MB / 50.91MB 0.3s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.2s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.9s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 1.3s

#7 [2/3] WORKDIR /app
#7 DONE 3.3s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers done
#9 writing image sha256:e84fb1e648dc59ad4941b34b825b0c3d9bc491fdca3362ead35c941369cd71cc done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.0s

$ kind load docker-image daftar-api:1.0.0 --name kc-c16
Image: "daftar-api:1.0.0" with ID "sha256:e84fb1e648dc59ad4941b34b825b0c3d9bc491fdca3362ead35c941369cd71cc" not yet present on node "kc-c16-control-plane", loading...

$ kubectl --context kind-kc-c16 apply -f challenges/challenge-16-crds-and-operators/namespace.yaml
namespace/c16 created

Part 1: a CRD with a schema
============================================================


# Test on the starter
$ node --test challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs
✖ files: crd.yaml requires spec.database (1.342307ms)
✖ files: crd.yaml caps retries at 5 (0.311857ms)
✖ files: crd.yaml has the status subresource (0.202319ms)
✖ facts: the live CRD has the three fixes (0.307261ms)
✖ facts: only nightly is allowed, the four others are refused (0.323385ms)
✖ facts: with --validate=false the unknown field is pruned (0.135071ms)
✖ facts: the default fills in retries 2 at generation 1 (0.168123ms)
✖ facts: status goes through /status and leaves the generation alone (0.121666ms)
✖ facts: the database cannot change (0.45821ms)
ℹ tests 9
ℹ suites 0
ℹ pass 0
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 62.78688

✖ failing tests:

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:38:1
✖ files: crd.yaml requires spec.database (1.342307ms)
  AssertionError [ERR_ASSERTION]: no-database was allowed: add required: [database] under spec in the schema, next to its properties
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:42:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:45:1
✖ files: crd.yaml caps retries at 5 (0.311857ms)
  AssertionError [ERR_ASSERTION]: too-many was allowed: add maximum: 5 to retries, next to minimum: 0 and default: 2
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:46:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'apiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata:\n  name: backups.kapra.example\n  labels:\n    kc.challenge: "16"\nspec:\n  group: kapra.example\n  scope: Namespaced\n  names:\n    plural: backups\n    singular: backup\n    kind: Backup\n    shortNames: [bk]\n  versions:\n    - name: v1\n      served: true\n      storage: true\n      additionalPrinterColumns:\n        - name: Database\n          type: string\n          jsonPath: .spec.database\n        - name: Phase\n          type: string\n          jsonPath: .status.phase\n        - name: Job\n          type: string\n          jsonPath: .status.jobName\n        - name: Age\n          type: date\n          jsonPath: .metadata.creationTimestamp\n      schema:\n        openAPIV3Schema:\n          type: object\n          properties:\n            spec:\n              type: object\n              properties:\n                database:\n                  type: string\n                  pattern: "^[a-z][a-z0-9-]{0,30}$"\n                  x-kubernetes-validations:\n                    - rule: "self == oldSelf"\n                      message: "database cannot change; create a new Backup"\n                retries:\n                  type: integer\n                  minimum: 0\n                  default: 2\n            status:\n              type: object\n              properties:\n                phase:\n                  type: string\n                jobName:\n                  type: string\n                observedGeneration:\n                  type: integer\n',
    expected: /^\s*maximum:\s*5\s*$/m,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:49:1
✖ files: crd.yaml has the status subresource (0.202319ms)
  AssertionError [ERR_ASSERTION]: no status subresource: add subresources: with status: {} to the version, so status is written through /status and a status write does not raise the generation
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:50:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'apiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata:\n  name: backups.kapra.example\n  labels:\n    kc.challenge: "16"\nspec:\n  group: kapra.example\n  scope: Namespaced\n  names:\n    plural: backups\n    singular: backup\n    kind: Backup\n    shortNames: [bk]\n  versions:\n    - name: v1\n      served: true\n      storage: true\n      additionalPrinterColumns:\n        - name: Database\n          type: string\n          jsonPath: .spec.database\n        - name: Phase\n          type: string\n          jsonPath: .status.phase\n        - name: Job\n          type: string\n          jsonPath: .status.jobName\n        - name: Age\n          type: date\n          jsonPath: .metadata.creationTimestamp\n      schema:\n        openAPIV3Schema:\n          type: object\n          properties:\n            spec:\n              type: object\n              properties:\n                database:\n                  type: string\n                  pattern: "^[a-z][a-z0-9-]{0,30}$"\n                  x-kubernetes-validations:\n                    - rule: "self == oldSelf"\n                      message: "database cannot change; create a new Backup"\n                retries:\n                  type: integer\n                  minimum: 0\n                  default: 2\n            status:\n              type: object\n              properties:\n                phase:\n                  type: string\n                jobName:\n                  type: string\n                observedGeneration:\n                  type: integer\n',
    expected: /^\s*status:\s*\{\s*\}\s*$/m,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:53:1
✖ facts: the live CRD has the three fixes (0.307261ms)
  AssertionError [ERR_ASSERTION]: c16.p1.crd_requires_database is missing: run node challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:34:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:54:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:59:1
✖ facts: only nightly is allowed, the four others are refused (0.323385ms)
  AssertionError [ERR_ASSERTION]: c16.p1.allowed is missing: run node challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:34:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:60:19)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:71:1
✖ facts: with --validate=false the unknown field is pruned (0.135071ms)
  AssertionError [ERR_ASSERTION]: c16.p1.pruned_without_validation is missing: run node challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:34:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs:72:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
[... 67 more lines of this output left out of this file; the full log is in the artifact ...]
# Install the starter CRD, wait for it, see the new kind
$ kubectl --context kind-kc-c16 apply -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
customresourcedefinition.apiextensions.k8s.io/backups.kapra.example created

$ kubectl wait --for=condition=Established crd/backups.kapra.example --timeout=60s
customresourcedefinition.apiextensions.k8s.io/backups.kapra.example condition met

$ kubectl api-resources --api-group=kapra.example
NAME      SHORTNAMES   APIVERSION         NAMESPACED   KIND
backups   bk           kapra.example/v1   true         Backup

# The two faults: both are accepted
$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/too-many.yaml
backup.kapra.example/too-many created (server dry run)

$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/no-database.yaml
backup.kapra.example/no-database created (server dry run)

# Fix the three faults (the reference crd.yaml) and apply
$ cp -R challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/reference/. challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/ && rm -rf challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
diff --git a/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml b/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
index 5e97bf6..5aabbf2 100644
--- a/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
+++ b/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
@@ -16,6 +16,8 @@ spec:
     - name: v1
       served: true
       storage: true                    # exactly one version is stored
+      subresources:
+        status: {}
       additionalPrinterColumns:
         - name: Database
           type: string
@@ -35,6 +37,7 @@ spec:
           properties:
             spec:
               type: object
+              required: [database]
               properties:
                 database:
                   type: string
@@ -45,6 +48,7 @@ spec:
                 retries:
                   type: integer
                   minimum: 0
+                  maximum: 5
                   default: 2
             status:
               type: object

$ kubectl --context kind-kc-c16 apply -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml
customresourcedefinition.apiextensions.k8s.io/backups.kapra.example configured

$ kubectl wait --for=condition=Established crd/backups.kapra.example --timeout=60s
customresourcedefinition.apiextensions.k8s.io/backups.kapra.example condition met

# The five samples against the fixed schema
$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/nightly.yaml
backup.kapra.example/nightly created (server dry run)

$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/too-many.yaml
The Backup "too-many" is invalid: spec.retries: Invalid value: 9: spec.retries in body should be less than or equal to 5
(exit 1)

$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/no-database.yaml
The Backup "no-database" is invalid: 
* spec.database: Required value
* <nil>: Invalid value: null: some validation rules were not checked because the object was invalid; correct the existing errors to complete validation
(exit 1)

$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/bad-name.yaml
The Backup "bad-name" is invalid: spec.database: Invalid value: "Shop_DB": spec.database in body should match '^[a-z][a-z0-9-]{0,30}$'
(exit 1)

$ kubectl --context kind-kc-c16 apply --dry-run=server -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml
Error from server (BadRequest): error when creating "challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml": Backup in version "v1" cannot be handled as a Backup: strict decoding error: unknown field "spec.schedule"
(exit 1)

$ kubectl --context kind-kc-c16 create --dry-run=server --validate=false -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml -o jsonpath="{.spec}"
{"database":"shop","retries":2}

# Store nightly, the default, the status write, the generation, the CEL rule
$ kubectl --context kind-kc-c16 apply -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/nightly.yaml
backup.kapra.example/nightly created

$ kubectl get backup nightly -n c16 -o jsonpath="{.spec.retries} {.metadata.generation}"
2 1

$ kubectl --context kind-kc-c16 patch backup nightly -n c16 --subresource=status --type=merge -p '{"status":{"phase":"Running"}}'
backup.kapra.example/nightly patched

$ kubectl get backups -n c16
NAME      DATABASE   PHASE     JOB   AGE
nightly   shop       Running         0s

$ kubectl get backup nightly -n c16 -o jsonpath="{.metadata.generation}"
1

$ kubectl --context kind-kc-c16 patch backup nightly -n c16 --type=merge -p '{"spec":{"retries":3}}'
backup.kapra.example/nightly patched

$ kubectl get backup nightly -n c16 -o jsonpath="{.metadata.generation}"
2

$ kubectl --context kind-kc-c16 apply -n c16 -f challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/nightly-orders.yaml
The Backup "nightly" is invalid: spec.database: Invalid value: "orders": database cannot change; create a new Backup
(exit 1)

$ kubectl --context kind-kc-c16 delete backup nightly -n c16
backup.kapra.example "nightly" deleted from c16 namespace

# Record it, the facts, the test
$ node challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/run.mjs
context guard: ok (kind-kc-c16)
dry run nightly: backup.kapra.example/nightly created (server dry run)
dry run too-many: The Backup "too-many" is invalid: spec.retries: Invalid value: 9: spec.retries in body should be less than or equal to 5
dry run no-database: The Backup "no-database" is invalid: 
dry run bad-name: The Backup "bad-name" is invalid: spec.database: Invalid value: "Shop_DB": spec.database in body should match '^[a-z][a-z0-9-]{0,30}$'
dry run typo: Error from server (BadRequest): error when creating "/home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml": Backup in version "v1" cannot be handled as a Backup: strict decoding error: unknown field "spec.schedule"
apply nightly-orders: The Backup "nightly" is invalid: spec.database: Invalid value: "orders": database cannot change; create a new Backup

established:          yes, in 86 ms
allowed:              nightly
refused:              bad-name, no-database, too-many, typo
pruned without check: yes (spec.schedule dropped)
default retries:      2
generation:           1 at create, 1 after a status write, 2 after a spec change
status on main path:  ignored
database change:      refused (database cannot change; create a new Backup)
schema:               requires database yes, retries maximum 5, status subresource yes, scope Namespaced
refused too-many: The Backup "too-many" is invalid: spec.retries: Invalid value: 9: spec.retries in body should be less than or equal to 5
refused no-database: The Backup "no-database" is invalid: 
refused bad-name: The Backup "bad-name" is invalid: spec.database: Invalid value: "Shop_DB": spec.database in body should match '^[a-z][a-z0-9-]{0,30}$'
refused typo: Error from server (BadRequest): error when creating "/home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml": Backup in version "v1" cannot be handled as a Backup: strict decoding error: unknown field "spec.schedule"

facts written: node toolkit/facts.js c16.p1   results: challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/results.md

$ node toolkit/facts.js c16.p1
c16.p1.allowed                   = ["nightly"]
c16.p1.crd_requires_database     = true
c16.p1.crd_retries_maximum       = 5
c16.p1.crd_scope                 = "Namespaced"
c16.p1.crd_status_subresource    = true
c16.p1.database_change_refused   = true
c16.p1.default_retries           = 2
c16.p1.established_ms            = 86
c16.p1.generation_after_spec     = 2
c16.p1.generation_after_status   = 1
c16.p1.generation_at_create      = 1
c16.p1.pruned_without_validation = true
c16.p1.refusal_reasons           = {"too-many":"The Backup \"too-many\" is invalid: spec.retries: Invalid value: 9: spec.retries in body should be less than or equal to 5","no-database":"The Backup \"no-database\" is invalid: ","bad-name":"The Backup \"bad-name\" is invalid: spec.database: Invalid value: \"Shop_DB\": spec.database in body should match '^[a-z][a-z0-9-]{0,30}$'","typo":"Error from server (BadRequest): error when creating \"/home/runner/work/_temp/ref/challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/samples/typo.yaml\": Backup in version \"v1\" cannot be handled as a Backup: strict decoding error: unknown field \"spec.schedule\""}
c16.p1.refused                   = ["bad-name","no-database","too-many","typo"]
c16.p1.status_ignored_on_main    = true
c16.p1.status_write_ok           = true

$ node --test challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/test.mjs
✔ files: crd.yaml requires spec.database (0.985904ms)
✔ files: crd.yaml caps retries at 5 (0.283406ms)
✔ files: crd.yaml has the status subresource (0.183068ms)
✔ facts: the live CRD has the three fixes (0.342066ms)
✔ facts: only nightly is allowed, the four others are refused (0.679067ms)
✔ facts: with --validate=false the unknown field is pruned (0.189545ms)
✔ facts: the default fills in retries 2 at generation 1 (0.139004ms)
✔ facts: status goes through /status and leaves the generation alone (0.18103ms)
✔ facts: the database cannot change (0.170443ms)
ℹ tests 9
ℹ suites 0
ℹ pass 9
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 61.663631

$ git add challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/crd.yaml challenges/challenge-16-crds-and-operators/part-1-a-crd-with-a-schema/results.md facts.json && git commit -m "Challenge 16 part 1: a CRD with a schema"
[main f85cef6] Challenge 16 part 1: a CRD with a schema
 3 files changed, 60 insertions(+), 1 deletion(-)
 create mode 100644 facts.json
```
