# Challenge 4, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid each part's reference/ folder over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose). The `git rm` of `base/configmap.yaml` was run as the README says.

Key numbers: dev 1 ready with LOG_LEVEL `debug` and greeting `Kapra dev`; prod 3 ready with LOG_LEVEL `warn`; the generated ConfigMap name carries a hash; a changed setting rolled the Pods in **0.6 s** (new ReplicaSet), and 2 generated ConfigMaps exist afterwards (the old one is left behind). The test passes (5 of 5).

```text
==================================================================
Part 2: one base, two overlays
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs
✖ the base generates daftar-config instead of listing configmap.yaml (1.966082ms)
✔ no overlay holds a copy of deployment.yaml (0.72806ms)
✖ dev builds 1 replica with LOG_LEVEL debug and the dev config.json (40.934482ms)
✖ prod builds 3 replicas with LOG_LEVEL warn and pageSize 50 (40.188093ms)
✖ the facts show both environments and a rollout on change (0.255757ms)
ℹ tests 5
ℹ suites 0
ℹ pass 1
ℹ fail 4
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 160.325733

✖ failing tests:

test at challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:34:1
✖ the base generates daftar-config instead of listing configmap.yaml (1.966082ms)
  AssertionError [ERR_ASSERTION]: base/kustomization.yaml still lists configmap.yaml under resources: a plain ConfigMap does not roll the Pods when it changes
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:36:10)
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

test at challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:53:1
✖ dev builds 1 replica with LOG_LEVEL debug and the dev config.json (40.934482ms)
  AssertionError [ERR_ASSERTION]: dev builds LOG_LEVEL: info; the dev generator should merge LOG_LEVEL=debug
  
  'info' !== 'debug'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:56:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'info',
    expected: 'debug',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:61:1
✖ prod builds 3 replicas with LOG_LEVEL warn and pageSize 50 (40.188093ms)
  AssertionError [ERR_ASSERTION]: prod builds replicas: 1; add replicas.yaml under patches
  
  1 !== 3
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:63:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 3,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:69:1
✖ the facts show both environments and a rollout on change (0.255757ms)
  AssertionError [ERR_ASSERTION]: no c4.p2 facts yet: run node challenges/challenge-4-configuration/part-2-two-overlays/run.mjs
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-2-two-overlays/test.mjs:70:10)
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
(exit 1)

# Steps 2 and 3: both builds have a plain daftar-config name
$ kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/dev
apiVersion: v1
kind: Namespace
metadata:
  name: daftar-dev
---
apiVersion: v1
data:
  LOG_LEVEL: info
  config.json: |
    {"greeting": "Welcome to Kapra", "pageSize": 20}
kind: ConfigMap
metadata:
  name: daftar-config
  namespace: daftar-dev
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: daftar-dev
spec:
  ports:
  - name: http
    port: 80
    targetPort: 8080
  selector:
    app: daftar-api
---
apiVersion: v1
kind: LimitRange
metadata:
  labels:
    kc.toolkit: limitrange
  name: kc-defaults
  namespace: daftar-dev
spec:
  limits:
  - default:
      memory: 256Mi
    defaultRequest:
      memory: 64Mi
    type: Container
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  namespace: daftar-dev
spec:
  replicas: 1
  selector:
    matchLabels:
      app: daftar-api
  template:
    metadata:
      labels:
        app: daftar-api
    spec:
      containers:
      - env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              key: LOG_LEVEL
              name: daftar-config
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080
        volumeMounts:
        - mountPath: /etc/daftar
          name: config
          readOnly: true
      volumes:
      - configMap:
          items:
          - key: config.json
            path: config.json
          name: daftar-config
        name: config

$ kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod
apiVersion: v1
kind: Namespace
metadata:
  name: daftar-prod
---
apiVersion: v1
data:
  LOG_LEVEL: debug
  config.json: |
    {"greeting": "Welcome to Kapra", "pageSize": 20}
kind: ConfigMap
metadata:
  name: daftar-config
  namespace: daftar-prod
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: daftar-prod
spec:
  ports:
  - name: http
    port: 80
    targetPort: 8080
  selector:
    app: daftar-api
---
apiVersion: v1
kind: LimitRange
metadata:
  labels:
    kc.toolkit: limitrange
  name: kc-defaults
  namespace: daftar-prod
spec:
  limits:
  - default:
      memory: 256Mi
    defaultRequest:
      memory: 64Mi
    type: Container
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  namespace: daftar-prod
spec:
  replicas: 1
  selector:
    matchLabels:
      app: daftar-api
  template:
    metadata:
      labels:
        app: daftar-api
    spec:
      containers:
      - env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              key: LOG_LEVEL
              name: daftar-config
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080
        volumeMounts:
        - mountPath: /etc/daftar
          name: config
          readOnly: true
      volumes:
      - configMap:
          items:
          - key: config.json
            path: config.json
          name: daftar-config
        name: config

# Step 4: fix the files in the table
$ cp -R challenges/challenge-4-configuration/part-2-two-overlays/reference/. challenges/challenge-4-configuration/part-2-two-overlays/ && rm -rf challenges/challenge-4-configuration/part-2-two-overlays/reference   (the reference fix, laid over its parent)

$ git status --short challenges/challenge-4-configuration/part-2-two-overlays
 M challenges/challenge-4-configuration/part-2-two-overlays/base/kustomization.yaml
 M challenges/challenge-4-configuration/part-2-two-overlays/overlays/dev/kustomization.yaml
 M challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/kustomization.yaml
 D challenges/challenge-4-configuration/part-2-two-overlays/reference/base/kustomization.yaml
 D challenges/challenge-4-configuration/part-2-two-overlays/reference/overlays/dev/kustomization.yaml
 D challenges/challenge-4-configuration/part-2-two-overlays/reference/overlays/prod/kustomization.yaml
 D challenges/challenge-4-configuration/part-2-two-overlays/reference/overlays/prod/replicas.yaml
?? challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/replicas.yaml

# Step 5: git rm of the plain ConfigMap
$ git rm challenges/challenge-4-configuration/part-2-two-overlays/base/configmap.yaml
rm 'challenges/challenge-4-configuration/part-2-two-overlays/base/configmap.yaml'

# Step 6: the prod build has a hashed name and replicas: 3
$ kubectl kustomize challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod
apiVersion: v1
kind: Namespace
metadata:
  name: daftar-prod
---
apiVersion: v1
data:
  LOG_LEVEL: warn
  config.json: |
    {"greeting": "Welcome to Kapra", "pageSize": 50}
kind: ConfigMap
metadata:
  labels:
    app: daftar-api
  name: daftar-config-dm76669bmm
  namespace: daftar-prod
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: daftar-prod
spec:
  ports:
  - name: http
    port: 80
    targetPort: 8080
  selector:
    app: daftar-api
---
apiVersion: v1
kind: LimitRange
metadata:
  labels:
    kc.toolkit: limitrange
  name: kc-defaults
  namespace: daftar-prod
spec:
  limits:
  - default:
      memory: 256Mi
    defaultRequest:
      memory: 64Mi
    type: Container
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: daftar-api
  namespace: daftar-prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: daftar-api
  template:
    metadata:
      labels:
        app: daftar-api
    spec:
      containers:
      - env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              key: LOG_LEVEL
              name: daftar-config-dm76669bmm
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080
        volumeMounts:
        - mountPath: /etc/daftar
          name: config
          readOnly: true
      volumes:
      - configMap:
          items:
          - key: config.json
            path: config.json
          name: daftar-config-dm76669bmm
        name: config

# Steps 7 and 8: apply dev and prod
$ kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/dev
namespace/daftar-dev created
configmap/daftar-config-9k6dfb49b5 created
service/daftar-api created
limitrange/kc-defaults created
deployment.apps/daftar-api created

$ kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod
namespace/daftar-prod created
configmap/daftar-config-dm76669bmm created
service/daftar-api created
limitrange/kc-defaults created
deployment.apps/daftar-api created

$ kubectl -n daftar-prod rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 0 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 3 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 2 of 3 updated replicas are available...
deployment "daftar-api" successfully rolled out

# Step 9: 3/3
$ kubectl -n daftar-prod get deployment daftar-api
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   3/3     3            3           1s

# Step 10: one ConfigMap with a 10 character suffix
$ kubectl -n daftar-prod get configmap -l app=daftar-api
NAME                       DATA   AGE
daftar-config-dm76669bmm   2      1s

# Step 11: diff is empty when the build matches the cluster; change pageSize, look again, put the value back
$ kubectl diff -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod

$ sed -i 's/"pageSize": 50/"pageSize": 60/' challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/config.json && cat challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/config.json
{"greeting": "Welcome to Kapra", "pageSize": 60}

$ kubectl diff -k challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod | grep -E '^[+-].*(daftar-config|pageSize)'
-              name: daftar-config-dm76669bmm
+              name: daftar-config-8chtdf7th4
-          name: daftar-config-dm76669bmm
+          name: daftar-config-8chtdf7th4
--- /tmp/LIVE-2619942700/v1.ConfigMap.daftar-prod.daftar-config-8chtdf7th4	2026-12-14 11:19:09.360274079 +0000
+++ /tmp/MERGED-349035958/v1.ConfigMap.daftar-prod.daftar-config-8chtdf7th4	2026-12-14 11:19:09.360274079 +0000
+    {"greeting": "Welcome to Kapra", "pageSize": 60}
+  name: daftar-config-8chtdf7th4

$ sed -i 's/"pageSize": 60/"pageSize": 50/' challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/config.json && cat challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/config.json
{"greeting": "Welcome to Kapra", "pageSize": 50}

$ git diff --stat -- challenges/challenge-4-configuration/part-2-two-overlays/overlays/prod/config.json

# Step 12: run.mjs
$ node challenges/challenge-4-configuration/part-2-two-overlays/run.mjs
context guard: ok (kind-kc-c4)
dev: 1 ready, LOG_LEVEL=debug, greeting=Kapra dev
prod: 3 ready, LOG_LEVEL=warn, greeting=Welcome to Kapra
dev template uses daftar-config-9k6dfb49b5
copy with LOG_LEVEL=error applied: template uses daftar-config-mdh4dd4fdg
new ReplicaSet: yes, rollout took 0.6 s
ConfigMaps with app=daftar-api in daftar-dev: 2
restored dev overlay
wrote 9 facts to facts.json (c4.p2.*)

# Step 13: the test passes
$ node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs
✔ the base generates daftar-config instead of listing configmap.yaml (2.64841ms)
✔ no overlay holds a copy of deployment.yaml (0.836225ms)
✔ dev builds 1 replica with LOG_LEVEL debug and the dev config.json (42.794105ms)
✔ prod builds 3 replicas with LOG_LEVEL warn and pageSize 50 (98.937338ms)
✔ the facts show both environments and a rollout on change (0.342921ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 262.135676

$ git add -A challenges/challenge-4-configuration/part-2-two-overlays && git commit -m "Challenge 4 part 2: one base, a generated ConfigMap, dev and prod overlays"
[main 5ae6e82] Challenge 4 part 2: one base, a generated ConfigMap, dev and prod overlays
 8 files changed, 21 insertions(+), 54 deletions(-)
 delete mode 100644 challenges/challenge-4-configuration/part-2-two-overlays/base/configmap.yaml
 rename challenges/challenge-4-configuration/part-2-two-overlays/{reference => }/overlays/prod/replicas.yaml (100%)
 delete mode 100644 challenges/challenge-4-configuration/part-2-two-overlays/reference/base/kustomization.yaml
 delete mode 100644 challenges/challenge-4-configuration/part-2-two-overlays/reference/overlays/dev/kustomization.yaml
 delete mode 100644 challenges/challenge-4-configuration/part-2-two-overlays/reference/overlays/prod/kustomization.yaml
```
