# Lab 21.4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24, Docker Engine 28.0.4 and cloud-provider-kind v0.12.0. Run 49288356653 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core, job lab-21-4 (the first run, 49281909651, gave the same result before the diagnostic). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: the script read the evidence of each hop on the broken state with the README's commands, one change at a time: the door (`namespace: kapra` in `web-service.yaml`, apply, delete the stray Service in `default` by name and namespace), web to api (`API_URL=http://daftar-api` in `web.yaml`), the api selector (`version: "1.0.0"` taken out), api to database (`postgres.kapra-data` in `DB_URL`), then `evidence.md` (the reference file, whose commands the script ran). Probe Pods used `--rm -i` with stdin from /dev/null, because there is no terminal. One labelled diagnostic, a challenge bug (challenge-bugs-batch4.md, item 1): the test's own `nslookup postgres.kapra-data` in a busybox 1.37.0 Pod answers NXDOMAIN because busybox does not try the search domains for a name with a dot, so the correct fix fails 1 of 14 checks. The script changed `run.mjs` in its scratch copy to `nslookup postgres.kapra-data.svc.cluster.local` and ran the test again.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. The test and `run.mjs` look up `postgres.kapra-data.svc.cluster.local`, the full name, because busybox `nslookup` does not try the search domains for a name with a dot. The README, the lab spec and the chapter say the same. The scratch change that the run labelled Diagnostic is now the course file, so a correct fix passes 14 of 14 on the first run of the test.

Key numbers: on the starter the test passes 2 of 14 checks and fails 12. With the four fixes, the first run of the test passes **12 of 14** (the `nslookup` check and the summary check fail, for the reason above); with the diagnostic copy of `run.mjs`, **14 of 14 pass**. `daftar-web` lives in `kapra` and reaches 2 Pods, `daftar-api` reaches 2 Pods on port 8080, `postgres` in `kapra-data` has 1 ready address, `GET /items` answers **200**, the page answers **200** through the door (a 172.18.0.x address of cloud-provider-kind), `kubectl diff -f kapra/` prints nothing, and `evidence.md` has 4 of 4 entries with a kubectl command. The clock reads **1** minute (the files were laid by a script, so this is not a human time). Before the fixes the probes show the two faults a learner sees: `wget http://daftar-api:8080/` times out, `wget http://daftar-api/` is refused while the Service has no endpoints, and `nslookup postgres` from `kapra` answers NXDOMAIN for every search domain.

