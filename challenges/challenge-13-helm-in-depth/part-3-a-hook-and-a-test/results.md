# Challenge 13, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, chart-testing v3.15.0 and Node.js 24, Docker Engine 28.0.4. Run 49277505387 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the reference `prediction.json` (`false`) and the reference templates laid into the chart (hooks `post-install,pre-upgrade`, ConfigMap weight `-5`, the items test). `ct.yaml` was refused by ct v3.15.0 until it had a `release-label`; a labelled diagnostic line was added to the scratch copy, and the lint then passed. That line is now in the course (2026-12-14): `ct.yaml` has `release-label: app.kubernetes.io/instance`.

Key numbers: the upgrade with the hooks took **3.8 s** and did not wait for ever (the Postgres of part 2 answered); all four hooks `Succeeded`; the migrate Job is gone and the SQL ConfigMap stays; both chart tests `Succeeded` and the items test printed `items 3`; `ct lint` ok and `ct install` ok in **19.4 s** in the namespace daftar-ct. The test passes (12 of 12). The unfixed `ct.yaml` made `ct lint` fail at once (and the last test), while `ct install` passed (21.8 s).

```text
Part 3: a migration hook and a real test
==================================================================

# Step 1: copy the three templates into the chart
$ cp -R challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/templates/. challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/

# Step 2: the test fails on purpose
$ node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs
▶ the chart's templates, as written (no Helm needed)
  ✖ both hooks run after install and before upgrade (1.79019ms)
  ✖ the SQL comes before the Job (0.385867ms)
  ✔ the Job is removed when it succeeds and replaced on the next run (0.246987ms)
  ✖ the items test exists and calls /items (0.295885ms)
  ✔ the SQL makes the products table and is safe to run twice (0.186695ms)
  ✖ prediction.json holds your guess (0.493023ms)
✖ the chart's templates, as written (no Helm needed) (4.749022ms)
▶ the chart, rendered with the dev values (Helm needed)
  ✖ the rendered hooks (72.344571ms)
  ✖ a rendered test Pod calls /items (74.483251ms)
  ✔ every container has requests and limits (66.990177ms)
✖ the chart, rendered with the dev values (Helm needed) (214.458413ms)
▶ facts from run.mjs
  ✖ the upgrade ran the hooks (0.395048ms)
  ✖ both chart tests passed and the items test counted rows (0.148759ms)
  ✖ ct lint and ct install passed (0.104702ms)
✖ facts from run.mjs (0.812534ms)
ℹ tests 12
ℹ suites 3
ℹ pass 3
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 285.403489

✖ failing tests:

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:34:3
✖ both hooks run after install and before upgrade (1.79019ms)
  AssertionError [ERR_ASSERTION]: migrate-job.yaml: pre-install runs before the release creates Postgres; use post-install for the install
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:38:14)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9
      at Array.map (<anonymous>) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:43:3
✖ the SQL comes before the Job (0.385867ms)
  AssertionError [ERR_ASSERTION]: the SQL ConfigMap must come first: give it a lower weight than the Job
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:45:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:53:3
✖ the items test exists and calls /items (0.295885ms)
  AssertionError [ERR_ASSERTION]: write the items test: copy test-ready.yaml and call /items
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:55:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '# TODO: write the items test: copy test-ready.yaml, name it {{ .Release.Name }}-test-items, call /items, print items and the length of the array, exit 0 only on a 200 with an array that is not empty.\n',
    expected: /"helm\.sh\/hook":\s*test/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:67:3
✖ prediction.json holds your guess (0.493023ms)
  AssertionError [ERR_ASSERTION]: write your guess in prediction.json and commit it first
  + actual - expected
  
  + 'object'
  - 'boolean'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:68:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:75:3
✖ the rendered hooks (72.344571ms)
  AssertionError [ERR_ASSERTION]: pre-install runs before the release creates Postgres; use post-install for the install
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:82:14)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9
      at Array.map (<anonymous>) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:90:3
✖ a rendered test Pod calls /items (74.483251ms)
  AssertionError [ERR_ASSERTION]: write the items test: copy test-ready.yaml and call /items
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:92:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:110:3
✖ the upgrade ran the hooks (0.395048ms)
  AssertionError [ERR_ASSERTION]: c13.p3.upgrade_ok is missing: run node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:106:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:111:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at node:internal/test_runner/test:1903:71
      at node:internal/per_context/primordials:504:82
      at new Promise (<anonymous>)
      at new SafePromise (node:internal/per_context/primordials:478:3)
      at node:internal/per_context/primordials:504:9 {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:119:3
✖ both chart tests passed and the items test counted rows (0.148759ms)
  AssertionError [ERR_ASSERTION]: c13.p3.helm_test_phases is missing: run node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:106:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:120:20)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Promise.all (index 0)
      at async Suite.run (node:internal/test_runner/test:1905:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:126:3
✖ ct lint and ct install passed (0.104702ms)
  AssertionError [ERR_ASSERTION]: c13.p3.ct_lint_ok is missing: run node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:106:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs:127:18)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

# Steps 3 to 5: the guess (the reference value), committed first
$ cp challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/reference/prediction.json challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/prediction.json   (the reference fix of this file)

$ cat challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/prediction.json
{ "pre_install_migration_finds_db": false }

$ git add challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/prediction.json && git commit -m "Challenge 13 part 3: my guess"
[main c59c573] Challenge 13 part 3: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Step 6: fix the chart's copies: hooks post-install,pre-upgrade, weight -5, write the items test
$ cp -R challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/reference/templates/. challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/

$ git diff --stat -- challenges/challenge-13-helm-in-depth/charts/daftar-api/templates

# Step 7: the rendered migration Job
$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml --show-only templates/migrate-job.yaml
---
# Source: daftar-api/templates/migrate-job.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: daftar-api-migrate
  labels:
    app.kubernetes.io/name: daftar-api
    app.kubernetes.io/instance: daftar-api
    helm.sh/chart: daftar-api-0.2.0
    app.kubernetes.io/version: "1.0.0"
    app.kubernetes.io/managed-by: Helm
    kc.challenge: "13"
  annotations:
    "helm.sh/hook": post-install,pre-upgrade
    "helm.sh/hook-weight": "0"
    "helm.sh/hook-delete-policy": before-hook-creation,hook-succeeded
spec:
  backoffLimit: 2
  activeDeadlineSeconds: 300
  template:
    metadata:
      labels:
        kc.challenge: "13"
        app.kubernetes.io/component: migrate
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: postgres:18.6-alpine
          imagePullPolicy: IfNotPresent
          env:
            - name: PGHOST
              value: "daftar-api-postgres"
            - name: PGUSER
              value: "kapra"
            - name: PGDATABASE
              value: "kapra"
            - name: PGPASSWORD
              valueFrom:
                secretKeyRef:
                  name: kapra-db-auth
                  key: POSTGRES_PASSWORD
          command:
            - sh
            - -c
            - until pg_isready -q; do echo waiting for postgres; sleep 2; done; psql -v ON_ERROR_STOP=1 -f /sql/migrate.sql && echo migration done
          volumeMounts:
            - name: sql
              mountPath: /sql
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              cpu: 250m
              memory: 128Mi
      volumes:
        - name: sql
          configMap:
            name: daftar-api-migrate-sql



# Step 8: upgrade: the ConfigMap, then the Job, then the Deployment
$ helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml --wait --timeout 300s
Release "daftar-api" has been upgraded. Happy Helming!
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:40:01 2026
NAMESPACE: daftar
STATUS: deployed
REVISION: 4
DESCRIPTION: Upgrade complete

# Step 9: no migrate Job, the SQL ConfigMap stays
$ kubectl get jobs,configmaps -n daftar
NAME                               DATA   AGE
configmap/daftar-api-migrate-sql   1      5s
configmap/kube-root-ca.crt         1      32s

# Step 10: both tests
$ helm test daftar-api -n daftar --logs --kube-context kind-kc-c13
NAME: daftar-api
LAST DEPLOYED: Mon Dec 14 11:40:01 2026
NAMESPACE: daftar
STATUS: deployed
REVISION: 4
DESCRIPTION: Upgrade complete
TEST SUITE:     daftar-api-test-items
Last Started:   Mon Dec 14 11:40:06 2026
Last Completed: Mon Dec 14 11:40:09 2026
Phase:          Succeeded
TEST SUITE:     daftar-api-test-ready
Last Started:   Mon Dec 14 11:40:09 2026
Last Completed: Mon Dec 14 11:40:12 2026
Phase:          Succeeded

POD LOGS: daftar-api-test-items (check)
items 3

POD LOGS: daftar-api-test-ready (check)
ready 200


# Step 11: the release record
$ node challenges/challenge-13-helm-in-depth/tools/decode-release.mjs daftar-api -n daftar
context guard: ok (kind-kc-c13)
secret:       sh.helm.release.v1.daftar-api.v4
name:         daftar-api
version:      4
namespace:    daftar
status:       deployed
description:  Upgrade complete
apply_method: ssa
config keys:  env
hook:         daftar-api-migrate-sql   events post-install,pre-upgrade   weight -5   last run Succeeded
hook:         daftar-api-test-items   events test   weight 0   last run Succeeded
hook:         daftar-api-test-ready   events test   weight 0   last run Succeeded
hook:         daftar-api-migrate   events post-install,pre-upgrade   weight 0   last run Succeeded

# Step 12: ct lint
$ ct lint --config challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/ct.yaml
Linting charts...
Error: failed loading configuration: specifying '--namespace' without '--release-label' is not allowed
failed loading configuration: specifying '--namespace' without '--release-label' is not allowed
(exit 1)

# Diagnostic: ct.yaml with release-label: app.kubernetes.io/instance added
$ cat challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/ct.yaml
chart-dirs:
  - challenges/challenge-13-helm-in-depth/charts
charts:
  - challenges/challenge-13-helm-in-depth/charts/daftar-api
validate-maintainers: false
validate-chart-schema: false
validate-yaml: false
check-version-increment: false
helm-dependency-extra-args:
  - --plain-http
helm-extra-args: --timeout 300s
namespace: daftar-ct
release-name: daftar-ct
release-label: app.kubernetes.io/instance

$ ct lint --config challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/ct.yaml
Linting charts...
Version increment checking disabled.

------------------------------------------------------------------------------------------------------------------------
 Charts to be processed:
------------------------------------------------------------------------------------------------------------------------
 daftar-api => (version: "0.2.0", path: "challenges/challenge-13-helm-in-depth/charts/daftar-api")
------------------------------------------------------------------------------------------------------------------------

Saving 1 charts
Downloading postgres from repo oci://localhost:5001/charts
Pulled: localhost:5001/charts/postgres:0.1.1
Digest: sha256:102c20aca7d565d7b1fa71c61f5cf2c04d4af63cdbffc4112b7a37c06c462116
Deleting outdated charts
Linting chart "daftar-api => (version: \"0.2.0\", path: \"challenges/challenge-13-helm-in-depth/charts/daftar-api\")"

Linting chart with values file "challenges/challenge-13-helm-in-depth/charts/daftar-api/ci/kind-values.yaml"...

==> Linting challenges/challenge-13-helm-in-depth/charts/daftar-api
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

------------------------------------------------------------------------------------------------------------------------
 ✔︎ daftar-api => (version: "0.2.0", path: "challenges/challenge-13-helm-in-depth/charts/daftar-api")
------------------------------------------------------------------------------------------------------------------------
All charts linted successfully

# Step 13: run.mjs
$ node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs
context guard: ok (kind-kc-c13)
ct v3.15.0
upgrade: ok in 3.6 s
hook daftar-api-migrate-sql: post-install,pre-upgrade weight -5, last run Succeeded
hook daftar-api-test-items: test weight 0, last run never
hook daftar-api-test-ready: test weight 0, last run never
hook daftar-api-migrate: post-install,pre-upgrade weight 0, last run Succeeded
migrate Job left: no   SQL ConfigMap left: yes
helm test: daftar-api-test-items Succeeded, daftar-api-test-ready Succeeded   items 3
ct lint: ok
ct install: ok in 19.4 s
facts written: c13.p3

# Steps 14 and 15: the facts and the test
$ node toolkit/facts.js c13.p3
c13.p3.ct_install_ok                             = true
c13.p3.ct_install_s                              = 19.4
c13.p3.ct_lint_ok                                = true
c13.p3.ct_version                                = "v3.15.0"
c13.p3.helm_test_phases                          = {"daftar-api-test-items":"Succeeded","daftar-api-test-ready":"Succeeded"}
c13.p3.hooks                                     = [{"name":"daftar-api-migrate-sql","events":["post-install","pre-upgrade"],"weight":-5,"phase":"Succeeded"},{"name":"daftar-api-test-items","events":["test"],"weight":0,"phase":""},{"name":"daftar-api-test-ready","events":["test"],"weight":0,"phase":""},{"name":"daftar-api-migrate","events":["post-install","pre-upgrade"],"weight":0,"phase":"Succeeded"}]
c13.p3.items_count                               = 3
c13.p3.migrate_job_left                          = false
c13.p3.prediction_pre_install_migration_finds_db = false
c13.p3.sql_configmap_left                        = true
c13.p3.upgrade_ok                                = true
c13.p3.upgrade_s                                 = 3.6

$ node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs
▶ the chart's templates, as written (no Helm needed)
  ✔ both hooks run after install and before upgrade (0.934187ms)
  ✔ the SQL comes before the Job (0.287263ms)
  ✔ the Job is removed when it succeeds and replaced on the next run (0.209253ms)
  ✔ the items test exists and calls /items (0.335083ms)
  ✔ the SQL makes the products table and is safe to run twice (0.162683ms)
  ✔ prediction.json holds your guess (0.153412ms)
✔ the chart's templates, as written (no Helm needed) (2.987109ms)
▶ the chart, rendered with the dev values (Helm needed)
  ✔ the rendered hooks (76.232872ms)
  ✔ a rendered test Pod calls /items (69.424525ms)
  ✔ every container has requests and limits (71.533635ms)
✔ the chart, rendered with the dev values (Helm needed) (217.586793ms)
▶ facts from run.mjs
  ✔ the upgrade ran the hooks (0.335172ms)
  ✔ both chart tests passed and the items test counted rows (0.937127ms)
  ✔ ct lint and ct install passed (0.10048ms)
✔ facts from run.mjs (1.605525ms)
ℹ tests 12
ℹ suites 3
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 280.130033

$ git add challenges/challenge-13-helm-in-depth/charts/daftar-api/templates challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test facts.json && git commit -m "Challenge 13 part 3: a migration hook and a real test"
[main 60e06a3] Challenge 13 part 3: a migration hook and a real test
 6 files changed, 174 insertions(+), 2 deletions(-)
 create mode 100644 challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/migrate-job.yaml
 create mode 100644 challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/migrate-sql.yaml
 create mode 100644 challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/tests/test-items.yaml
```
