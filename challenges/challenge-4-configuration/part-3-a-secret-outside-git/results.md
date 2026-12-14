# Challenge 4, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49273679925 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run needed: none. The README steps ran as written; the script laid each part's reference/ folder over the starter at the step where the README says to edit, and ran the starter test first (it failed on purpose). The two `db.env` values are made-up fakes of the script (not the reference files), the `.gitignore` rule was added before any `git add`, and `git rm` removed `overlays/prod/secret.yaml`.

Key numbers: dev Secret hashed, `DB_PASSWORD` set in the Pod, prod build has a hashed `daftar-db` Secret, both `db.env` files ignored, **0** hits in tracked files and history, **0** tracked Secret manifests. The test passes (6 of 6).

```text
==================================================================
Part 3: a Secret that stays out of Git
==================================================================

# The test fails on purpose
$ node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs
✖ both db.env files exist and hold a made-up value (1.338272ms)
✖ both db.env files are ignored and untracked (6.280565ms)
✖ no tracked file and no commit holds either value or its base64 (1.260304ms)
✖ no tracked file in challenge 4 contains kind: Secret (5.551764ms)
✖ both overlays build a daftar-db Secret with a hash suffix (38.060607ms)
✖ the dev Pod reports that DB_PASSWORD is set (0.143737ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 135.834891

✖ failing tests:

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:21:1
✖ both db.env files exist and hold a made-up value (1.338272ms)
  AssertionError [ERR_ASSERTION]: overlays/dev/db.env is missing: copy overlays/dev/db.env.example to overlays/dev/db.env and put a made-up value in it
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:25:12)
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

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:35:1
✖ both db.env files are ignored and untracked (6.280565ms)
  AssertionError [ERR_ASSERTION]: overlays/dev/db.env is not ignored: add the line db.env to this part's .gitignore
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:39:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:43:1
✖ no tracked file and no commit holds either value or its base64 (1.260304ms)
  AssertionError [ERR_ASSERTION]: both db.env files need a value first
  
  0 !== 2
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:45:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:51:1
✖ no tracked file in challenge 4 contains kind: Secret (5.551764ms)
  AssertionError [ERR_ASSERTION]: challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml still holds a Secret manifest: git rm it and drop it from resources
  + actual - expected
  
  + [
  +   'challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:55:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:58:1
✖ both overlays build a daftar-db Secret with a hash suffix (38.060607ms)
  AssertionError [ERR_ASSERTION]: the dev build has no Secret daftar-db: add a secretGenerator that reads db.env
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:62:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:70:1
✖ the dev Pod reports that DB_PASSWORD is set (0.143737ms)
  AssertionError [ERR_ASSERTION]: no c4.p3 facts yet: run node challenges/challenge-4-configuration/part-3-a-secret-outside-git/run.mjs
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs:71:10)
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

# db.env from the examples, with a fake of my own in each (made up by this script)
$ cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env.example challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env

$ cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env.example challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env

$ printf 'DB_PASSWORD=%s\n' "$DEVPW" > challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env

$ printf 'DB_PASSWORD=%s\n' "$PRODPW" > challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env

$ git status --short challenges/challenge-4-configuration/part-3-a-secret-outside-git
?? challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env
?? challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env

# The ignore rule first (the reference .gitignore holds the line db.env)
$ cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/reference/.gitignore challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore   (the reference fix of this file)

$ git diff -- challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore
diff --git a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore
index 02c2a26..453f884 100644
--- a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore
+++ b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore
@@ -1 +1,2 @@
-# TODO: keep the db.env files out of Git
+# Keep the db.env files out of Git: they hold the database password.
+db.env

$ git check-ignore -v challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env
challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore:2:db.env	challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env

$ git status --short challenges/challenge-4-configuration/part-3-a-secret-outside-git
 M challenges/challenge-4-configuration/part-3-a-secret-outside-git/.gitignore

# Both generators; prod drops secret.yaml from resources
$ cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/reference/overlays/dev/kustomization.yaml challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/kustomization.yaml   (the reference fix of this file)

$ cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/reference/overlays/prod/kustomization.yaml challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/kustomization.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays
diff --git a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/kustomization.yaml b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/kustomization.yaml
index cc4283a..8b470a5 100644
--- a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/kustomization.yaml
+++ b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/kustomization.yaml
@@ -4,4 +4,10 @@ namespace: c4-p3-dev
 resources:
   - namespace.yaml
   - ../../base
-# TODO: a secretGenerator daftar-db that reads db.env, with the label app: daftar-api
+generatorOptions:
+  labels:
+    app: daftar-api
+secretGenerator:
+  - name: daftar-db
+    envs:
+      - db.env
diff --git a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/kustomization.yaml b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/kustomization.yaml
index 8440b92..ca73909 100644
--- a/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/kustomization.yaml
+++ b/challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/kustomization.yaml
@@ -4,4 +4,10 @@ namespace: c4-p3-prod
 resources:
   - namespace.yaml
   - ../../base
-  - secret.yaml
+generatorOptions:
+  labels:
+    app: daftar-api
+secretGenerator:
+  - name: daftar-db
+    envs:
+      - db.env

$ git rm challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml
rm 'challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml'

# The build shows the fake in base64: only a made up CI value here
$ kubectl kustomize challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev
apiVersion: v1
kind: Namespace
metadata:
  name: c4-p3-dev
---
apiVersion: v1
data:
  DB_PASSWORD: Y2ktZmFrZS1kZXYtcHctNzczMQ==
kind: Secret
metadata:
  labels:
    app: daftar-api
  name: daftar-db-h65fd5tf92
  namespace: c4-p3-dev
type: Opaque
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: c4-p3-dev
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
  namespace: c4-p3-dev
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
  namespace: c4-p3-dev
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
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              key: DB_PASSWORD
              name: daftar-db-h65fd5tf92
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080

$ kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev
namespace/c4-p3-dev created
secret/daftar-db-h65fd5tf92 created
service/daftar-api created
limitrange/kc-defaults created
deployment.apps/daftar-api created

$ kubectl -n c4-p3-dev rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 1 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl -n c4-p3-dev get secrets -l app=daftar-api
NAME                   TYPE     DATA   AGE
daftar-db-h65fd5tf92   Opaque   1      0s

$ kubectl -n c4-p3-dev get secrets -l app=daftar-api -o jsonpath='{.items[0].data.DB_PASSWORD}' | base64 --decode
ci-fake-dev-pw-7731

$ node challenges/challenge-4-configuration/part-3-a-secret-outside-git/run.mjs
context guard: ok (kind-kc-c4)
dev: DB_PASSWORD set in the Pod: yes
dev template uses the Secret daftar-db-h65fd5tf92
prod build holds a daftar-db Secret with a hash suffix: yes
both db.env files ignored by Git: yes
hits for your two values or their base64: 0 in tracked files, 0 in history
tracked files in challenges/challenge-4-configuration with kind Secret: 0
wrote 6 facts to facts.json (c4.p3.*); no value was printed or saved

$ node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs
✔ both db.env files exist and hold a made-up value (1.020075ms)
✔ both db.env files are ignored and untracked (10.958815ms)
✔ no tracked file and no commit holds either value or its base64 (87.134766ms)
✔ no tracked file in challenge 4 contains kind: Secret (10.281465ms)
✔ both overlays build a daftar-db Secret with a hash suffix (89.314642ms)
✔ the dev Pod reports that DB_PASSWORD is set (0.248164ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 280.02339
```
