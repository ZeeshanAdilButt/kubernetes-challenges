# Challenge 14, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0 with three nodes, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2, cloud-provider-kind v0.12.0 and Node.js 24, Docker Engine 28.0.4. Run 49305693387 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The db.env file was made with a made-up password that is not printed, and stays out of Git (the test checks it). The reference manifests were laid over the starters after the starter test failed on purpose. Not in the README table: the script waited for the Gateway to answer 200 and for the HPA to show a CPU percentage before `run.mjs`.

Key numbers: three nodes Ready; the namespace enforces `restricted` and refuses a root Pod; web and api each ready on **2** nodes; postgres-0 and its volume on kc-c14-worker2 (which worker gets Postgres varies from run to run); **0** containers without requests or limits; memory limits at the HPA maximum **1344** MiB; the probe Pod could reach neither Postgres nor the api; `GET /` through the Gateway **200**; **6** items, **6** after a second migration, **6** after postgres-0 was deleted; the HPA reports CPU. The test passes (36 of 36).

```text
Challenge 14, reference run: tools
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
278b5a3 base

$ helm version --short
v4.3.2+g8346aaa

$ sudo sysctl fs.inotify.max_user_watches=524288 fs.inotify.max_user_instances=512
fs.inotify.max_user_watches = 524288
fs.inotify.max_user_instances = 512

$ free -m
               total        used        free      shared  buff/cache   available
Mem:            7776         814        6054          45        1203        6961
Swap:           3071           0        3071

$ nproc
2

Before part 1: the cluster, both images, cloud-provider-kind and metrics-server
============================================================


# Steps 1 to 4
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

$ node toolkit/cluster.mjs create kc-c14
cluster.mjs: creating kc-c14 from toolkit/kind/three-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c14-control-plane is Ready
cluster.mjs: node kc-c14-worker is Ready
cluster.mjs: node kc-c14-worker2 is Ready
cluster.mjs: current context is now kind-kc-c14
cluster.mjs: done in 61 s

$ kubectl config current-context
kind-kc-c14

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c14-control-plane   Ready    control-plane   29s   v1.37.0
kc-c14-worker          Ready    <none>          15s   v1.37.0
kc-c14-worker2         Ready    <none>          14s   v1.37.0

# Steps 5 to 8
$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.3s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.1s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 27.26MB / 50.91MB 0.3s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 32.51MB / 50.91MB 0.4s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 39.85MB / 50.91MB 0.5s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.33MB / 50.91MB 0.6s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.6s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.8s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 1.5s

#7 [2/3] WORKDIR /app
#7 DONE 1.6s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers done
#9 writing image sha256:7bea51842845eea3ac84077fd893e4413003e8373aa5fdd023d125182aba0f93 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.0s

$ docker build -t daftar-web:1.0.0 apps/daftar-web
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 592B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.1s

#3 [internal] load .dockerignore
#3 transferring context: 54B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [2/3] WORKDIR /app
#5 CACHED

#6 [internal] load build context
#6 transferring context: 8.50kB done
#6 DONE 0.0s

#7 [3/3] COPY server.mjs ./
#7 DONE 0.0s

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:2299f8d9e4c831d6fc3802c34fc762c0271dc06cc36de7dd72fda7176801053c done
#8 naming to docker.io/library/daftar-web:1.0.0 done
#8 DONE 0.0s

$ docker image inspect --format '{{.Config.User}}' daftar-api:1.0.0
10001:10001

$ docker image inspect --format '{{.Config.User}}' daftar-web:1.0.0
10001:10001

$ kind load docker-image daftar-api:1.0.0 --name kc-c14
Image: "daftar-api:1.0.0" with ID "sha256:7bea51842845eea3ac84077fd893e4413003e8373aa5fdd023d125182aba0f93" not yet present on node "kc-c14-worker", loading...
Image: "daftar-api:1.0.0" with ID "sha256:7bea51842845eea3ac84077fd893e4413003e8373aa5fdd023d125182aba0f93" not yet present on node "kc-c14-control-plane", loading...
Image: "daftar-api:1.0.0" with ID "sha256:7bea51842845eea3ac84077fd893e4413003e8373aa5fdd023d125182aba0f93" not yet present on node "kc-c14-worker2", loading...

$ kind load docker-image daftar-web:1.0.0 --name kc-c14
Image: "daftar-web:1.0.0" with ID "sha256:2299f8d9e4c831d6fc3802c34fc762c0271dc06cc36de7dd72fda7176801053c" not yet present on node "kc-c14-worker", loading...
Image: "daftar-web:1.0.0" with ID "sha256:2299f8d9e4c831d6fc3802c34fc762c0271dc06cc36de7dd72fda7176801053c" not yet present on node "kc-c14-control-plane", loading...
Image: "daftar-web:1.0.0" with ID "sha256:2299f8d9e4c831d6fc3802c34fc762c0271dc06cc36de7dd72fda7176801053c" not yet present on node "kc-c14-worker2", loading...

# Step 9: cloud-provider-kind in the background, and (not in the table) wait for the Gateway API types
$ sudo cloud-provider-kind   (in the background, log kept)

$ kubectl get crd gateways.gateway.networking.k8s.io httproutes.gateway.networking.k8s.io
NAME                                   SCOPE        VERSIONS              CREATED AT
gateways.gateway.networking.k8s.io     Namespaced   v1(storage),v1beta1   2026-12-14T14:13:08Z
httproutes.gateway.networking.k8s.io   Namespaced   v1(storage),v1beta1   2026-12-14T14:13:09Z

$ kubectl get gatewayclass
NAME                  CONTROLLER                            ACCEPTED   AGE
cloud-provider-kind   kind.sigs.k8s.io/gateway-controller   True       1s

# Step 10: metrics-server
$ node challenges/challenge-14-capstone/tools/install-metrics-server.mjs
context kind-kc-c14: ok
applying metrics-server/components-v0.9.1.yaml
added --kubelet-insecure-tls to the arguments (kind only)
metrics-server is rolled out; waiting for kubectl top nodes
kubectl top nodes answered after 5 s
NAME                   CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   
kc-c14-control-plane   80m          4%       652Mi           8%          
kc-c14-worker          81m          4%       164Mi           2%          
kc-c14-worker2         85m          4%       175Mi           2%

$ kubectl top nodes
NAME                   CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)   
kc-c14-control-plane   80m          4%       652Mi           8%          
kc-c14-worker          81m          4%       164Mi           2%          
kc-c14-worker2         85m          4%       175Mi           2%          

Part 1: run it
============================================================


# Step 11: db.env from db.env.example with a made-up password (the value is not printed)
$ cp challenges/challenge-14-capstone/kapra/manifests/db.env.example challenges/challenge-14-capstone/kapra/manifests/db.env   (then a made-up password is put in it; never printed)

# Step 12: the test fails on the starter
$ node --test challenges/challenge-14-capstone/part-1-run-it/test.mjs
▶ static: kapra/manifests (kubectl kustomize)
  ✔ kapra/manifests renders (kubectl kustomize) (0.720889ms)
  ✖ the Namespace kapra enforces the restricted profile (0.448902ms)
  ✖ daftar-web: 2 replicas or more, probes, spread (0.103857ms)
  ✖ daftar-api: no replicas field, probes, spread (0.080603ms)
  ✖ Service daftar-web: port 80 to 8080 (0.108235ms)
  ✖ Service daftar-api: port 80 to 8080 (0.074159ms)
  ✖ HorizontalPodAutoscaler daftar-api (0.097461ms)
  ✖ StatefulSet postgres with a claim template data (0.120267ms)
  ✖ Service postgres is headless (0.148527ms)
  ✖ the migration Job runs migrate.sql from a ConfigMap (0.192573ms)
  ✖ a default deny, and an egress rule for DNS (0.176975ms)
  ✖ a budget for web and one for the api, neither blocking every eviction (0.100488ms)
  ✖ the Gateway and the HTTPRoute (0.055599ms)
  ✖ every container sets CPU and memory requests and limits (0.045976ms)
  ✔ the memory limits fit 1536 MiB with the api at maxReplicas (0.061557ms)
  ✖ every Pod passes the restricted profile's fields (0.069567ms)
  ✔ no image uses :latest or no tag (0.045166ms)
  ✖ the Secret comes from a generator (0.068601ms)
  ✖ kapra/manifests/.gitignore ignores db.env (0.063712ms)
  ✔ Git tracks no db.env and no password line (0.064522ms)
✖ static: kapra/manifests (kubectl kustomize) (5.149782ms)
▶ live: the facts of part-1-run-it/run.mjs
  ✖ c14.p1.nodes_ready_count (0.293881ms)
  ✖ c14.p1.psa_enforce_level (0.113073ms)
  ✖ c14.p1.psa_root_pod_rejected (0.080532ms)
  ✖ c14.p1.workloads_ready (0.0688ms)
  ✖ c14.p1.migrate_complete (0.081426ms)
  ✖ c14.p1.web_nodes_count (0.043216ms)
  ✖ c14.p1.api_nodes_count (0.035128ms)
  ✖ c14.p1.containers_without_limits_count (0.063082ms)
  ✖ c14.p1.memory_limits_at_max_mb (0.035711ms)
  ✖ c14.p1.default_deny_present (0.033758ms)
  ✖ c14.p1.probe_to_postgres_blocked (0.033709ms)
  ✖ c14.p1.probe_to_api_blocked (0.035839ms)
  ✖ c14.p1.gateway_status_code (0.033979ms)
  ✖ c14.p1.hpa_cpu_reported (0.033459ms)
  ✖ the three item counts are equal and above 0 (0.033251ms)
  ✖ the volume of postgres-0 is on its node (0.03354ms)
✖ live: the facts of part-1-run-it/run.mjs (1.451418ms)
ℹ tests 36
ℹ suites 2
ℹ pass 4
ℹ fail 32
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 153.775901

✖ failing tests:

test at challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:34
✖ the Namespace kapra enforces the restricted profile (0.448902ms)
  AssertionError [ERR_ASSERTION]: namespace kapra has no pod-security.kubernetes.io/enforce label with the value restricted
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:60)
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

test at challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:34
✖ daftar-web: 2 replicas or more, probes, spread (0.103857ms)
  AssertionError [ERR_ASSERTION]: there is no Deployment daftar-web
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:60)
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

test at challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:34
✖ daftar-api: no replicas field, probes, spread (0.080603ms)
  AssertionError [ERR_ASSERTION]: there is no Deployment daftar-api
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:60)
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

test at challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:34
✖ Service daftar-web: port 80 to 8080 (0.108235ms)
  AssertionError [ERR_ASSERTION]: there is no Service daftar-web
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-14-capstone/part-1-run-it/test.mjs:15:60)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Suite.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Suite.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
[... 515 more lines of this output left out of this file; the full log is in the artifact ...]
# Step 13: the manifests (the reference set, including the .gitignore line for db.env)
$ cp -R challenges/challenge-14-capstone/reference/kapra/manifests/. challenges/challenge-14-capstone/kapra/manifests/   (the reference fix, laid over the starter)

$ ls challenges/challenge-14-capstone/kapra/manifests
api.yaml
db.env
db.env.example
gateway.yaml
kustomization.yaml
migrate-job.yaml
migrate.sql
namespace.yaml
network-policies.yaml
pdbs.yaml
postgres.yaml
web.yaml

# Steps 14 and 15: render it, and check that Git does not list db.env
$ kubectl kustomize challenges/challenge-14-capstone/kapra/manifests | sed -E 's/(POSTGRES_PASSWORD: ).*/\1<hidden>/'
apiVersion: v1
kind: Namespace
metadata:
  labels:
    kc.challenge: "14"
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: latest
    pod-security.kubernetes.io/warn: restricted
  name: kapra
---
apiVersion: v1
data:
  migrate.sql: |
    -- Kapra's catalogue: the table of challenge 7 and chapter 8.5. Use this file as it is.
    -- Safe to run twice: IF NOT EXISTS, and ON CONFLICT DO NOTHING, so a second run leaves six rows.
    CREATE TABLE IF NOT EXISTS products (
      sku text PRIMARY KEY,
      name text NOT NULL,
      price integer NOT NULL
    );
    INSERT INTO products (sku, name, price) VALUES
      ('KP-001', 'Eid tote', 2400),
      ('KP-002', 'Ajrak scarf', 1800),
      ('KP-003', 'Block print cushion', 2100),
      ('KP-004', 'Truck art coaster set', 900),
      ('KP-005', 'Hand-loomed khes throw', 4200),
      ('KP-006', 'Multani blue tile tray', 1500)
    ON CONFLICT (sku) DO NOTHING;
kind: ConfigMap
metadata:
  name: kapra-migrate-sql-f789ckff82
  namespace: kapra
---
apiVersion: v1
data:
  POSTGRES_PASSWORD: <hidden>
kind: Secret
metadata:
  name: kapra-db-t6k9g5cgfd
  namespace: kapra
type: Opaque
---
apiVersion: v1
kind: Service
metadata:
  labels:
    app: daftar-api
    kc.challenge: "14"
  name: daftar-api
  namespace: kapra
spec:
  ports:
  - port: 80
    targetPort: 8080
  selector:
    app: daftar-api
---
apiVersion: v1
kind: Service
metadata:
  labels:
    app: daftar-web
    kc.challenge: "14"
  name: daftar-web
  namespace: kapra
spec:
  ports:
  - port: 80
    targetPort: 8080
  selector:
    app: daftar-web
---
apiVersion: v1
kind: Service
metadata:
  labels:
    app: postgres
    kc.challenge: "14"
  name: postgres
  namespace: kapra
spec:
  clusterIP: None
  ports:
  - name: postgres
    port: 5432
    targetPort: 5432
  selector:
    app: postgres
---
apiVersion: apps/v1
kind: Deployment
metadata:
  labels:
    app: daftar-api
    kc.challenge: "14"
  name: daftar-api
  namespace: kapra
spec:
  selector:
    matchLabels:
      app: daftar-api
  strategy:
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
    type: RollingUpdate
  template:
    metadata:
      labels:
        app: daftar-api
        kc.challenge: "14"
    spec:
      containers:
      - env:
        - name: VERSION
          value: 1.0.0
        - name: DB_URL
          value: postgres://kapra@postgres:5432/kapra
        - name: DB_PASSWORD
          valueFrom:
[... 545 more lines of this output left out of this file; the full log is in the artifact ...]
$ git status --short challenges/challenge-14-capstone/kapra
 M challenges/challenge-14-capstone/kapra/manifests/.gitignore
 M challenges/challenge-14-capstone/kapra/manifests/kustomization.yaml
 M challenges/challenge-14-capstone/kapra/manifests/namespace.yaml
 M challenges/challenge-14-capstone/kapra/manifests/postgres.yaml
?? challenges/challenge-14-capstone/kapra/manifests/api.yaml
?? challenges/challenge-14-capstone/kapra/manifests/gateway.yaml
?? challenges/challenge-14-capstone/kapra/manifests/migrate-job.yaml
?? challenges/challenge-14-capstone/kapra/manifests/network-policies.yaml
?? challenges/challenge-14-capstone/kapra/manifests/pdbs.yaml
?? challenges/challenge-14-capstone/kapra/manifests/web.yaml

# Step 16: apply (a person reads the errors and applies again; this is the second apply when the first one stopped)
$ kubectl --context kind-kc-c14 apply -k challenges/challenge-14-capstone/kapra/manifests
namespace/kapra created
configmap/kapra-migrate-sql-f789ckff82 created
secret/kapra-db-t6k9g5cgfd created
service/daftar-api created
service/daftar-web created
service/postgres created
deployment.apps/daftar-api created
deployment.apps/daftar-web created
statefulset.apps/postgres created
poddisruptionbudget.policy/daftar-api created
poddisruptionbudget.policy/daftar-web created
horizontalpodautoscaler.autoscaling/daftar-api created
job.batch/kapra-migrate created
gateway.gateway.networking.k8s.io/kapra-gateway created
httproute.gateway.networking.k8s.io/kapra-web created
networkpolicy.networking.k8s.io/allow-dns created
networkpolicy.networking.k8s.io/api-egress-to-postgres created
networkpolicy.networking.k8s.io/api-ingress-from-web created
networkpolicy.networking.k8s.io/default-deny created
networkpolicy.networking.k8s.io/migrate-egress-to-postgres created
networkpolicy.networking.k8s.io/postgres-ingress-from-api-and-migrate created
networkpolicy.networking.k8s.io/web-egress-to-api created
networkpolicy.networking.k8s.io/web-ingress-from-anywhere created

# Steps 17 to 20
$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS     RESTARTS   AGE   IP           NODE             NOMINATED NODE   READINESS GATES
daftar-api-6947c965f4-6qqnp   1/1     Running    0          12s   10.244.1.5   kc-c14-worker    <none>           <none>
daftar-api-6947c965f4-845s6   1/1     Running    0          13s   10.244.2.3   kc-c14-worker2   <none>           <none>
daftar-web-65d885488f-442mv   1/1     Running    0          13s   10.244.1.3   kc-c14-worker    <none>           <none>
daftar-web-65d885488f-jhj85   1/1     Running    0          13s   10.244.2.4   kc-c14-worker2   <none>           <none>
kapra-migrate-ctsg9           0/1     Init:0/1   0          13s   10.244.1.4   kc-c14-worker    <none>           <none>
postgres-0                    1/1     Running    0          13s   10.244.2.6   kc-c14-worker2   <none>           <none>

$ kubectl get events -n kapra --sort-by=.lastTimestamp | tail -n 25
12s         Normal    ScalingReplicaSet       deployment/daftar-api                   Scaled up replica set daftar-api-6947c965f4 from 1 to 2
12s         Normal    Pulled                  pod/daftar-web-65d885488f-jhj85         Container image "daftar-web:1.0.0" already present on machine and can be accessed by the pod
12s         Normal    Scheduled               pod/daftar-api-6947c965f4-6qqnp         Successfully assigned kapra/daftar-api-6947c965f4-6qqnp to kc-c14-worker
12s         Normal    Pulled                  pod/daftar-api-6947c965f4-845s6         Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
12s         Normal    Created                 pod/daftar-api-6947c965f4-845s6         Container created
11s         Warning   Unhealthy               pod/daftar-api-6947c965f4-845s6         Readiness probe failed: Get "http://10.244.2.3:8080/ready": dial tcp 10.244.2.3:8080: connect: connection refused
11s         Normal    Started                 pod/daftar-api-6947c965f4-845s6         Container started
11s         Normal    Started                 pod/daftar-api-6947c965f4-6qqnp         Container started
11s         Normal    Started                 pod/daftar-web-65d885488f-jhj85         Container started
11s         Warning   Unhealthy               pod/daftar-web-65d885488f-442mv         Readiness probe failed: Get "http://10.244.1.3:8080/ready": dial tcp 10.244.1.3:8080: connect: connection refused
11s         Normal    Started                 pod/daftar-web-65d885488f-442mv         Container started
11s         Warning   Unhealthy               pod/daftar-api-6947c965f4-6qqnp         Readiness probe failed: Get "http://10.244.1.5:8080/ready": dial tcp 10.244.1.5:8080: connect: connection refused
11s         Normal    Pulling                 pod/kapra-migrate-ctsg9                 Pulling image "postgres:18.6-alpine"
11s         Normal    Pulled                  pod/daftar-api-6947c965f4-6qqnp         Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
11s         Normal    Created                 pod/daftar-api-6947c965f4-6qqnp         Container created
7s          Normal    ProvisioningSucceeded   persistentvolumeclaim/data-postgres-0   Successfully provisioned volume pvc-8668788d-c132-4a08-a89a-b87e6b590aa5
6s          Normal    Scheduled               pod/postgres-0                          Successfully assigned kapra/postgres-0 to kc-c14-worker2
6s          Normal    Created                 pod/kapra-migrate-ctsg9                 Container created
6s          Normal    Pulled                  pod/kapra-migrate-ctsg9                 Successfully pulled image "postgres:18.6-alpine" in 5.479s (5.479s including waiting). Image size: 120090937 bytes.
5s          Normal    Started                 pod/kapra-migrate-ctsg9                 Container started
5s          Normal    Pulling                 pod/postgres-0                          Pulling image "postgres:18.6-alpine"
2s          Normal    Pulled                  pod/postgres-0                          Successfully pulled image "postgres:18.6-alpine" in 3.072s (3.072s including waiting). Image size: 120090937 bytes.
2s          Normal    Created                 pod/postgres-0                          Container created
2s          Normal    Started                 pod/postgres-0                          Container started
1s          Warning   Unhealthy               pod/postgres-0                          Readiness probe failed: /var/run/postgresql:5432 - no response

$ kubectl get job kapra-migrate -n kapra
NAME            STATUS     COMPLETIONS   DURATION   AGE
kapra-migrate   Complete   1/1           19s        23s

$ kubectl get gateway -n kapra
NAME            CLASS                 ADDRESS      PROGRAMMED   AGE
kapra-gateway   cloud-provider-kind   172.18.0.5   True         23s

# Not in the table: the Gateway answers 200 and the HPA shows a CPU percentage before run.mjs starts
Gateway address: 172.18.0.5
$ curl -s -o /dev/null -w '%{http_code}\n' http://172.18.0.5/
200

$ kubectl get hpa -n kapra
NAME         REFERENCE               TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
daftar-api   Deployment/daftar-api   cpu: 1%/70%   2         4         2          33s

# Steps 21 to 23: run.mjs (about 5 minutes), the facts, the test
$ node challenges/challenge-14-capstone/part-1-run-it/run.mjs
context guard: ok (kind-kc-c14)
nodes ready: 3
namespace kapra: enforce restricted, root Pod refused yes
web ready on 2 nodes, api ready on 2 nodes, postgres-0 on kc-c14-worker2, its volume on kc-c14-worker2
containers without requests or limits: 0   memory limits at HPA max: 1344 MiB
probe kc-probe: postgres blocked yes, api blocked yes
GET / through kapra-gateway: 200
items: 6, after a second migration: 6, after postgres-0 was deleted: 6
hpa daftar-api reports cpu: yes
wrote 19 facts to facts.json

$ node toolkit/facts.js c14.p1
c14.p1.api_nodes_count                 = 2
c14.p1.containers_without_limits_count = 0
c14.p1.default_deny_present            = true
c14.p1.gateway_status_code             = 200
c14.p1.hpa_cpu_reported                = true
c14.p1.items_after_db_restart_count    = 6
c14.p1.items_count                     = 6
c14.p1.memory_limits_at_max_mb         = 1344
c14.p1.migrate_complete                = true
c14.p1.migrate_rerun_items_count       = 6
c14.p1.nodes_ready_count               = 3
c14.p1.postgres_node                   = "kc-c14-worker2"
c14.p1.probe_to_api_blocked            = true
c14.p1.probe_to_postgres_blocked       = true
c14.p1.psa_enforce_level               = "restricted"
c14.p1.psa_root_pod_rejected           = true
c14.p1.pv_node                         = "kc-c14-worker2"
c14.p1.web_nodes_count                 = 2
c14.p1.workloads_ready                 = true

$ node --test challenges/challenge-14-capstone/part-1-run-it/test.mjs
▶ static: kapra/manifests (kubectl kustomize)
  ✔ kapra/manifests renders (kubectl kustomize) (0.755784ms)
  ✔ the Namespace kapra enforces the restricted profile (0.083115ms)
  ✔ daftar-web: 2 replicas or more, probes, spread (0.063462ms)
  ✔ daftar-api: no replicas field, probes, spread (0.07071ms)
  ✔ Service daftar-web: port 80 to 8080 (0.184755ms)
  ✔ Service daftar-api: port 80 to 8080 (0.065798ms)
  ✔ HorizontalPodAutoscaler daftar-api (0.062137ms)
  ✔ StatefulSet postgres with a claim template data (3.238177ms)
  ✔ Service postgres is headless (0.15699ms)
  ✔ the migration Job runs migrate.sql from a ConfigMap (0.172349ms)
  ✔ a default deny, and an egress rule for DNS (0.593821ms)
  ✔ a budget for web and one for the api, neither blocking every eviction (0.049073ms)
  ✔ the Gateway and the HTTPRoute (0.037101ms)
  ✔ every container sets CPU and memory requests and limits (0.031355ms)
  ✔ the memory limits fit 1536 MiB with the api at maxReplicas (0.030466ms)
  ✔ every Pod passes the restricted profile's fields (0.225586ms)
  ✔ no image uses :latest or no tag (0.0482ms)
  ✔ the Secret comes from a generator (0.032195ms)
  ✔ kapra/manifests/.gitignore ignores db.env (0.01649ms)
  ✔ Git tracks no db.env and no password line (0.018735ms)
✔ static: kapra/manifests (kubectl kustomize) (7.225837ms)
▶ live: the facts of part-1-run-it/run.mjs
  ✔ c14.p1.nodes_ready_count (0.092929ms)
  ✔ c14.p1.psa_enforce_level (0.021536ms)
  ✔ c14.p1.psa_root_pod_rejected (0.016696ms)
  ✔ c14.p1.workloads_ready (0.016064ms)
  ✔ c14.p1.migrate_complete (0.038109ms)
  ✔ c14.p1.web_nodes_count (0.024982ms)
  ✔ c14.p1.api_nodes_count (0.025986ms)
  ✔ c14.p1.containers_without_limits_count (0.032938ms)
  ✔ c14.p1.memory_limits_at_max_mb (0.021855ms)
  ✔ c14.p1.default_deny_present (0.017938ms)
  ✔ c14.p1.probe_to_postgres_blocked (0.016903ms)
  ✔ c14.p1.probe_to_api_blocked (0.015855ms)
  ✔ c14.p1.gateway_status_code (0.015498ms)
  ✔ c14.p1.hpa_cpu_reported (0.015893ms)
  ✔ the three item counts are equal and above 0 (0.015873ms)
  ✔ the volume of postgres-0 is on its node (0.015566ms)
✔ live: the facts of part-1-run-it/run.mjs (0.695888ms)
ℹ tests 36
ℹ suites 2
ℹ pass 36
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 167.572286

# Steps 24 to 27: db.env is not tracked, commit (nothing is pushed)
$ git status --short challenges/challenge-14-capstone/kapra
 M challenges/challenge-14-capstone/kapra/manifests/.gitignore
 M challenges/challenge-14-capstone/kapra/manifests/kustomization.yaml
 M challenges/challenge-14-capstone/kapra/manifests/namespace.yaml
 M challenges/challenge-14-capstone/kapra/manifests/postgres.yaml
?? challenges/challenge-14-capstone/kapra/manifests/api.yaml
?? challenges/challenge-14-capstone/kapra/manifests/gateway.yaml
?? challenges/challenge-14-capstone/kapra/manifests/migrate-job.yaml
?? challenges/challenge-14-capstone/kapra/manifests/network-policies.yaml
?? challenges/challenge-14-capstone/kapra/manifests/pdbs.yaml
?? challenges/challenge-14-capstone/kapra/manifests/web.yaml

$ git add challenges/challenge-14-capstone/kapra facts.json && git commit -m "Capstone part 1: Kapra runs on three nodes"
[main d4e4e33] Capstone part 1: Kapra runs on three nodes
 11 files changed, 586 insertions(+), 11 deletions(-)
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/api.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/gateway.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/migrate-job.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/network-policies.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/pdbs.yaml
 create mode 100644 challenges/challenge-14-capstone/kapra/manifests/web.yaml
 create mode 100644 facts.json

db.env files tracked by Git: 0
```
