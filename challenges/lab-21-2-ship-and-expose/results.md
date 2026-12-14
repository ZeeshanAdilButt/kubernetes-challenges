# Lab 21.2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24, Docker Engine 28.0.4 and cloud-provider-kind v0.12.0. Run 49281909651 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core, job lab-21-2. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The lab has no steps to copy, so the script laid the lab's reference files (`api.yaml`, `postgres-service.yaml`, `web.yaml`) next to the given `namespace.yaml` and `postgres.yaml`, then followed the Commands table of the README: node label removed, `start.mjs`, cloud-provider-kind in the background (the second terminal), namespace, Secret `kapra-db` by command, apply the folder, endpoints, `kubectl diff`, the door, the test.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. No fix was proposed for this lab.

Key numbers: on the starter the test passes 3 of 14 checks (the Secret check, the namespace check and the guard) and fails the other 11. With the reference files applied, **14 of 14 pass**. `postgres`, `daftar-api` and `daftar-web` run 1, 3 and 2 Pods; the `daftar-api` EndpointSlice lists **3** ready addresses on port 8080; `kubectl diff -f kapra/` prints nothing; `GET /items` answers **200** and the page answers **200** through the door. The clock (`l21.2.minutes`) reads **1** minute, from `start.mjs` to the first full pass, because the files were laid in one step: a person takes much longer.