```text
Lab 21.4, reference run: tools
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
e5c72a6 base

$ nproc; free -m | head -n 2
2
               total        used        free      shared  buff/cache   available
Mem:            7932         851        5873          47        1517        7080


==================================================================
Start: the cluster, the images, the broken state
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

$ docker build -t daftar-api:1.1.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.6s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 13.63MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 26.21MB / 50.91MB 0.3s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 42.99MB / 50.91MB 0.4s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.5s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 2.0s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.5s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 1.0s done
#9 writing image sha256:e84618401b541299b8951f1d2c1c5974858b4c55cd9f6cdd518c559e879666d0 done
#9 naming to docker.io/library/daftar-api:1.1.0 done
#9 DONE 1.0s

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
#8 writing image sha256:22c08cde91c3c7ecfd3668ae70376e278faca49eca2844111d087710aac70fbe done
#8 naming to docker.io/library/daftar-web:1.0.0 done
#8 DONE 0.7s

$ kind load docker-image daftar-api:1.1.0 --name kc-c21
Image: "daftar-api:1.1.0" with ID "sha256:e84618401b541299b8951f1d2c1c5974858b4c55cd9f6cdd518c559e879666d0" not yet present on node "kc-c21-control-plane", loading...

$ kind load docker-image daftar-web:1.0.0 --name kc-c21
Image: "daftar-web:1.0.0" with ID "sha256:22c08cde91c3c7ecfd3668ae70376e278faca49eca2844111d087710aac70fbe" not yet present on node "kc-c21-control-plane", loading...

$ kubectl --context kind-kc-c21 label node kc-c21-control-plane node.kubernetes.io/exclude-from-external-load-balancers-
label "node.kubernetes.io/exclude-from-external-load-balancers" not found.
node/kc-c21-control-plane not labeled

$ node challenges/lab-21-4-services-cannot-connect/start.mjs
context guard: ok (kind-kc-c21)
started lab 21.4 at 2026-12-14T12:41:30.483Z
Secret kapra-db created in kapra and kapra-data by command (a made-up value)
applied kapra/ as the team left it
the shop is running, and the page does not load
next: start cloud-provider-kind in a second terminal, then collect evidence from the door inward

$ sudo cloud-provider-kind   (in the background, log kept)


==================================================================
The hunt
==================================================================

# The test fails on the starter
$ node --test challenges/lab-21-4-services-cannot-connect/test.mjs
context guard: ok (kind-kc-c21)
✖ the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run (20.960817ms)
✖ web to api in the files: API_URL leads to the Service daftar-api on the port it offers (3.931078ms)
✖ the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release (5.690752ms)
✖ api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it (5.860897ms)
✔ live: the context guard passes and start.mjs has run (115.833842ms)
✖ live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default (134.852104ms)
✖ live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged (115.182654ms)
✖ live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version (109.380332ms)
✖ live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready (140.329653ms)
✖ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (7480.37089ms)
✖ live: GET /items answers 200, and the page answers 200 through the door (20007.124953ms)
✖ evidence.md has the four hops, each with a kubectl command and a fix (1.089747ms)
✔ live: kubectl diff -f kapra/ prints nothing (793.804648ms)
✖ live: every check passed, facts written (2.871743ms)
ℹ tests 14
ℹ suites 0
ℹ pass 2
ℹ fail 12
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 29183.704989

✖ failing tests:

test at challenges/lab-21-4-services-cannot-connect/test.mjs:57:1
✖ the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run (20.960817ms)
  AssertionError [ERR_ASSERTION]: web-service.yaml: Service daftar-web has no namespace in the file, so it lands wherever the command points, away from the web Pods in kapra (kubectl get services -A)
  + actual - expected

  + undefined
  - 'kapra'

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:63:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'kapra',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:67:1
✖ web to api in the files: API_URL leads to the Service daftar-api on the port it offers (3.931078ms)
  AssertionError [ERR_ASSERTION]: daftar-web in web.yaml: API_URL is "http://daftar-api:8080"; the page gets no answer there (compare it with the PORT(S) of kubectl get service daftar-api -n kapra)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:70:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'http://daftar-api:8080',
    expected: /^http:\/\/daftar-api(\.kapra(\.svc(\.cluster\.local)?)?)?(:80)?\/?$/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:74:1
✖ the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release (5.690752ms)
  AssertionError [ERR_ASSERTION]: Service daftar-api in api.yaml: it selects {"app":"daftar-api","version":"1.0.0"}, and the api Pods carry {"app":"daftar-api","version":"1.1.0"}, so its EndpointSlice stays empty (kubectl get pods -n kapra --show-labels)

  '1.1.0' !== '1.0.0'

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:84:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '1.1.0',
    expected: '1.0.0',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:91:1
✖ api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it (5.860897ms)
  AssertionError [ERR_ASSERTION]: daftar-api in api.yaml: DB_URL is "postgres://kapra@postgres:5432/kapra"; from kapra its host finds no database (nslookup from a Pod in kapra, and kubectl get services -A)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:94:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'postgres://kapra@postgres:5432/kapra',
    expected: /^postgres:\/\/kapra@postgres\.kapra-data(\.svc(\.cluster\.local)?)?:5432\/kapra$/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:117:1
✖ live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default (134.852104ms)
  AssertionError [ERR_ASSERTION]: daftar-web in kapra does not exist; look for it with kubectl get services -A
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:120:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: null,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:131:1
✖ live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged (115.182654ms)
  AssertionError [ERR_ASSERTION]: daftar-web calls "http://daftar-api:8080" in the cluster, and every page says the api did not answer (kubectl set env deployment/daftar-web -n kapra --list)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:136:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'http://daftar-api:8080',
    expected: /^http:\/\/daftar-api(\.kapra(\.svc(\.cluster\.local)?)?)?(:80)?\/?$/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:144:1
✖ live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version (109.380332ms)
  AssertionError [ERR_ASSERTION]: the EndpointSlice of daftar-api lists 0 api Pods, expected 2; a request to http://daftar-api/ reaches no Pod (kubectl get endpointslices -n kapra)

  0 !== 2

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:148:10)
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

test at challenges/lab-21-4-services-cannot-connect/test.mjs:157:1
✖ live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready (140.329653ms)
  AssertionError [ERR_ASSERTION]: daftar-api uses DB_URL "postgres://kapra@postgres:5432/kapra" in the cluster, and GET /items cannot reach the database from kapra
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:161:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'postgres://kapra@postgres:5432/kapra',
    expected: /^postgres:\/\/kapra@postgres\.kapra-data(\.svc(\.cluster\.local)?)?:5432\/kapra$/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:168:1
✖ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (7480.37089ms)
  AssertionError [ERR_ASSERTION]: a busybox Pod in kapra got no answer from http://daftar-api/:
  wget=failed
  Server:		10.96.0.10
  Address:	10.96.0.10:53

  ** server can't find postgres.kapra-data: NXDOMAIN

  ** server can't find postgres.kapra-data: NXDOMAIN

  nslookup_exit=1
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:173:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:179:1
✖ live: GET /items answers 200, and the page answers 200 through the door (20007.124953ms)
  Error: kubectl port-forward service/daftar-api gave no local port within 20 s
      at Timeout._onTimeout (file:///home/runner/work/_temp/ref/toolkit/kube.js:295:14)
      at listOnTimeout (node:internal/timers:685:17)
      at process.processTimers (node:internal/timers:618:7)

test at challenges/lab-21-4-services-cannot-connect/test.mjs:194:1
✖ evidence.md has the four hops, each with a kubectl command and a fix (1.089747ms)
  AssertionError [ERR_ASSERTION]: evidence.md, door: the Evidence line names no kubectl command; write the command whose output showed the cause
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:200:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '',
    expected: /\bkubectl\b/,
    operator: 'match',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:213:1
✖ live: every check passed, facts written (2.871743ms)
  AssertionError [ERR_ASSERTION]: fix the failed checks above first; no facts written (failed: file-door, file-web, file-selector, file-db, door, web, selector, db, inside, traffic, evidence)
  + actual - expected

  + [
  +   'file-door',
  +   'file-web',
  +   'file-selector',
  +   'file-db',
  +   'door',
  +   'web',
  +   'selector',
  +   'db',
  +   'inside',
  +   'traffic',
  +   'evidence'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:216:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [
      'file-door',     'file-web',
      'file-selector', 'file-db',
      'door',          'web',
      'selector',      'db',
      'inside',        'traffic',
      'evidence'
    ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Where do the Pods run, where do the Services live?
$ kubectl get pods -A -l 'app in (daftar-web,daftar-api,postgres)'
NAMESPACE    NAME                          READY   STATUS    RESTARTS   AGE
kapra-data   postgres-78b8fdfd4f-7znxj     1/1     Running   0          40s
kapra        daftar-api-766c7b5fd7-bc2zj   1/1     Running   0          40s
kapra        daftar-api-766c7b5fd7-p9547   1/1     Running   0          40s
kapra        daftar-web-57858647fb-7k4mp   1/1     Running   0          40s
kapra        daftar-web-57858647fb-bsw4x   1/1     Running   0          40s

$ kubectl get services -A
NAMESPACE     NAME         TYPE           CLUSTER-IP     EXTERNAL-IP   PORT(S)                  AGE
default       daftar-web   LoadBalancer   10.96.13.28    172.18.0.3    80:30551/TCP             39s
default       kubernetes   ClusterIP      10.96.0.1      <none>        443/TCP                  83s
kapra-data    postgres     ClusterIP      10.96.39.35    <none>        5432/TCP                 40s
kapra         daftar-api   ClusterIP      10.96.31.183   <none>        80/TCP                   40s
kube-system   kube-dns     ClusterIP      10.96.0.10     <none>        53/UDP,53/TCP,9153/TCP   82s

$ kubectl get endpointslices -n kapra
NAME               ADDRESSTYPE   PORTS     ENDPOINTS   AGE
daftar-api-bq4zt   IPv4          <unset>   <unset>     40s

$ kubectl get pods -n kapra --show-labels
NAME                          READY   STATUS    RESTARTS   AGE   LABELS
daftar-api-766c7b5fd7-bc2zj   1/1     Running   0          40s   app=daftar-api,pod-template-hash=766c7b5fd7,version=1.1.0
daftar-api-766c7b5fd7-p9547   1/1     Running   0          40s   app=daftar-api,pod-template-hash=766c7b5fd7,version=1.1.0
daftar-web-57858647fb-7k4mp   1/1     Running   0          40s   app=daftar-web,pod-template-hash=57858647fb
daftar-web-57858647fb-bsw4x   1/1     Running   0          40s   app=daftar-web,pod-template-hash=57858647fb

$ kubectl --context kind-kc-c21 set env deployment/daftar-web -n kapra --list
# Deployment daftar-web, container daftar-web
API_URL=http://daftar-api:8080

# Hop 1, the door: daftar-web is in default and reaches no Pod. Fix: namespace kapra in web-service.yaml, delete the copy in default.
$ git diff -- challenges/lab-21-4-services-cannot-connect/kapra/web-service.yaml
diff --git a/challenges/lab-21-4-services-cannot-connect/kapra/web-service.yaml b/challenges/lab-21-4-services-cannot-connect/kapra/web-service.yaml
index 752f4de..89b45b9 100644
--- a/challenges/lab-21-4-services-cannot-connect/kapra/web-service.yaml
+++ b/challenges/lab-21-4-services-cannot-connect/kapra/web-service.yaml
@@ -3,6 +3,7 @@ apiVersion: v1
 kind: Service
 metadata:
   name: daftar-web
+  namespace: kapra
 spec:
   type: LoadBalancer
   selector:

$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-4-services-cannot-connect/kapra/
deployment.apps/daftar-api unchanged
service/daftar-api unchanged
namespace/kapra unchanged
limitrange/kc-defaults unchanged
namespace/kapra-data unchanged
limitrange/kc-defaults unchanged
deployment.apps/postgres unchanged
service/postgres unchanged
service/daftar-web created
deployment.apps/daftar-web unchanged

$ kubectl --context kind-kc-c21 delete service daftar-web -n default
service "daftar-web" deleted from default namespace

$ kubectl get services -A | grep daftar-web
kapra         daftar-web   LoadBalancer   10.96.220.250   172.18.0.4    80:31841/TCP             1s

$ kubectl get endpointslices -n kapra
NAME               ADDRESSTYPE   PORTS     ENDPOINTS               AGE
daftar-api-bq4zt   IPv4          <unset>   <unset>                 42s
daftar-web-jv9zb   IPv4          8080      10.244.0.7,10.244.0.9   1s

# Hop 2, web to api: the web page calls port 8080, the Service offers 80
$ kubectl --context kind-kc-c21 run probe-a -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- wget -q -O - -T 3 http://daftar-api:8080/ < /dev/null
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
wget: download timed out
pod "probe-a" deleted from kapra namespace
pod kapra/probe-a terminated (Error)
(exit 1)

$ kubectl --context kind-kc-c21 run probe-b -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- wget -q -O - -T 3 http://daftar-api/ < /dev/null
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
wget: can't connect to remote host (10.96.31.183): Connection refused
pod "probe-b" deleted from kapra namespace
pod kapra/probe-b terminated (Error)
(exit 1)

$ git diff -- challenges/lab-21-4-services-cannot-connect/kapra/web.yaml
diff --git a/challenges/lab-21-4-services-cannot-connect/kapra/web.yaml b/challenges/lab-21-4-services-cannot-connect/kapra/web.yaml
index fc40bb2..cf447f3 100644
--- a/challenges/lab-21-4-services-cannot-connect/kapra/web.yaml
+++ b/challenges/lab-21-4-services-cannot-connect/kapra/web.yaml
@@ -23,4 +23,4 @@ spec:
               containerPort: 8080
           env:
             - name: API_URL
-              value: http://daftar-api:8080
+              value: http://daftar-api

$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-4-services-cannot-connect/kapra/
deployment.apps/daftar-api unchanged
service/daftar-api unchanged
namespace/kapra unchanged
limitrange/kc-defaults unchanged
namespace/kapra-data unchanged
limitrange/kc-defaults unchanged
deployment.apps/postgres unchanged
service/postgres unchanged
service/daftar-web unchanged
deployment.apps/daftar-web configured

$ kubectl rollout status deployment/daftar-web -n kapra --timeout=180s
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-web" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-web" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-web" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-web" successfully rolled out

# Hop 3, the api selector: it asks for a version label, so the Service reaches no Pod
$ kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS     ENDPOINTS   AGE
daftar-api-bq4zt   IPv4          <unset>   <unset>     53s

$ kubectl get service daftar-api -n kapra -o jsonpath='{.spec.selector}{"\n"}'
{"app":"daftar-api","version":"1.0.0"}

# The selector of daftar-api also asks for version 1.0.0, and the Pods carry 1.1.0: take the version out of the selector
$ sed -i '/^    version: "1.0.0"$/d' challenges/lab-21-4-services-cannot-connect/kapra/api.yaml

$ git diff -- challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
diff --git a/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml b/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
index 7bec559..d84d87e 100644
--- a/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
+++ b/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
@@ -39,7 +39,6 @@ metadata:
 spec:
   selector:
     app: daftar-api
-    version: "1.0.0"
   ports:
     - port: 80
       targetPort: http

$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-4-services-cannot-connect/kapra/
deployment.apps/daftar-api unchanged
service/daftar-api configured
namespace/kapra unchanged
limitrange/kc-defaults unchanged
namespace/kapra-data unchanged
limitrange/kc-defaults unchanged
deployment.apps/postgres unchanged
service/postgres unchanged
service/daftar-web unchanged
deployment.apps/daftar-web unchanged

$ kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS               AGE
daftar-api-bq4zt   IPv4          8080    10.244.0.6,10.244.0.8   54s

$ kubectl --context kind-kc-c21 run probe-c -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- wget -q -O - -T 3 http://daftar-api/ < /dev/null
{"app":"daftar-api","version":"1.0.0","hostname":"daftar-api-766c7b5fd7-p9547","requests":1}
All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/probe-c, falling back to streaming logs: unable to upgrade connection: container probe-c not found in pod probe-c_kapra
{"app":"daftar-api","version":"1.0.0","hostname":"daftar-api-766c7b5fd7-p9547","requests":1}
pod "probe-c" deleted from kapra namespace

# Hop 4, api to database: the short name postgres is looked up in kapra, the Service is in kapra-data
$ kubectl get services -A | grep postgres
kapra-data    postgres     ClusterIP      10.96.39.35     <none>        5432/TCP                 57s

$ kubectl --context kind-kc-c21 run probe-d -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- nslookup postgres < /dev/null
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.kapra.svc.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.kapra.svc.cluster.local: NXDOMAIN

** server can't find postgres.jes55jykdhaenadivdr5v5tmaf.ex.internal.cloudapp.net: NXDOMAIN

** server can't find postgres.jes55jykdhaenadivdr5v5tmaf.ex.internal.cloudapp.net: NXDOMAIN

All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
pod "probe-d" deleted from kapra namespace
pod kapra/probe-d terminated (Error)
(exit 1)

$ kubectl --context kind-kc-c21 run probe-e -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- nslookup postgres.kapra-data < /dev/null
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.kapra-data: NXDOMAIN

** server can't find postgres.kapra-data: NXDOMAIN

All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/probe-e, falling back to streaming logs: Internal error occurred: Internal error occurred: error attaching to container: failed to load task: no running task found: not found
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.kapra-data: NXDOMAIN

** server can't find postgres.kapra-data: NXDOMAIN

pod "probe-e" deleted from kapra namespace
pod kapra/probe-e terminated (Error)
(exit 1)

$ sed -i 's#@postgres:5432#@postgres.kapra-data:5432#' challenges/lab-21-4-services-cannot-connect/kapra/api.yaml

$ git diff -- challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
diff --git a/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml b/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
index 7bec559..b134f3d 100644
--- a/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
+++ b/challenges/lab-21-4-services-cannot-connect/kapra/api.yaml
@@ -24,7 +24,7 @@ spec:
               containerPort: 8080
           env:
             - name: DB_URL
-              value: postgres://kapra@postgres:5432/kapra
+              value: postgres://kapra@postgres.kapra-data:5432/kapra
             - name: DB_PASSWORD
               valueFrom:
                 secretKeyRef:
@@ -39,7 +39,6 @@ metadata:
 spec:
   selector:
     app: daftar-api
-    version: "1.0.0"
   ports:
     - port: 80
       targetPort: http

$ kubectl --context kind-kc-c21 apply -f challenges/lab-21-4-services-cannot-connect/kapra/
deployment.apps/daftar-api configured
service/daftar-api unchanged
namespace/kapra unchanged
limitrange/kc-defaults unchanged
namespace/kapra-data unchanged
limitrange/kc-defaults unchanged
deployment.apps/postgres unchanged
service/postgres unchanged
service/daftar-web unchanged
deployment.apps/daftar-web unchanged

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ diff -r challenges/lab-21-4-services-cannot-connect/kapra challenges/lab-21-4-services-cannot-connect/reference/kapra | grep -v 'Only in'
(exit 1)

$ kubectl get pods -n kapra
NAME                          READY   STATUS        RESTARTS   AGE
daftar-api-765ccb44dc-k4jzw   1/1     Running       0          1s
daftar-api-765ccb44dc-t2d2c   1/1     Running       0          2s
daftar-api-766c7b5fd7-p9547   1/1     Terminating   0          63s
daftar-web-585575bf8-7vlq4    1/1     Running       0          11s
daftar-web-585575bf8-9wfjz    1/1     Running       0          11s

# evidence.md: one entry per hop, each with the kubectl command that showed the cause (the reference file)
$ cat challenges/lab-21-4-services-cannot-connect/evidence.md
# Evidence: services that cannot find each other

One entry per hop on the path of a request. Fill in each line before you change anything at that hop: what you saw, the kubectl command whose output showed the cause, and what you changed.

## door
Symptom: the page has no answer; daftar-web reaches no Pod.
Evidence: kubectl get services -A shows daftar-web in default, and the web Pods run in kapra.
Fix: namespace kapra in web-service.yaml, applied; the copy in default deleted.

## web-to-api
Symptom: every page says the api did not answer.
Evidence: kubectl set env deployment/daftar-web -n kapra --list shows port 8080; kubectl get service daftar-api -n kapra shows 80/TCP.
Fix: API_URL=http://daftar-api in web.yaml.

## api-selector
Symptom: a request to http://daftar-api/ from a Pod in kapra times out or is refused.
Evidence: kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api is empty; the selector asks for version 1.0.0 and the Pods carry 1.1.0.
Fix: the selector is app: daftar-api only.

## api-to-db
Symptom: GET /items answers 503.
Evidence: kubectl get services -A shows postgres in kapra-data; nslookup postgres from kapra finds nothing.
Fix: DB_URL host postgres.kapra-data in api.yaml.

# The door, then check
$ kubectl diff -f challenges/lab-21-4-services-cannot-connect/kapra/

$ kubectl get service daftar-web -n kapra
NAME         TYPE           CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
daftar-web   LoadBalancer   10.96.220.250   172.18.0.4    80:31841/TCP   23s

$ node --test challenges/lab-21-4-services-cannot-connect/test.mjs
context guard: ok (kind-kc-c21)
✔ the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run (10.76655ms)
✔ web to api in the files: API_URL leads to the Service daftar-api on the port it offers (2.322019ms)
✔ the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release (5.231821ms)
✔ api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it (5.883374ms)
✔ live: the context guard passes and start.mjs has run (57.274153ms)
✔ live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default (209.670769ms)
✔ live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged (134.106993ms)
✔ live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version (203.531435ms)
✔ live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready (222.070615ms)
✖ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (4545.640749ms)
✔ live: GET /items answers 200, and the page answers 200 through the door (256.38439ms)
✔ evidence.md has the four hops, each with a kubectl command and a fix (1.671965ms)
✔ live: kubectl diff -f kapra/ prints nothing (882.957846ms)
✖ live: every check passed, facts written (1.134017ms)
ℹ tests 14
ℹ suites 0
ℹ pass 12
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6668.820863

✖ failing tests:

test at challenges/lab-21-4-services-cannot-connect/test.mjs:168:1
✖ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (4545.640749ms)
  AssertionError [ERR_ASSERTION]: nslookup postgres.kapra-data from a Pod in kapra exited 1:
  wget=ok
  Server:		10.96.0.10
  Address:	10.96.0.10:53

  ** server can't find postgres.kapra-data: NXDOMAIN

  ** server can't find postgres.kapra-data: NXDOMAIN

  nslookup_exit=1

  1 !== 0

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:174:10)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-4-services-cannot-connect/test.mjs:213:1
✖ live: every check passed, facts written (1.134017ms)
  AssertionError [ERR_ASSERTION]: fix the failed checks above first; no facts written (failed: inside)
  + actual - expected

  + [
  +   'inside'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-4-services-cannot-connect/test.mjs:216:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'inside' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

--- diagnostics for namespace kapra
NAME                   STATUS   ROLES           AGE    VERSION   INTERNAL-IP   EXTERNAL-IP   OS-IMAGE                       KERNEL-VERSION             CONTAINER-RUNTIME
kc-c21-control-plane   Ready    control-plane   115s   v1.37.0   172.18.0.2    <none>        Debian GNU/Linux 13 (trixie)   7.0.0-1020-azure (amd64)   containerd://2.3.4
NAMESPACE            NAME                                           READY   STATUS    RESTARTS   AGE    IP            NODE                   NOMINATED NODE   READINESS GATES
kapra-data           postgres-78b8fdfd4f-7znxj                      1/1     Running   0          71s    10.244.0.5    kc-c21-control-plane   <none>           <none>
kapra                daftar-api-765ccb44dc-k4jzw                    1/1     Running   0          9s     10.244.0.19   kc-c21-control-plane   <none>           <none>
kapra                daftar-api-765ccb44dc-t2d2c                    1/1     Running   0          10s    10.244.0.18   kc-c21-control-plane   <none>           <none>
kapra                daftar-web-585575bf8-7vlq4                     1/1     Running   0          19s    10.244.0.14   kc-c21-control-plane   <none>           <none>
kapra                daftar-web-585575bf8-9wfjz                     1/1     Running   0          19s    10.244.0.13   kc-c21-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-kvsq2                       1/1     Running   0          105s   10.244.0.3    kc-c21-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-ppxkq                       1/1     Running   0          105s   10.244.0.2    kc-c21-control-plane   <none>           <none>
kube-system          etcd-kc-c21-control-plane                      1/1     Running   0          113s   172.18.0.2    kc-c21-control-plane   <none>           <none>
kube-system          kindnet-nbpq2                                  1/1     Running   0          105s   172.18.0.2    kc-c21-control-plane   <none>           <none>
kube-system          kube-apiserver-kc-c21-control-plane            1/1     Running   0          113s   172.18.0.2    kc-c21-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c21-control-plane   1/1     Running   0          115s   172.18.0.2    kc-c21-control-plane   <none>           <none>
kube-system          kube-proxy-kp7dr                               1/1     Running   0          105s   172.18.0.2    kc-c21-control-plane   <none>           <none>
kube-system          kube-scheduler-kc-c21-control-plane            1/1     Running   0          113s   172.18.0.2    kc-c21-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-27f5r        1/1     Running   0          105s   10.244.0.4    kc-c21-control-plane   <none>           <none>
18s         Normal   Killing                pod/daftar-web-57858647fb-bsw4x    Stopping container daftar-web
18s         Normal   Started                pod/daftar-web-585575bf8-7vlq4     Container started
18s         Normal   Created                pod/daftar-web-585575bf8-7vlq4     Container created
18s         Normal   Pulled                 pod/daftar-web-585575bf8-7vlq4     Container image "daftar-web:1.0.0" already present on machine and can be accessed by the pod
18s         Normal   ScalingReplicaSet      deployment/daftar-web              Scaled down replica set daftar-web-57858647fb from 1 to 0
18s         Normal   SuccessfulDelete       replicaset/daftar-web-57858647fb   Deleted pod: daftar-web-57858647fb-bsw4x
16s         Normal   Started                pod/probe-c                        Container started
16s         Normal   Scheduled              pod/probe-c                        Successfully assigned kapra/probe-c to kc-c21-control-plane
16s         Normal   Created                pod/probe-c                        Container created
16s         Normal   Pulled                 pod/probe-c                        Container image "busybox:1.37.0" already present on machine and can be accessed by the pod
14s         Normal   Created                pod/probe-d                        Container created
14s         Normal   Started                pod/probe-d                        Container started
14s         Normal   Scheduled              pod/probe-d                        Successfully assigned kapra/probe-d to kc-c21-control-plane
14s         Normal   Pulled                 pod/probe-d                        Container image "busybox:1.37.0" already present on machine and can be accessed by the pod
12s         Normal   Pulled                 pod/probe-e                        Container image "busybox:1.37.0" already present on machine and can be accessed by the pod
12s         Normal   Started                pod/probe-e                        Container started
12s         Normal   Created                pod/probe-e                        Container created
12s         Normal   Scheduled              pod/probe-e                        Successfully assigned kapra/probe-e to kc-c21-control-plane
10s         Normal   Scheduled              pod/daftar-api-765ccb44dc-t2d2c    Successfully assigned kapra/daftar-api-765ccb44dc-t2d2c to kc-c21-control-plane
10s         Normal   ScalingReplicaSet      deployment/daftar-api              Scaled up replica set daftar-api-765ccb44dc from 0 to 1
10s         Normal   Pulled                 pod/daftar-api-765ccb44dc-t2d2c    Container image "daftar-api:1.1.0" already present on machine and can be accessed by the pod
10s         Normal   SuccessfulCreate       replicaset/daftar-api-765ccb44dc   Created pod: daftar-api-765ccb44dc-t2d2c
9s          Normal   SuccessfulDelete       replicaset/daftar-api-766c7b5fd7   Deleted pod: daftar-api-766c7b5fd7-bc2zj
9s          Normal   Started                pod/daftar-api-765ccb44dc-t2d2c    Container started
9s          Normal   Created                pod/daftar-api-765ccb44dc-t2d2c    Container created
9s          Normal   SuccessfulCreate       replicaset/daftar-api-765ccb44dc   Created pod: daftar-api-765ccb44dc-k4jzw
9s          Normal   Killing                pod/daftar-api-766c7b5fd7-bc2zj    Stopping container daftar-api
9s          Normal   Scheduled              pod/daftar-api-765ccb44dc-k4jzw    Successfully assigned kapra/daftar-api-765ccb44dc-k4jzw to kc-c21-control-plane
9s          Normal   ScalingReplicaSet      deployment/daftar-api              Scaled up replica set daftar-api-765ccb44dc from 1 to 2
9s          Normal   ScalingReplicaSet      deployment/daftar-api              Scaled down replica set daftar-api-766c7b5fd7 from 2 to 1
8s          Normal   SuccessfulDelete       replicaset/daftar-api-766c7b5fd7   Deleted pod: daftar-api-766c7b5fd7-p9547
8s          Normal   ScalingReplicaSet      deployment/daftar-api              Scaled down replica set daftar-api-766c7b5fd7 from 1 to 0
8s          Normal   Killing                pod/daftar-api-766c7b5fd7-p9547    Stopping container daftar-api
8s          Normal   Started                pod/daftar-api-765ccb44dc-k4jzw    Container started
8s          Normal   Created                pod/daftar-api-765ccb44dc-k4jzw    Container created
8s          Normal   Pulled                 pod/daftar-api-765ccb44dc-k4jzw    Container image "daftar-api:1.1.0" already present on machine and can be accessed by the pod
6s          Normal   Scheduled              pod/l21-4-probe-mxn9j3ds           Successfully assigned kapra/l21-4-probe-mxn9j3ds to kc-c21-control-plane
5s          Normal   Pulled                 pod/l21-4-probe-mxn9j3ds           Container image "busybox:1.37.0" already present on machine and can be accessed by the pod
5s          Normal   Started                pod/l21-4-probe-mxn9j3ds           Container started
5s          Normal   Created                pod/l21-4-probe-mxn9j3ds           Container created
  Ready                       True
  ContainersReady             True
  PodScheduled                True
Volumes:
  kube-api-access-l7kpc:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s


Name:             daftar-web-585575bf8-7vlq4
Namespace:        kapra
Priority:         0
Service Account:  default
Node:             kc-c21-control-plane/172.18.0.2
Start Time:       Mon, 14 Dec 2026 12:42:23 +0000
Labels:           app=daftar-web
                  pod-template-hash=585575bf8
Annotations:      kubernetes.io/limit-ranger: LimitRanger plugin set: memory request for container daftar-web; memory limit for container daftar-web
Status:           Running
IP:               10.244.0.14
IPs:
  IP:           10.244.0.14
Controlled By:  ReplicaSet/daftar-web-585575bf8
Containers:
  daftar-web:
    Container ID:   containerd://cd71bf71043ff0714ed61f123230da458786e5260c2262f54b1621430223ec5f
    Image:          daftar-web:1.0.0
    Image ID:       docker.io/library/import-2026-12-14@sha256:a79ed22d1526de4ea75f9b3bfca08ddd59458cc889bf56a3955bfcac4ddca54f
    Port:           8080/TCP (http)
    Host Port:      0/TCP (http)
    State:          Running
      Started:      Mon, 14 Dec 2026 12:42:24 +0000
    Ready:          True
    Restart Count:  0
    Limits:
      memory:  256Mi
    Requests:
      memory:  64Mi
    Environment:
      API_URL:  http://daftar-api
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-hkpm8 (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True
  Initialized                 True
  Ready                       True
  ContainersReady             True
  PodScheduled                True
Volumes:
  kube-api-access-hkpm8:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s


Name:             daftar-web-585575bf8-9wfjz
Namespace:        kapra
Priority:         0
Service Account:  default
Node:             kc-c21-control-plane/172.18.0.2
Start Time:       Mon, 14 Dec 2026 12:42:23 +0000
Labels:           app=daftar-web
                  pod-template-hash=585575bf8
Annotations:      kubernetes.io/limit-ranger: LimitRanger plugin set: memory request for container daftar-web; memory limit for container daftar-web
Status:           Running
IP:               10.244.0.13
IPs:
  IP:           10.244.0.13
Controlled By:  ReplicaSet/daftar-web-585575bf8
Containers:
  daftar-web:
    Container ID:   containerd://d5ad91e76115f729cbb2828e933d02c01f3ce8b8e8ccf8f67910a301904ce3e5
    Image:          daftar-web:1.0.0
    Image ID:       docker.io/library/import-2026-12-14@sha256:a79ed22d1526de4ea75f9b3bfca08ddd59458cc889bf56a3955bfcac4ddca54f
    Port:           8080/TCP (http)
    Host Port:      0/TCP (http)
    State:          Running
      Started:      Mon, 14 Dec 2026 12:42:23 +0000
    Ready:          True
    Restart Count:  0
    Limits:
      memory:  256Mi
    Requests:
      memory:  64Mi
    Environment:
      API_URL:  http://daftar-api
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-qdzk5 (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True
  Initialized                 True
  Ready                       True
  ContainersReady             True
  PodScheduled                True
Volumes:
  kube-api-access-qdzk5:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
facts.json:
{
  "c0.p1.cgroup_version": 2,
  "c0.p1.disk_free_gb": 12.5,
  "c0.p1.docker_engine_version": "28.0.4",
  "c0.p1.docker_mem_total_mb": 7933,
  "c0.p1.failed_checks": 0,
  "c0.p1.kind_version": "v0.33.0",
  "c0.p1.kubectl_client_version": "v1.37.2",
  "c0.p1.node_major": 24,
  "l21.4.started_at": "2026-12-14T12:41:30.483Z"
}
--- end of diagnostics

# Diagnostic: run.mjs asks nslookup for postgres.kapra-data.svc.cluster.local instead (scratch copy only)
$ sed -i 's/nslookup postgres.kapra-data"/nslookup postgres.kapra-data.svc.cluster.local"/' challenges/lab-21-4-services-cannot-connect/run.mjs

$ git diff -- challenges/lab-21-4-services-cannot-connect/run.mjs
diff --git a/challenges/lab-21-4-services-cannot-connect/run.mjs b/challenges/lab-21-4-services-cannot-connect/run.mjs
index aeb80e1..27d9e27 100644
--- a/challenges/lab-21-4-services-cannot-connect/run.mjs
+++ b/challenges/lab-21-4-services-cannot-connect/run.mjs
@@ -172,7 +172,7 @@ export async function probeInside() {
   const name = `l21-4-probe-${Date.now().toString(36)}`;
   const script = [
     "if wget -q -O - -T 3 http://daftar-api/ >/dev/null 2>&1; then echo wget=ok; else echo wget=failed; fi",
-    "nslookup postgres.kapra-data",
+    "nslookup postgres.kapra-data.svc.cluster.local",
     "echo nslookup_exit=$?",
   ].join("; ");
   kubectl(["run", name, "-n", NS, "--restart=Never", `--image=${PROBE_IMAGE}`, "--labels", PROBE_LABEL, "--command", "--", "sh", "-c", script]);

$ node --test challenges/lab-21-4-services-cannot-connect/test.mjs
context guard: ok (kind-kc-c21)
✔ the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run (10.808069ms)
✔ web to api in the files: API_URL leads to the Service daftar-api on the port it offers (1.987708ms)
✔ the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release (2.86832ms)
✔ api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it (4.669797ms)
✔ live: the context guard passes and start.mjs has run (63.615048ms)
✔ live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default (210.92599ms)
✔ live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged (134.561578ms)
✔ live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version (210.444815ms)
✔ live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready (208.968436ms)
✔ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (4539.429213ms)
✔ live: GET /items answers 200, and the page answers 200 through the door (229.106324ms)
✔ evidence.md has the four hops, each with a kubectl command and a fix (2.59023ms)
✔ live: kubectl diff -f kapra/ prints nothing (844.648115ms)
✔ live: every check passed, facts written (3.657683ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6588.960765

$ node challenges/lab-21-4-services-cannot-connect/run.mjs
context guard: ok (kind-kc-c21)
Service daftar-web lives in: kapra
daftar-web in kapra: 2 ready endpoints on port 8080
daftar-api in kapra: 2 ready endpoints on port 8080
postgres in kapra-data: 1 ready endpoints on port 5432
GET /items through service/daftar-api: 200
GET / through the door (address http://172.18.0.4:80): 200
evidence.md: 4 of 4 entries name a kubectl command
facts written: node toolkit/facts.js l21.4

$ node toolkit/facts.js l21.4
l21.4.evidence_entries  = 4
l21.4.items_status_code = 200
l21.4.minutes           = 1
l21.4.passed            = true
l21.4.started_at        = "2026-12-14T12:41:30.483Z"
l21.4.web_status_code   = 200

$ git add challenges/lab-21-4-services-cannot-connect facts.json && git commit -m "Lab 21.4: four connection faults, found from evidence"
[main f11b5aa] Lab 21.4: four connection faults, found from evidence
 10 files changed, 32 insertions(+), 122 deletions(-)
 delete mode 100644 challenges/lab-21-4-services-cannot-connect/reference/evidence.md
 delete mode 100644 challenges/lab-21-4-services-cannot-connect/reference/kapra/api.yaml
 delete mode 100644 challenges/lab-21-4-services-cannot-connect/reference/kapra/web-service.yaml
 delete mode 100644 challenges/lab-21-4-services-cannot-connect/reference/kapra/web.yaml
 create mode 100644 facts.json


==================================================================
Final test, then facts.json
==================================================================

$ node --test challenges/lab-21-4-services-cannot-connect/test.mjs
context guard: ok (kind-kc-c21)
✔ the door's file: Service daftar-web, a LoadBalancer on 80, lives where the web Pods run (10.415392ms)
✔ web to api in the files: API_URL leads to the Service daftar-api on the port it offers (2.027173ms)
✔ the api Service in the files: unchanged on 80 to http, and it selects the 1.1.0 Pods now and after the next release (2.916312ms)
✔ api to database in the files: DB_URL names Postgres by a name that works from kapra, and no Service fakes it (4.094089ms)
✔ live: the context guard passes and start.mjs has run (53.675156ms)
✔ live: door: daftar-web in kapra reaches 2 Pods, and no copy is left in default (206.696891ms)
✔ live: web to api: API_URL uses the Service port of daftar-api, and the Service is unchanged (128.962442ms)
✔ live: api selector: daftar-api reaches the 2 api Pods, and its selector holds no version (213.341162ms)
✔ live: api to database: DB_URL names postgres.kapra-data, no Service postgres in kapra, Postgres ready (208.035781ms)
✔ live: a Pod in kapra reaches http://daftar-api/ and resolves postgres.kapra-data (4556.594724ms)
✔ live: GET /items answers 200, and the page answers 200 through the door (230.742487ms)
✔ evidence.md has the four hops, each with a kubectl command and a fix (1.986523ms)
✔ live: kubectl diff -f kapra/ prints nothing (871.952719ms)
✔ live: every check passed, facts written (1.618486ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 6613.266822

$ docker ps --filter name=kindccm
CONTAINER ID   IMAGE                      COMMAND                  CREATED          STATUS          PORTS                                             NAMES
3e6c0ba07f81   envoyproxy/envoy:v1.33.2   "/docker-entrypoint.…"   45 seconds ago   Up 44 seconds   0.0.0.0:32769->10000/tcp, [::]:32769->10000/tcp   kindccm-ed72c392e91d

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
  "l21.4.evidence_entries": 4,
  "l21.4.items_status_code": 200,
  "l21.4.minutes": 1,
  "l21.4.passed": true,
  "l21.4.started_at": "2026-12-14T12:41:30.483Z",
  "l21.4.web_status_code": 200
}

$ cat challenges/lab-21-4-services-cannot-connect/results.md
# Lab 21.4 results

Not recorded yet: no reference run has been made.

The first reference run on kind v0.33.0 records here, for each command of the README, the command, its output and a one-line note, in the shape the `replay` canvas uses (the walk from the door inward, what the failed `wget` prints, the exact `nslookup` text of busybox 1.37.0 for a missing name, and the test), and replaces the sample output in chapter 21.4.


stopping cloud-provider-kind
$ node toolkit/cluster.mjs delete kc-c21
cluster.mjs: deleting kc-c21
cluster.mjs: done
$ docker ps --filter name=kindccm
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
cleanup done (script exit 0)
```
