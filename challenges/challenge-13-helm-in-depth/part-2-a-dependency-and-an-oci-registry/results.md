# Challenge 13, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, chart-testing v3.15.0 and Node.js 24, Docker Engine 28.0.4. Run 49277505387 of the workflow k8s-ref-runs-b2 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: `dependency-draft.yaml` pasted at the end of `Chart.yaml`, `/postgres` removed from the repository, and `condition: postgres.enabled` added by `sed`. After the condition the lock was out of sync and `run.mjs` stopped, so the script ran `helm dependency update` as the error says, then `run.mjs` again, which passes. The fix is now in the course (2026-12-14): README step 11 tells the learner to update the dependencies again after adding the condition. The registry `kc-registry` (registry:3.1.2) was started by `tools/registry.mjs`.

Key numbers: the first `helm dependency update` failed on `charts/postgres/postgres`; the second saved 1 chart and wrote `Chart.lock`; prod rendered a StatefulSet before the condition and none after. `run.mjs`: registry tags **0.1.0 and 0.1.1**, the build kept the locked version, daftar-api 0.2.0 pushed with digest `sha256:3180...a9b3`, install by version **14.5 s**, install by digest ok, an unknown digest refused, Postgres **1** ready replica. The test passes.

```text
Part 2: a dependency through a registry on the runner
==================================================================

# Step 1: the registry
$ node challenges/challenge-13-helm-in-depth/tools/registry.mjs
context guard: ok (kind-kc-c13)
registry: started kc-registry from registry:3.1.2
registry: connected kc-registry to the kind network
registry: localhost:5001 ready for kc-c13 (1 node)

# Step 2: the Secret
$ kubectl --context kind-kc-c13 apply -n daftar -f challenges/challenge-13-helm-in-depth/secret.yaml
secret/kapra-db-auth configured

# Steps 3 to 5: lint, package and push the postgres subchart
$ helm lint challenges/challenge-13-helm-in-depth/charts/postgres --strict
==> Linting challenges/challenge-13-helm-in-depth/charts/postgres
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed

$ helm package challenges/challenge-13-helm-in-depth/charts/postgres -d challenges/challenge-13-helm-in-depth/dist
Successfully packaged chart and saved it to: challenges/challenge-13-helm-in-depth/dist/postgres-0.1.0.tgz

$ helm push challenges/challenge-13-helm-in-depth/dist/postgres-0.1.0.tgz oci://localhost:5001/charts --plain-http
Pushed: localhost:5001/charts/postgres:0.1.0
Digest: sha256:1d80b9fb6726dcd0eaf4346b40ed0d949ffcbb749d83b29134c06dad549b1e00

# Step 6: paste dependency-draft.yaml at the end of Chart.yaml
$ cat challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/dependency-draft.yaml >> challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml

$ cat challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml
apiVersion: v2
name: daftar-api
description: The Kapra api from Docker in Practice
type: application
version: 0.2.0
appVersion: "1.0.0"
# Paste this at the end of charts/daftar-api/Chart.yaml
dependencies:
  - name: postgres
    version: "~0.1.0"
    repository: "oci://localhost:5001/charts/postgres"

# Step 7: dependency update fails: the repository holds the chart's name
$ helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http
Error: could not retrieve list of tags for repository oci://localhost:5001/charts/postgres: GET "http://localhost:5001/v2/charts/postgres/postgres/tags/list": response status code 404: name unknown: repository name not known to registry: map[name:charts/postgres/postgres]
(exit 1)

# Step 8: remove /postgres from the repository
$ sed -i 's#oci://localhost:5001/charts/postgres#oci://localhost:5001/charts#' challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml

# Step 9: dependency update: Saving 1 charts, a Chart.lock
$ helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http
Saving 1 charts
Downloading postgres from repo oci://localhost:5001/charts
Pulled: localhost:5001/charts/postgres:0.1.0
Digest: sha256:1d80b9fb6726dcd0eaf4346b40ed0d949ffcbb749d83b29134c06dad549b1e00
Deleting outdated charts

$ cat challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.lock
dependencies:
- name: postgres
  repository: oci://localhost:5001/charts
  version: 0.1.0
digest: sha256:c519030c76c7e82df5c93e1966aef9b758d08b6e1ff7b7f2e5b6d5927c542d07
generated: "2026-12-14T11:39:44.313965447Z"

# Step 10: the test names the missing condition
$ node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs
▶ Chart.yaml and Chart.lock (no Helm needed)
  ✔ the dependency points at the registry, not at the chart (1.928235ms)
  ✔ the version is a range that accepts 0.1.0 (0.343499ms)
  ✖ postgres.enabled turns the dependency off (0.812468ms)
  ✔ Chart.lock records postgres 0.1.x from the registry (0.410289ms)
✖ Chart.yaml and Chart.lock (no Helm needed) (4.46248ms)
▶ the built chart (needs helm dependency build and Helm)
  ✔ the dependency archive is in charts/ (0.823409ms)
  ✔ dev renders Postgres and points the api at it (69.611103ms)
  ✖ prod renders no Postgres (66.205372ms)
✖ the built chart (needs helm dependency build and Helm) (137.026607ms)
▶ facts from run.mjs
  ✖ the charts went through the registry (0.346904ms)
  ✖ installs by version and by digest, and an unknown digest is refused (0.159245ms)
  ✖ the lock won, Postgres runs, prod has none (0.215079ms)
✖ facts from run.mjs (1.014308ms)
ℹ tests 10
ℹ suites 3
ℹ pass 5
ℹ fail 5
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 209.766864

✖ failing tests:

test at challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:38:3
✖ postgres.enabled turns the dependency off (0.812468ms)
  AssertionError [ERR_ASSERTION]: without a condition, postgres.enabled: false changes nothing
  + actual - expected
  
  + undefined
  - 'postgres.enabled'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:39:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'postgres.enabled',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:67:3
✖ prod renders no Postgres (66.205372ms)
  AssertionError [ERR_ASSERTION]: without a condition, postgres.enabled: false changes nothing
  + actual - expected
  
  + {
  +   apiVersion: 'apps/v1',
  +   kind: 'StatefulSet',
  +   metadata: {
  +     labels: {
  +       'app.kubernetes.io/instance': 'daftar-api',
  +       'app.kubernetes.io/managed-by': 'Helm',
  +       'app.kubernetes.io/name': 'postgres',
  +       'helm.sh/chart': 'postgres-0.1.0',
  +       'kc.challenge': '13'
  +     },
  +     name: 'daftar-api-postgres'
  +   },
  +   spec: {
  +     replicas: 1,
  +     selector: {
  +       matchLabels: {
  +         'app.kubernetes.io/instance': 'daftar-api',
  +         'app.kubernetes.io/name': 'postgres'
  +       }
  +     },
  +     serviceName: 'daftar-api-postgres',
  +     template: {
  +       metadata: {
  +         labels: {
  +           'app.kubernetes.io/instance': 'daftar-api',
  +           'app.kubernetes.io/managed-by': 'Helm',
  +           'app.kubernetes.io/name': 'postgres',
  +           'helm.sh/chart': 'postgres-0.1.0',
  +           'kc.challenge': '13'
  +         }
  +       },
  +       spec: {
  +         containers: [
  +           {
  +             env: [
  +               {
  +                 name: 'POSTGRES_USER',
  +                 value: 'kapra'
  +               },
  +               {
  +                 name: 'POSTGRES_DB',
  +                 value: 'kapra'
  +               },
  +               {
  +                 name: 'POSTGRES_PASSWORD',
  +                 valueFrom: {
  +                   secretKeyRef: {
  +                     key: 'POSTGRES_PASSWORD',
  +                     name: 'kapra-db-auth'
  +                   }
  +                 }
  +               }
  +             ],
  +             image: 'postgres:18.6-alpine',
  +             imagePullPolicy: 'IfNotPresent',
  +             name: 'postgres',
  +             ports: [
  +               {
  +                 containerPort: 5432
  +               }
  +             ],
  +             readinessProbe: {
  +               exec: {
  +                 command: [
  +                   'pg_isready',
  +                   '-U',
  +                   'kapra',
  +                   '-d',
  +                   'kapra'
  +                 ]
  +               },
  +               periodSeconds: 5
  +             },
  +             resources: {
  +               limits: {
  +                 cpu: '500m',
  +                 memory: '512Mi'
  +               },
  +               requests: {
  +                 cpu: '100m',
  +                 memory: '256Mi'
  +               }
  +             },
  +             volumeMounts: [
  +               {
  +                 mountPath: '/var/lib/postgresql',
  +                 name: 'data'
  +               }
  +             ]
  +           }
  +         ]
  +       }
  +     },
  +     volumeClaimTemplates: [
  +       {
  +         metadata: {
  +           labels: {
  +             'kc.challenge': '13'
  +           },
  +           name: 'data'
  +         },
  +         spec: {
  +           accessModes: [
  +             'ReadWriteOnce'
  +           ],
  +           resources: {
  +             requests: {
  +               storage: '1Gi'
  +             }
  +           }
  +         }
  +       }
  +     ]
  +   }
  + }
  - null
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:69:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: { apiVersion: 'apps/v1', kind: 'StatefulSet', metadata: { name: 'daftar-api-postgres', labels: [Object] }, spec: { serviceName: 'daftar-api-postgres', replicas: 1, selector: [Object], template: [Object], volumeClaimTemplates: [Array] } },
    expected: null,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:80:3
✖ the charts went through the registry (0.346904ms)
  AssertionError [ERR_ASSERTION]: c13.p2.postgres_pushed is missing: run node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:76:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:81:18)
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

test at challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:85:3
✖ installs by version and by digest, and an unknown digest is refused (0.159245ms)
  AssertionError [ERR_ASSERTION]: c13.p2.install_by_version_ok is missing: run node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:76:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:86:18)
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

test at challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:91:3
✖ the lock won, Postgres runs, prod has none (0.215079ms)
  AssertionError [ERR_ASSERTION]: c13.p2.build_keeps_locked_version is missing: run node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
      at need (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:76:12)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs:92:18)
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

# Step 11: prod still renders a StatefulSet; add condition: postgres.enabled
$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/prod.yaml | grep -E '^kind:'
kind: Service
kind: Service
kind: Deployment
kind: StatefulSet
kind: Pod

$ sed -i '/repository:/a\    condition: postgres.enabled' challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml

$ cat challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml
apiVersion: v2
name: daftar-api
description: The Kapra api from Docker in Practice
type: application
version: 0.2.0
appVersion: "1.0.0"
# Paste this at the end of charts/daftar-api/Chart.yaml
dependencies:
  - name: postgres
    version: "~0.1.0"
    repository: "oci://localhost:5001/charts"
    condition: postgres.enabled

$ helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/prod.yaml | grep -E '^kind:'
kind: Service
kind: Deployment
kind: Pod

$ diff challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml challenges/challenge-13-helm-in-depth/reference/charts/daftar-api/Chart.yaml
7d6
< # Paste this at the end of charts/daftar-api/Chart.yaml
(exit 1)

# Step 12: run.mjs
$ node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
context guard: ok (kind-kc-c13)
registry: localhost:5001 ok
pushed postgres 0.1.0: ok
helm dependency build failed: Error: the lock file (Chart.lock) is out of sync with the dependencies file (Chart.yaml). Please update the dependencies with 'helm dependency update'
(exit 1)

# Not in the README: the lock is out of sync with Chart.yaml; helm dependency update, as the error says, then run.mjs again
$ helm dependency update challenges/challenge-13-helm-in-depth/charts/daftar-api --plain-http
Saving 1 charts
Downloading postgres from repo oci://localhost:5001/charts
Pulled: localhost:5001/charts/postgres:0.1.1
Digest: sha256:102c20aca7d565d7b1fa71c61f5cf2c04d4af63cdbffc4112b7a37c06c462116
Deleting outdated charts

$ node challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/run.mjs
context guard: ok (kind-kc-c13)
registry: localhost:5001 ok
pushed postgres 0.1.0: ok
dependency build: postgres 0.1.1 (registry has 0.1.0,0.1.1; the lock wins)
prod renders postgres: no
pushed daftar-api 0.2.0: sha256:31808435f18485ff7258e0864466571be7465ddf64e78cb607605acad715a9b3
install by version 0.2.0: deployed
install by digest: deployed
install by an unknown digest: refused
postgres ready replicas: 1
facts written: c13.p2

# Steps 13 to 15: the facts, the history, the Pods
$ node toolkit/facts.js c13.p2
c13.p2.build_keeps_locked_version = true
c13.p2.built_dependency_version   = "0.1.1"
c13.p2.chart_digest               = "sha256:31808435f18485ff7258e0864466571be7465ddf64e78cb607605acad715a9b3"
c13.p2.install_by_digest_ok       = true
c13.p2.install_by_version_ok      = true
c13.p2.install_by_version_s       = 14.5
c13.p2.postgres_pushed            = true
c13.p2.postgres_ready_replicas    = 1
c13.p2.prod_renders_postgres      = false
c13.p2.registry_postgres_tags     = "0.1.0,0.1.1"
c13.p2.revision                   = 3
c13.p2.unknown_digest_refused     = true

$ helm history daftar-api -n daftar
REVISION	UPDATED                 	STATUS    	CHART           	APP VERSION	DESCRIPTION     
1       	Mon Dec 14 11:39:34 2026	superseded	daftar-api-0.2.0	1.0.0      	Install complete
2       	Mon Dec 14 11:39:45 2026	superseded	daftar-api-0.2.0	1.0.0      	Upgrade complete
3       	Mon Dec 14 11:40:00 2026	deployed  	daftar-api-0.2.0	1.0.0      	Upgrade complete

$ kubectl get pods -n daftar
NAME                          READY   STATUS      RESTARTS   AGE
daftar-api-5fb7b88bd9-87hdz   1/1     Running     0          26s
daftar-api-5fb7b88bd9-rjj8c   1/1     Running     0          26s
daftar-api-postgres-0         1/1     Running     0          15s
daftar-api-test-ready         0/1     Completed   0          23s

# Step 16: the test
$ node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs
▶ Chart.yaml and Chart.lock (no Helm needed)
  ✔ the dependency points at the registry, not at the chart (1.911082ms)
  ✔ the version is a range that accepts 0.1.0 (0.373996ms)
  ✔ postgres.enabled turns the dependency off (0.24255ms)
  ✔ Chart.lock records postgres 0.1.x from the registry (0.440234ms)
✔ Chart.yaml and Chart.lock (no Helm needed) (3.807566ms)
▶ the built chart (needs helm dependency build and Helm)
  ✔ the dependency archive is in charts/ (0.25017ms)
  ✔ dev renders Postgres and points the api at it (69.469237ms)
  ✔ prod renders no Postgres (64.955384ms)
✔ the built chart (needs helm dependency build and Helm) (135.06148ms)
▶ facts from run.mjs
  ✔ the charts went through the registry (0.520621ms)
  ✔ installs by version and by digest, and an unknown digest is refused (0.124278ms)
  ✔ the lock won, Postgres runs, prod has none (0.309627ms)
✔ facts from run.mjs (1.36244ms)
ℹ tests 10
ℹ suites 3
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 200.961958

$ git add challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.yaml challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.lock challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry facts.json && git commit -m "Challenge 13 part 2: a dependency through a registry"
[main ad816ac] Challenge 13 part 2: a dependency through a registry
 4 files changed, 39 insertions(+), 2 deletions(-)
 create mode 100644 challenges/challenge-13-helm-in-depth/charts/daftar-api/Chart.lock
```
