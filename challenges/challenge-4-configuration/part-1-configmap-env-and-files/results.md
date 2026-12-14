# Challenge 4, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid each part's reference/ folder over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose).

Key numbers: the file in the running Pod changed **88.3 s** after the ConfigMap edit; the LOG_LEVEL variable still said `info` in that Pod (the ConfigMap said `warn`) and became `warn` only after the restart. The test passes (4 of 4).

```text
==================================================================
Part 1: a ConfigMap as a variable and as a file
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs
✖ LOG_LEVEL is read from the ConfigMap (1.152693ms)
✖ config.json is mounted as a folder, without subPath (0.277724ms)
✖ facts for c4.p1 exist (1.253663ms)
✖ the file changed in the running Pod, the variable only after a restart (0.351807ms)
ℹ tests 4
ℹ suites 0
ℹ pass 0
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 70.991081

✖ failing tests:

test at challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:25:1
✖ LOG_LEVEL is read from the ConfigMap (1.152693ms)
  AssertionError [ERR_ASSERTION]: deployment.yaml line 24 sets LOG_LEVEL with a literal value, debug. Use valueFrom and configMapKeyRef.
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:30:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:38:1
✖ config.json is mounted as a folder, without subPath (0.277724ms)
  AssertionError [ERR_ASSERTION]: deployment.yaml line 28 mounts config.json with subPath. A subPath mount never gets updates.
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:43:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:51:1
✖ facts for c4.p1 exist (1.253663ms)
  AssertionError [ERR_ASSERTION]: run.mjs has not written c4.p1 yet. Run it after you fix deployment.yaml.
  + actual - expected
  
  + [
  +   'c4.p1.env_from_configmap',
  +   'c4.p1.subpath_used',
  +   'c4.p1.initial_log_level',
  +   'c4.p1.file_update_s',
  +   'c4.p1.env_log_level_before_restart',
  +   'c4.p1.env_log_level_after_restart'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:54:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'c4.p1.env_from_configmap', 'c4.p1.subpath_used', 'c4.p1.initial_log_level', 'c4.p1.file_update_s', 'c4.p1.env_log_level_before_restart', 'c4.p1.env_log_level_after_restart' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:57:1
✖ the file changed in the running Pod, the variable only after a restart (0.351807ms)
  AssertionError [ERR_ASSERTION]: the Pod started with LOG_LEVEL=undefined: it should read info from the ConfigMap. Fix deployment.yaml and run run.mjs again
  + actual - expected
  
  + undefined
  - 'info'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs:58:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'info',
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Step 2: the namespace c4-p1 and its LimitRange
$ kubectl --context kind-kc-c4 apply -f challenges/challenge-4-configuration/part-1-configmap-env-and-files/namespace.yaml
namespace/c4-p1 created
limitrange/kc-defaults created

# Step 3: daftar-config
$ kubectl --context kind-kc-c4 apply -f challenges/challenge-4-configuration/part-1-configmap-env-and-files/configmap.yaml
configmap/daftar-config created

# Step 4: LOG_LEVEL and config.json under data
$ kubectl -n c4-p1 get configmap daftar-config -o yaml
apiVersion: v1
data:
  LOG_LEVEL: info
  config.json: |
    {"greeting": "Welcome to Kapra", "pageSize": 20}
kind: ConfigMap
metadata:
  annotations:
    kubectl.kubernetes.io/last-applied-configuration: |
      {"apiVersion":"v1","data":{"LOG_LEVEL":"info","config.json":"{\"greeting\": \"Welcome to Kapra\", \"pageSize\": 20}\n"},"kind":"ConfigMap","metadata":{"annotations":{},"name":"daftar-config","namespace":"c4-p1"}}
  creationTimestamp: "2026-12-14T11:17:35Z"
  name: daftar-config
  namespace: c4-p1
  resourceVersion: "550"
  uid: ffd87c3a-9db1-4284-924f-2b40f2834252

# Step 5: fix deployment.yaml (valueFrom for LOG_LEVEL, a folder mount without subPath)
$ cp -R challenges/challenge-4-configuration/part-1-configmap-env-and-files/reference/. challenges/challenge-4-configuration/part-1-configmap-env-and-files/ && rm -rf challenges/challenge-4-configuration/part-1-configmap-env-and-files/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-4-configuration/part-1-configmap-env-and-files/deployment.yaml
diff --git a/challenges/challenge-4-configuration/part-1-configmap-env-and-files/deployment.yaml b/challenges/challenge-4-configuration/part-1-configmap-env-and-files/deployment.yaml
index 66a87bf..4579e21 100644
--- a/challenges/challenge-4-configuration/part-1-configmap-env-and-files/deployment.yaml
+++ b/challenges/challenge-4-configuration/part-1-configmap-env-and-files/deployment.yaml
@@ -21,12 +21,18 @@ spec:
             - containerPort: 8080
           env:
             - name: LOG_LEVEL
-              value: debug
+              valueFrom:
+                configMapKeyRef:
+                  name: daftar-config
+                  key: LOG_LEVEL
           volumeMounts:
             - name: config
-              mountPath: /etc/daftar/config.json
-              subPath: config.json
+              mountPath: /etc/daftar
+              readOnly: true
       volumes:
         - name: config
           configMap:
             name: daftar-config
+            items:
+              - key: config.json
+                path: config.json

# Step 6: run.mjs
$ node challenges/challenge-4-configuration/part-1-configmap-env-and-files/run.mjs
context guard: ok (kind-kc-c4)
applied namespace, configmap, deployment in c4-p1
initial: LOG_LEVEL=info, greeting=Welcome to Kapra
patched daftar-config: LOG_LEVEL=warn, greeting=Updated by run.mjs
file changed after 88.3 s
LOG_LEVEL in the running Pod: info
rollout restart done
LOG_LEVEL after the restart: warn
restored daftar-config
wrote 6 facts to facts.json (c4.p1.*)

# Step 7: the test passes
$ node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs
✔ LOG_LEVEL is read from the ConfigMap (0.655382ms)
✔ config.json is mounted as a folder, without subPath (0.176427ms)
✔ facts for c4.p1 exist (0.52432ms)
✔ the file changed in the running Pod, the variable only after a restart (0.140588ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 56.441594

$ git add -A challenges/challenge-4-configuration/part-1-configmap-env-and-files && git commit -m "Challenge 4 part 1: LOG_LEVEL from the ConfigMap, config.json as a folder mount"
[main 7457804] Challenge 4 part 1: LOG_LEVEL from the ConfigMap, config.json as a folder mount
 2 files changed, 9 insertions(+), 41 deletions(-)
 delete mode 100644 challenges/challenge-4-configuration/part-1-configmap-env-and-files/reference/deployment.yaml
```