```text
Lab 21.2, reference run: tools
==================================================================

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
21e6147 base

$ nproc; free -m | head -n 2
2
               total        used        free      shared  buff/cache   available
Mem:            7932         859        5865          46        1517        7072


==================================================================
Start: the cluster, the images, the door
==================================================================

$ kind get clusters
No kind clusters found.

$ node toolkit/check-setup.mjs
Node.js 24                     ok     v24.22.3
Docker engine reachable        ok     28.0.4
Docker cgroup version 2        ok     2
kind v0.33.0                   ok     v0.33.0
kubectl 1.36 to 1.38           ok     v1.37.2
Memory Docker can use          info   7933 MB
Free disk for Docker           ok     12.5 GB free
Current kubectl context        info   none set
wrote 8 facts to facts.json (c0.p1.*); no check failed

$ node toolkit/cluster.mjs create kc-c21
cluster.mjs: creating kc-c21 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c21-control-plane is Ready
cluster.mjs: current context is now kind-kc-c21
cluster.mjs: done in 45 s

$ kubectl config current-context
kind-kc-c21

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.9s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 9.44MB / 50.91MB 0.3s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.2s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.2s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 41.94MB / 50.91MB 0.5s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.6s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.8s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.2s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.8s done
#9 writing image sha256:0387c5644eb4617e04fb8208ccf1009c0002db55e44bd40e3f3bbebc7eadbfac done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.8s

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
#8 exporting layers
#8 exporting layers 0.7s done
#8 writing image sha256:19dd5b184d786754907c34dff978a779337203e4a60b853b55f7184bc11687f5 done
#8 naming to docker.io/library/daftar-web:1.0.0 done
#8 DONE 0.7s

$ kind load docker-image daftar-api:1.0.0 --name kc-c21
Image: "daftar-api:1.0.0" with ID "sha256:0387c5644eb4617e04fb8208ccf1009c0002db55e44bd40e3f3bbebc7eadbfac" not yet present on node "kc-c21-control-plane", loading...

$ kind load docker-image daftar-web:1.0.0 --name kc-c21
Image: "daftar-web:1.0.0" with ID "sha256:19dd5b184d786754907c34dff978a779337203e4a60b853b55f7184bc11687f5" not yet present on node "kc-c21-control-plane", loading...

$ kubectl --context kind-kc-c21 label node kc-c21-control-plane node.kubernetes.io/exclude-from-external-load-balancers-
label "node.kubernetes.io/exclude-from-external-load-balancers" not found.
node/kc-c21-control-plane not labeled

$ node challenges/lab-21-2-ship-and-expose/start.mjs
context guard: ok (kind-kc-c21)
started lab 21.2 at 2026-12-14T12:05:26.639Z
next: apply kapra/namespace.yaml, then create the Secret kapra-db

$ sudo cloud-provider-kind   (in the background, log kept)


==================================================================
The lab
==================================================================

# The test fails on the starter (only the namespace and Postgres are given)
$ node --test challenges/lab-21-2-ship-and-expose/test.mjs
context guard: ok (kind-kc-c21)
✔ no file under kapra/ holds a Secret (2.347862ms)
✔ every manifest under kapra/ sets metadata.namespace: kapra (4.445206ms)
✖ the files describe the Service postgres: ClusterIP, port 5432 to postgres (4.261372ms)
✖ the files describe daftar-api: 3 replicas, DB_URL without a password, DB_PASSWORD from kapra-db, a ClusterIP Service on 80 (1.263644ms)
✖ the files describe daftar-web: 2 replicas, API_URL by Service name, the only LoadBalancer (1.813503ms)
✔ live: the context guard passes and start.mjs has run (85.573403ms)
✖ live: postgres, daftar-api and daftar-web run 1, 3 and 2 Pods (118.113522ms)
✖ live: each EndpointSlice lists its Pods on the right port (110.904902ms)
✖ live: DB_URL names postgres and holds no password; DB_PASSWORD comes from kapra-db (114.195721ms)
✖ live: API_URL is http://daftar-api, and only daftar-web is a LoadBalancer (193.058853ms)
✖ live: kubectl diff -f kapra/ prints nothing (599.147764ms)
✖ live: GET /items on the api answers 200 (217.935919ms)
✖ live: the page answers 200 through the door (58208.136529ms)
✖ live: every check passed, facts written (1.863565ms)
ℹ tests 14
ℹ suites 0
ℹ pass 3
ℹ fail 11
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 59868.266493

✖ failing tests:

test at challenges/lab-21-2-ship-and-expose/test.mjs:104:1
✖ the files describe the Service postgres: ClusterIP, port 5432 to postgres (4.261372ms)
  AssertionError [ERR_ASSERTION]: no Service postgres in kapra/: write it in a .yaml file next to postgres.yaml
      at find (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:50:10)
      at checkService (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:70:13)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:105:3)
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

test at challenges/lab-21-2-ship-and-expose/test.mjs:108:1
✖ the files describe daftar-api: 3 replicas, DB_URL without a password, DB_PASSWORD from kapra-db, a ClusterIP Service on 80 (1.263644ms)
  AssertionError [ERR_ASSERTION]: no Deployment daftar-api in kapra/: write it in a .yaml file next to postgres.yaml
      at find (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:50:10)
      at checkDeployment (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:80:13)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:109:13)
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

test at challenges/lab-21-2-ship-and-expose/test.mjs:117:1
✖ the files describe daftar-web: 2 replicas, API_URL by Service name, the only LoadBalancer (1.813503ms)
  AssertionError [ERR_ASSERTION]: no Deployment daftar-web in kapra/: write it in a .yaml file next to postgres.yaml
      at find (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:50:10)
      at checkDeployment (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:80:13)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:118:13)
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

test at challenges/lab-21-2-ship-and-expose/test.mjs:144:1
✖ live: postgres, daftar-api and daftar-web run 1, 3 and 2 Pods (118.113522ms)
  AssertionError [ERR_ASSERTION]: Deployment postgres not found in kapra: apply the folder
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:151:14)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: undefined,
    operator: 'fail',
    diff: 'simple'
  }

test at challenges/lab-21-2-ship-and-expose/test.mjs:163:1
✖ live: each EndpointSlice lists its Pods on the right port (110.904902ms)
  AssertionError [ERR_ASSERTION]: EndpointSlice of postgres: 0 ready addresses, expected 1; compare the Service selector with kubectl get pods -n kapra --show-labels

  0 !== 1

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:167:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 0,
    expected: 1,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-2-ship-and-expose/test.mjs:174:1
✖ live: DB_URL names postgres and holds no password; DB_PASSWORD comes from kapra-db (114.195721ms)
  Error [CommandError]: kubectl get deployment daftar-api -n kapra -o json failed (exit 1): Error from server (NotFound): namespaces "kapra" not found
      at kubectl (file:///home/runner/work/_temp/ref/toolkit/kube.js:243:27)
      at kubectlJson (file:///home/runner/work/_temp/ref/toolkit/kube.js:249:21)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:176:13)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    code: 1,
    stdout: '',
    stderr: 'Error from server (NotFound): namespaces "kapra" not found\n'
  }

test at challenges/lab-21-2-ship-and-expose/test.mjs:193:1
✖ live: API_URL is http://daftar-api, and only daftar-web is a LoadBalancer (193.058853ms)
  Error [CommandError]: kubectl get deployment daftar-web -n kapra -o json failed (exit 1): Error from server (NotFound): namespaces "kapra" not found
      at kubectl (file:///home/runner/work/_temp/ref/toolkit/kube.js:243:27)
      at kubectlJson (file:///home/runner/work/_temp/ref/toolkit/kube.js:249:21)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:195:13)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    code: 1,
    stdout: '',
    stderr: 'Error from server (NotFound): namespaces "kapra" not found\n'
  }

test at challenges/lab-21-2-ship-and-expose/test.mjs:210:1
✖ live: kubectl diff -f kapra/ prints nothing (599.147764ms)
  Error: kubectl diff failed (exit 2): Error from server (NotFound): namespaces "kapra" not found
      at diffClean (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/run.mjs:64:9)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:212:17)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/lab-21-2-ship-and-expose/test.mjs:218:1
✖ live: GET /items on the api answers 200 (217.935919ms)
  Error: kubectl port-forward service/daftar-api exited (1): Error from server (NotFound): namespaces "kapra" not found
      at ChildProcess.<anonymous> (file:///home/runner/work/_temp/ref/toolkit/kube.js:318:14)
      at ChildProcess.emit (node:events:514:28)
      at ChildProcess._handle.onexit (node:internal/child_process:324:12)

test at challenges/lab-21-2-ship-and-expose/test.mjs:226:1
✖ live: the page answers 200 through the door (58208.136529ms)
  Error: no address for the door daftar-web: start cloud-provider-kind in a second terminal and remove the node label (no load balancer address after 60 s: is cloud-provider-kind running with sudo or an administrator terminal?)
      at webStatus (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/run.mjs:84:11)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:228:15)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/lab-21-2-ship-and-expose/test.mjs:235:1
✖ live: every check passed, facts written (1.863565ms)
  AssertionError [ERR_ASSERTION]: fix the failed checks above first; no facts written (failed: replicas, endpoints, db, web, diff, items, door)
  + actual - expected

  + [
  +   'replicas',
  +   'endpoints',
  +   'db',
  +   'web',
  +   'diff',
  +   'items',
  +   'door'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-2-ship-and-expose/test.mjs:238:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'replicas', 'endpoints', 'db', 'web', 'diff', 'items', 'door' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Apply the namespace first, then the Secret by command
$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-2-ship-and-expose/kapra/namespace.yaml
namespace/kapra created
limitrange/kc-defaults created

$ kubectl --context kind-kc-c21 create secret generic kapra-db -n kapra --from-literal=password=fake-lab-password-21
secret/kapra-db created

# The manifests a learner writes from CONTRACT.md: the reference files, laid next to the given ones
$ cp challenges/lab-21-2-ship-and-expose/reference/kapra/*.yaml challenges/lab-21-2-ship-and-expose/kapra/ && rm -rf challenges/lab-21-2-ship-and-expose/reference

$ ls challenges/lab-21-2-ship-and-expose/kapra
CONTRACT.md
api.yaml
namespace.yaml
postgres-service.yaml
postgres.yaml
web.yaml

$ git status --short -- challenges/lab-21-2-ship-and-expose
 D challenges/lab-21-2-ship-and-expose/reference/kapra/api.yaml
 D challenges/lab-21-2-ship-and-expose/reference/kapra/postgres-service.yaml
 D challenges/lab-21-2-ship-and-expose/reference/kapra/web.yaml
?? challenges/lab-21-2-ship-and-expose/kapra/api.yaml
?? challenges/lab-21-2-ship-and-expose/kapra/postgres-service.yaml
?? challenges/lab-21-2-ship-and-expose/kapra/web.yaml

# Apply the folder
$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-2-ship-and-expose/kapra/
deployment.apps/daftar-api created
service/daftar-api created
namespace/kapra unchanged
limitrange/kc-defaults unchanged
service/postgres created
deployment.apps/postgres created
deployment.apps/daftar-web created
service/daftar-web created

$ kubectl rollout status deployment/postgres -n kapra --timeout=240s
Waiting for deployment "postgres" rollout to finish: 0 of 1 updated replicas are available...
deployment "postgres" successfully rolled out

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=240s
deployment "daftar-api" successfully rolled out

$ kubectl rollout status deployment/daftar-web -n kapra --timeout=240s
deployment "daftar-web" successfully rolled out

$ kubectl get pods -n kapra -o wide
NAME                          READY   STATUS    RESTARTS   AGE   IP            NODE                   NOMINATED NODE   READINESS GATES
daftar-api-5df996558b-fb7zh   1/1     Running   0          10s   10.244.0.7    kc-c21-control-plane   <none>           <none>
daftar-api-5df996558b-qz98m   1/1     Running   0          10s   10.244.0.5    kc-c21-control-plane   <none>           <none>
daftar-api-5df996558b-vdz6s   1/1     Running   0          10s   10.244.0.6    kc-c21-control-plane   <none>           <none>
daftar-web-585575bf8-bdtwh    1/1     Running   0          10s   10.244.0.10   kc-c21-control-plane   <none>           <none>
daftar-web-585575bf8-fjxp8    1/1     Running   0          10s   10.244.0.9    kc-c21-control-plane   <none>           <none>
postgres-78b8fdfd4f-75p74     1/1     Running   0          10s   10.244.0.8    kc-c21-control-plane   <none>           <none>

$ kubectl get endpointslices -n kapra
NAME               ADDRESSTYPE   PORTS   ENDPOINTS                          AGE
daftar-api-g4g58   IPv4          8080    10.244.0.5,10.244.0.7,10.244.0.6   10s
daftar-web-4hq8l   IPv4          8080    10.244.0.9,10.244.0.10             10s
postgres-s6rtf     IPv4          5432    10.244.0.8                         10s

# Compare the folder with the cluster: nothing
$ kubectl diff -f challenges/lab-21-2-ship-and-expose/kapra/

# Read the door
$ kubectl get service daftar-web -n kapra
NAME         TYPE           CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
daftar-web   LoadBalancer   10.96.119.198   172.18.0.3    80:32084/TCP   10s

# Check
$ node --test challenges/lab-21-2-ship-and-expose/test.mjs
context guard: ok (kind-kc-c21)
✔ no file under kapra/ holds a Secret (2.731917ms)
✔ every manifest under kapra/ sets metadata.namespace: kapra (5.358088ms)
✔ the files describe the Service postgres: ClusterIP, port 5432 to postgres (2.990731ms)
✔ the files describe daftar-api: 3 replicas, DB_URL without a password, DB_PASSWORD from kapra-db, a ClusterIP Service on 80 (3.311751ms)
✔ the files describe daftar-web: 2 replicas, API_URL by Service name, the only LoadBalancer (4.314976ms)
✔ live: the context guard passes and start.mjs has run (50.641716ms)
✔ live: postgres, daftar-api and daftar-web run 1, 3 and 2 Pods (190.419875ms)
✔ live: each EndpointSlice lists its Pods on the right port (199.920421ms)
✔ live: DB_URL names postgres and holds no password; DB_PASSWORD comes from kapra-db (121.855512ms)
✔ live: API_URL is http://daftar-api, and only daftar-web is a LoadBalancer (126.558273ms)
✔ live: kubectl diff -f kapra/ prints nothing (601.000034ms)
✔ live: GET /items on the api answers 200 (174.175085ms)
✔ live: the page answers 200 through the door (119.831366ms)
✔ live: every check passed, facts written (1.896575ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1715.645645

$ node challenges/lab-21-2-ship-and-expose/run.mjs
context guard: ok (kind-kc-c21)
GET /items through service/daftar-api: 200
GET / through the door (address http://172.18.0.3:80): 200, x-web-version 1.0.0
daftar-api ready endpoints: 3 on port 8080
kubectl diff -f kapra/: nothing
facts written: node toolkit/facts.js l21.2

$ node toolkit/facts.js l21.2
l21.2.api_endpoints_count = 3
l21.2.diff_clean          = true
l21.2.items_status_code   = 200
l21.2.minutes             = 1
l21.2.passed              = true
l21.2.started_at          = "2026-12-14T12:05:26.639Z"
l21.2.web_status_code     = 200

$ git add challenges/lab-21-2-ship-and-expose facts.json && git commit -m "Lab 21.2: ship and expose a three-service app"
[main 139f3d9] Lab 21.2: ship and expose a three-service app
 4 files changed, 17 insertions(+)
 rename challenges/lab-21-2-ship-and-expose/{reference => }/kapra/api.yaml (100%)
 rename challenges/lab-21-2-ship-and-expose/{reference => }/kapra/postgres-service.yaml (100%)
 rename challenges/lab-21-2-ship-and-expose/{reference => }/kapra/web.yaml (100%)
 create mode 100644 facts.json


==================================================================
Final test, then facts.json
==================================================================

$ node --test challenges/lab-21-2-ship-and-expose/test.mjs
context guard: ok (kind-kc-c21)
✔ no file under kapra/ holds a Secret (1.821775ms)
✔ every manifest under kapra/ sets metadata.namespace: kapra (5.548181ms)
✔ the files describe the Service postgres: ClusterIP, port 5432 to postgres (2.919698ms)
✔ the files describe daftar-api: 3 replicas, DB_URL without a password, DB_PASSWORD from kapra-db, a ClusterIP Service on 80 (2.722249ms)
✔ the files describe daftar-web: 2 replicas, API_URL by Service name, the only LoadBalancer (4.056563ms)
✔ live: the context guard passes and start.mjs has run (53.766279ms)
✔ live: postgres, daftar-api and daftar-web run 1, 3 and 2 Pods (186.87668ms)
✔ live: each EndpointSlice lists its Pods on the right port (197.735867ms)
✔ live: DB_URL names postgres and holds no password; DB_PASSWORD comes from kapra-db (139.063039ms)
✔ live: API_URL is http://daftar-api, and only daftar-web is a LoadBalancer (126.758697ms)
✔ live: kubectl diff -f kapra/ prints nothing (614.79957ms)
✔ live: GET /items on the api answers 200 (126.709989ms)
✔ live: the page answers 200 through the door (112.352688ms)
✔ live: every check passed, facts written (1.711708ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1722.206921

$ cat facts.json
{
  "c0.p1.cgroup_version": 2,
  "c0.p1.disk_free_gb": 12.5,
  "c0.p1.docker_engine_version": "28.0.4",
  "c0.p1.docker_mem_total_mb": 7933,
  "c0.p1.failed_checks": 0,
  "c0.p1.kind_version": "v0.33.0",
  "c0.p1.kubectl_client_version": "v1.37.2",
  "c0.p1.node_major": 24,
  "l21.2.api_endpoints_count": 3,
  "l21.2.diff_clean": true,
  "l21.2.items_status_code": 200,
  "l21.2.minutes": 1,
  "l21.2.passed": true,
  "l21.2.started_at": "2026-12-14T12:05:26.639Z",
  "l21.2.web_status_code": 200
}

$ cat challenges/lab-21-2-ship-and-expose/results.md
# Lab 21.2 results

Not recorded yet: no reference run has been made.

The first reference run on kind v0.33.0 records here, for each command of the README, the command, its output and a one-line note, in the shape the `replay` canvas uses, and replaces the sample output in chapter 21.2.


stopping cloud-provider-kind
$ node toolkit/cluster.mjs delete kc-c21
cluster.mjs: deleting kc-c21
cluster.mjs: done
$ docker ps --filter name=kindccm
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
cleanup done (script exit 0)
```
