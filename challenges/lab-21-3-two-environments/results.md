# Lab 21.3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 (Kustomize v5.8.1), Node.js 24 and Docker Engine 28.0.4. Run 49281909651 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core, job lab-21-3. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The lab has no steps for the files, so the script laid the lab's reference folder in place: the `.gitignore` first (as the README asks), then `base/` and `overlays/` with their two `db.env` files, with prod's `pageSize` at 50. After the overlays ran, it removed the copies with `git rm -r dev prod`, changed `pageSize` to 40 in the prod overlay, checked `kubectl diff -k`, applied it and watched the prod rollout, as the last rows of the README table say.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. No fix was proposed for this lab.

Key numbers: on the starter the test passes 1 of 16 checks (the guard) and fails 15. With the reference files, **16 of 16 pass**. Dev runs 1 Pod with `LOG_LEVEL` debug and `pageSize` 5, prod runs **3** ready Pods with `warn` and `pageSize` **40**, both read hashed `daftar-config` and `daftar-db` names (prod: `daftar-config-4b659t9k6h`, `daftar-db-6ttm2ff4f8`), `dbPasswordSet` is true in both, `kubectl diff -k` prints nothing for either overlay, the prod password is not the committed one, and the committed-secret hits are **0**. The change from 50 to 40 created a new ReplicaSet in prod, so the Pods rolled by themselves. `git status` lists no `db.env`. The `(exit 1)` lines are expected: the test on the starter, `kubectl diff -k` showing the 50 to 40 difference before the apply, and `grep db.env` finding nothing in the status.

```text
Lab 21.3, reference run: tools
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
Mem:            7932         862        5858          45        1520        7069


==================================================================
Start: the cluster, the images, the two copies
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
cluster.mjs: done in 44 s

$ kubectl config current-context
kind-kc-c21

$ docker build -t daftar-api:0.9.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 ...

#3 [auth] library/node:pull token for registry-1.docker.io
#3 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.9s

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
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 7.34MB / 50.91MB 0.2s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.3s
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.2s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 16.78MB / 50.91MB 0.3s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 35.65MB / 50.91MB 0.4s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 48.23MB / 50.91MB 0.5s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.6s done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.6s done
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
#9 exporting layers 0.3s done
#9 writing image sha256:919bf9f043683929a7281c64be0801e377480888d8cfd009ae2f12ef77439416 done
#9 naming to docker.io/library/daftar-api:0.9.0 done
#9 DONE 0.3s

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.1s

#3 [internal] load .dockerignore
#3 transferring context: 62B done
#3 DONE 0.0s

#4 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 58B done
#5 DONE 0.0s

#6 [2/3] WORKDIR /app
#6 CACHED

#7 [3/3] COPY server.mjs pg.mjs ./
#7 CACHED

#8 exporting to image
#8 exporting layers done
#8 writing image sha256:919bf9f043683929a7281c64be0801e377480888d8cfd009ae2f12ef77439416 done
#8 naming to docker.io/library/daftar-api:1.0.0 done
#8 DONE 0.0s

$ kind load docker-image daftar-api:0.9.0 --name kc-c21
Image: "daftar-api:0.9.0" with ID "sha256:919bf9f043683929a7281c64be0801e377480888d8cfd009ae2f12ef77439416" not yet present on node "kc-c21-control-plane", loading...

$ kind load docker-image daftar-api:1.0.0 --name kc-c21
Image with ID: sha256:919bf9f043683929a7281c64be0801e377480888d8cfd009ae2f12ef77439416 already present on the node kc-c21-control-plane but is missing the tag docker.io/library/daftar-api:1.0.0. re-tagging...

$ node challenges/lab-21-3-two-environments/start.mjs
context guard: ok (kind-kc-c21)
started lab 21.3 at 2026-12-14T12:05:19.846Z
Secret daftar-db created in daftar-dev by command (a made-up value)
applied dev/
applied prod/
deployment/daftar-api in daftar-dev rolled out
deployment/daftar-api in daftar-prod rolled out
both copies run as they are today: dev from dev/, prod from prod/
next: diff -r dev prod, then build one base and two overlays

$ kubectl get pods -A -l app=daftar-api
NAMESPACE     NAME                          READY   STATUS    RESTARTS   AGE
daftar-dev    daftar-api-d8765b469-jwsft    1/1     Running   0          2s
daftar-prod   daftar-api-7fc9fbc6bf-7rb2t   1/1     Running   0          1s
daftar-prod   daftar-api-7fc9fbc6bf-gjcft   1/1     Running   0          1s
daftar-prod   daftar-api-7fc9fbc6bf-gkbjr   1/1     Running   0          1s


==================================================================
The lab
==================================================================

# The test fails on the starter (no base, no overlays)
$ node --test challenges/lab-21-3-two-environments/test.mjs
context guard: ok (kind-kc-c21)
✖ overlays/dev and overlays/prod exist (2.095348ms)
✖ the base holds the Deployment and the Service once, with no namespace, and generates daftar-config (0.422608ms)
✖ no overlay holds a copy of the Deployment (0.285182ms)
✖ the dev overlay: daftar-dev, 1 replica, LOG_LEVEL debug, pageSize 5, image from the base (0.760158ms)
✖ the prod overlay: daftar-prod, 3 replicas, LOG_LEVEL warn, pageSize 40, image from the base (0.334494ms)
✖ .gitignore in the lab folder ignores db.env, and no Secret manifest sits in base/ or overlays/ (0.303366ms)
✖ each db.env holds DB_PASSWORD with 8 or more characters, and the prod value is new (0.295491ms)
✖ kubectl kustomize builds both overlays, with hashed daftar-config and daftar-db the Deployment refers to (53.604938ms)
✖ git ignores both db.env files, tracks none and no Secret, and dev/ and prod/ are gone (7.165939ms)
✖ 0 hits for your two new values, and their base64, in tracked files and in the whole history (3.452499ms)
✔ live: the context guard passes and start.mjs has run (48.898759ms)
✖ live: kubectl diff -k on each overlay prints nothing (49.405972ms)
✖ live: dev runs 1 Pod and prod 3, both rolled out, both reading hashed daftar-config and daftar-db (61.5773ms)
✖ live: GET /config says debug and 5 in dev, warn and 40 in prod, and dbPasswordSet true in both (236.211304ms)
✖ live: the change to pageSize 40 rolled the prod Pods (122.845459ms)
✖ live: every check passed, facts written (1.851814ms)
ℹ tests 16
ℹ suites 0
ℹ pass 1
ℹ fail 15
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 717.992425

✖ failing tests:

test at challenges/lab-21-3-two-environments/test.mjs:189:1
✖ overlays/dev and overlays/prod exist (2.095348ms)
  AssertionError [ERR_ASSERTION]: overlays/dev does not exist yet: build one base and two overlays
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:191:12)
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

test at challenges/lab-21-3-two-environments/test.mjs:197:1
✖ the base holds the Deployment and the Service once, with no namespace, and generates daftar-config (0.422608ms)
  AssertionError [ERR_ASSERTION]: base/ does not exist yet: build one base and two overlays
      at readBase (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:93:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:198:16)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-21-3-two-environments/test.mjs:216:1
✖ no overlay holds a copy of the Deployment (0.285182ms)
  AssertionError [ERR_ASSERTION]: overlays/ does not exist yet: build one base and two overlays
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:217:10)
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

test at challenges/lab-21-3-two-environments/test.mjs:224:1
✖ the dev overlay: daftar-dev, 1 replica, LOG_LEVEL debug, pageSize 5, image from the base (0.760158ms)
  AssertionError [ERR_ASSERTION]: overlays/dev does not exist yet: build one base and two overlays
      at readOverlay (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:136:10)
      at checkOverlay (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:175:13)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:225:3)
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

test at challenges/lab-21-3-two-environments/test.mjs:229:1
✖ the prod overlay: daftar-prod, 3 replicas, LOG_LEVEL warn, pageSize 40, image from the base (0.334494ms)
  AssertionError [ERR_ASSERTION]: overlays/prod does not exist yet: build one base and two overlays
      at readOverlay (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:136:10)
      at checkOverlay (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:175:13)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:230:3)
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

test at challenges/lab-21-3-two-environments/test.mjs:234:1
✖ .gitignore in the lab folder ignores db.env, and no Secret manifest sits in base/ or overlays/ (0.303366ms)
  AssertionError [ERR_ASSERTION]: .gitignore does not exist in the lab folder: write it before any db.env
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:236:10)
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

test at challenges/lab-21-3-two-environments/test.mjs:245:1
✖ each db.env holds DB_PASSWORD with 8 or more characters, and the prod value is new (0.295491ms)
  AssertionError [ERR_ASSERTION]: overlays/dev/db.env does not exist yet
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:249:12)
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

test at challenges/lab-21-3-two-environments/test.mjs:264:1
✖ kubectl kustomize builds both overlays, with hashed daftar-config and daftar-db the Deployment refers to (53.604938ms)
  AssertionError [ERR_ASSERTION]: kubectl kustomize overlays/dev failed: error: must build at directory: not a valid directory: evalsymlink failure on '/home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/overlays/dev' : lstat /home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/overlays: no such file or directory

  1 !== 0

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:267:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-3-two-environments/test.mjs:290:1
✖ git ignores both db.env files, tracks none and no Secret, and dev/ and prod/ are gone (7.165939ms)
  AssertionError [ERR_ASSERTION]: git does not ignore overlays/dev/db.env (git check-ignore -v overlays/dev/db.env)

  1 !== 0

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:294:12)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-3-two-environments/test.mjs:310:1
✖ 0 hits for your two new values, and their base64, in tracked files and in the whole history (3.452499ms)
  AssertionError [ERR_ASSERTION]: overlays/dev/db.env has no DB_PASSWORD value to scan for
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:317:12)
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

test at challenges/lab-21-3-two-environments/test.mjs:346:1
✖ live: kubectl diff -k on each overlay prints nothing (49.405972ms)
  Error: kubectl diff -k /home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/overlays/dev failed (exit 2): error: must build at directory: not a valid directory: evalsymlink failure on '/home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/overlays/dev' : lstat /home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/overlays: no such file or directory
      at diffClean (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/run.mjs:106:9)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:349:15)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7)

test at challenges/lab-21-3-two-environments/test.mjs:354:1
✖ live: dev runs 1 Pod and prod 3, both rolled out, both reading hashed daftar-config and daftar-db (61.5773ms)
  AssertionError [ERR_ASSERTION]: daftar-dev: the Pod template names ConfigMap daftar-config; expected daftar-config- plus a hash
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:363:12)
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

test at challenges/lab-21-3-two-environments/test.mjs:370:1
✖ live: GET /config says debug and 5 in dev, warn and 40 in prod, and dbPasswordSet true in both (236.211304ms)
  AssertionError [ERR_ASSERTION]: daftar-prod: GET /config says pageSize 50, expected 40

  50 !== 40

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:375:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.run (node:internal/test_runner/test:1409:7)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 50,
    expected: 40,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-21-3-two-environments/test.mjs:383:1
✖ live: the change to pageSize 40 rolled the prod Pods (122.845459ms)
  AssertionError [ERR_ASSERTION]: daftar-prod: the Deployment owns 1 ReplicaSet; a change that rolls the Pods makes a new one
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:386:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-21-3-two-environments/test.mjs:397:1
✖ live: every check passed, facts written (1.851814ms)
  AssertionError [ERR_ASSERTION]: fix the failed checks above first; no facts written (failed: overlays, base, no-copy, dev-files, prod-files, ignore-file, db-env, build, git, scan, diff, deployments, config, rollout)
  + actual - expected

  + [
  +   'overlays',
  +   'base',
  +   'no-copy',
  +   'dev-files',
  +   'prod-files',
  +   'ignore-file',
  +   'db-env',
  +   'build',
  +   'git',
  +   'scan',
  +   'diff',
  +   'deployments',
  +   'config',
  +   'rollout'
  + ]
  - []

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-21-3-two-environments/test.mjs:400:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [
      'overlays',   'base',
      'no-copy',    'dev-files',
      'prod-files', 'ignore-file',
      'db-env',     'build',
      'git',        'scan',
      'diff',       'deployments',
      'config',     'rollout'
    ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Compare the copies (hint 1)
$ (cd challenges/lab-21-3-two-environments && diff -r dev prod | grep -E '^[<>]')
<   namespace: daftar-dev
>   namespace: daftar-prod
<   LOG_LEVEL: debug
>   LOG_LEVEL: warn
<     {"greeting": "Kapra dev", "pageSize": 5}
>     {"greeting": "Welcome to Kapra", "pageSize": 50}
<   namespace: daftar-dev
>   namespace: daftar-prod
<   replicas: 1
>   replicas: 3
<           image: daftar-api:1.0.0
>           image: daftar-api:0.9.0
<   name: daftar-dev
>   name: daftar-prod
<   namespace: daftar-dev
>   namespace: daftar-prod
<   namespace: daftar-dev
>   namespace: daftar-prod

# Make Git ignore db.env first, then write base/ and overlays/ (the reference files); prod's pageSize starts at 50
$ cp challenges/lab-21-3-two-environments/reference/.gitignore challenges/lab-21-3-two-environments/.gitignore

$ cp -R challenges/lab-21-3-two-environments/reference/base challenges/lab-21-3-two-environments/reference/overlays challenges/lab-21-3-two-environments/

$ sed -i 's/"pageSize": 40/"pageSize": 50/' challenges/lab-21-3-two-environments/overlays/prod/config.json

$ cat challenges/lab-21-3-two-environments/overlays/prod/config.json
{"greeting": "Welcome to Kapra", "pageSize": 50}

$ (cd challenges/lab-21-3-two-environments && git check-ignore -v overlays/dev/db.env overlays/prod/db.env)
challenges/lab-21-3-two-environments/.gitignore:1:db.env	overlays/dev/db.env
challenges/lab-21-3-two-environments/.gitignore:1:db.env	overlays/prod/db.env

# No line below means Git would add no db.env (grep exits 1)
$ (cd challenges/lab-21-3-two-environments && git status --short --untracked-files=all | grep db.env)
(exit 1)

$ find challenges/lab-21-3-two-environments/base challenges/lab-21-3-two-environments/overlays -type f | sort
challenges/lab-21-3-two-environments/base/config.json
challenges/lab-21-3-two-environments/base/deployment.yaml
challenges/lab-21-3-two-environments/base/kustomization.yaml
challenges/lab-21-3-two-environments/base/service.yaml
challenges/lab-21-3-two-environments/overlays/dev/config.json
challenges/lab-21-3-two-environments/overlays/dev/db.env
challenges/lab-21-3-two-environments/overlays/dev/kustomization.yaml
challenges/lab-21-3-two-environments/overlays/dev/namespace.yaml
challenges/lab-21-3-two-environments/overlays/prod/config.json
challenges/lab-21-3-two-environments/overlays/prod/db.env
challenges/lab-21-3-two-environments/overlays/prod/kustomization.yaml
challenges/lab-21-3-two-environments/overlays/prod/namespace.yaml
challenges/lab-21-3-two-environments/overlays/prod/replicas.yaml

# Read each build before you apply it
$ (cd challenges/lab-21-3-two-environments && kubectl kustomize overlays/dev)
apiVersion: v1
kind: Namespace
metadata:
  name: daftar-dev
---
apiVersion: v1
data:
  LOG_LEVEL: debug
  config.json: |
    {"greeting": "Kapra dev", "pageSize": 5}
kind: ConfigMap
metadata:
  name: daftar-config-9k6dfb49b5
  namespace: daftar-dev
---
apiVersion: v1
data:
  DB_PASSWORD: ZmFrZS1kZXYtcGFzc3dvcmQtMjE=
kind: Secret
metadata:
  name: daftar-db-2979gk6588
  namespace: daftar-dev
type: Opaque
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: daftar-dev
spec:
  ports:
  - port: 80
    targetPort: http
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
              name: daftar-config-9k6dfb49b5
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              key: DB_PASSWORD
              name: daftar-db-2979gk6588
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080
          name: http
        volumeMounts:
        - mountPath: /etc/daftar
          name: config
          readOnly: true
      volumes:
      - configMap:
          name: daftar-config-9k6dfb49b5
        name: config

$ (cd challenges/lab-21-3-two-environments && kubectl kustomize overlays/prod)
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
  name: daftar-config-dm76669bmm
  namespace: daftar-prod
---
apiVersion: v1
data:
  DB_PASSWORD: ZmFrZS1uZXctcHJvZC1wYXNzd29yZC0yMQ==
kind: Secret
metadata:
  name: daftar-db-6ttm2ff4f8
  namespace: daftar-prod
type: Opaque
---
apiVersion: v1
kind: Service
metadata:
  name: daftar-api
  namespace: daftar-prod
spec:
  ports:
  - port: 80
    targetPort: http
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
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              key: DB_PASSWORD
              name: daftar-db-6ttm2ff4f8
        image: daftar-api:1.0.0
        imagePullPolicy: IfNotPresent
        name: api
        ports:
        - containerPort: 8080
          name: http
        volumeMounts:
        - mountPath: /etc/daftar
          name: config
          readOnly: true
      volumes:
      - configMap:
          name: daftar-config-dm76669bmm
        name: config

# Apply the overlays
$ (cd challenges/lab-21-3-two-environments && kubectl --context kind-kc-c21 apply -k overlays/dev)
namespace/daftar-dev unchanged
configmap/daftar-config-9k6dfb49b5 created
secret/daftar-db-2979gk6588 created
service/daftar-api unchanged
limitrange/kc-defaults unchanged
deployment.apps/daftar-api configured

$ (cd challenges/lab-21-3-two-environments && kubectl --context kind-kc-c21 apply -k overlays/prod)
namespace/daftar-prod unchanged
configmap/daftar-config-dm76669bmm created
secret/daftar-db-6ttm2ff4f8 created
service/daftar-api unchanged
limitrange/kc-defaults unchanged
deployment.apps/daftar-api configured

$ kubectl rollout status deployment/daftar-api -n daftar-dev --timeout=180s
deployment "daftar-api" successfully rolled out

$ kubectl rollout status deployment/daftar-api -n daftar-prod --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get pods -n daftar-dev
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-858c9c4d56-t4x98   1/1     Running   0          4s

$ kubectl get pods -n daftar-prod
NAME                          READY   STATUS      RESTARTS   AGE
daftar-api-5b86d4855-6zrsx    1/1     Running     0          2s
daftar-api-5b86d4855-v6mqp    1/1     Running     0          1s
daftar-api-5b86d4855-wsr4n    1/1     Running     0          2s
daftar-api-7fc9fbc6bf-gjcft   0/1     Completed   0          7s

# Remove the copies
$ (cd challenges/lab-21-3-two-environments && git rm -r -q dev prod)

$ ls challenges/lab-21-3-two-environments
CHECKS.md
CONTRACT.md
README.md
base
overlays
results.md
run.mjs
start.mjs
test.mjs

# After the change to pageSize 40 in the prod overlay
$ sed -i 's/"pageSize": 50/"pageSize": 40/' challenges/lab-21-3-two-environments/overlays/prod/config.json

$ cat challenges/lab-21-3-two-environments/overlays/prod/config.json
{"greeting": "Welcome to Kapra", "pageSize": 40}

$ (cd challenges/lab-21-3-two-environments && kubectl diff -k overlays/prod)
diff -u -N /tmp/LIVE-758939971/apps.v1.Deployment.daftar-prod.daftar-api /tmp/MERGED-2365383916/apps.v1.Deployment.daftar-prod.daftar-api
--- /tmp/LIVE-758939971/apps.v1.Deployment.daftar-prod.daftar-api	2026-12-14 12:05:29.105297761 +0000
+++ /tmp/MERGED-2365383916/apps.v1.Deployment.daftar-prod.daftar-api	2026-12-14 12:05:29.105297761 +0000
@@ -6,7 +6,7 @@
     kubectl.kubernetes.io/last-applied-configuration: |
       {"apiVersion":"apps/v1","kind":"Deployment","metadata":{"annotations":{},"name":"daftar-api","namespace":"daftar-prod"},"spec":{"replicas":3,"selector":{"matchLabels":{"app":"daftar-api"}},"template":{"metadata":{"labels":{"app":"daftar-api"}},"spec":{"containers":[{"env":[{"name":"LOG_LEVEL","valueFrom":{"configMapKeyRef":{"key":"LOG_LEVEL","name":"daftar-config-dm76669bmm"}}},{"name":"DB_PASSWORD","valueFrom":{"secretKeyRef":{"key":"DB_PASSWORD","name":"daftar-db-6ttm2ff4f8"}}}],"image":"daftar-api:1.0.0","imagePullPolicy":"IfNotPresent","name":"api","ports":[{"containerPort":8080,"name":"http"}],"volumeMounts":[{"mountPath":"/etc/daftar","name":"config","readOnly":true}]}],"volumes":[{"configMap":{"name":"daftar-config-dm76669bmm"},"name":"config"}]}}}}
   creationTimestamp: "2026-12-14T12:05:21Z"
-  generation: 2
+  generation: 3
   name: daftar-api
   namespace: daftar-prod
   resourceVersion: "774"
@@ -34,7 +34,7 @@
           valueFrom:
             configMapKeyRef:
               key: LOG_LEVEL
-              name: daftar-config-dm76669bmm
+              name: daftar-config-4b659t9k6h
         - name: DB_PASSWORD
           valueFrom:
             secretKeyRef:
@@ -62,7 +62,7 @@
       volumes:
       - configMap:
           defaultMode: 420
-          name: daftar-config-dm76669bmm
+          name: daftar-config-4b659t9k6h
         name: config
 status:
   availableReplicas: 3
diff -u -N /tmp/LIVE-758939971/v1.ConfigMap.daftar-prod.daftar-config-4b659t9k6h /tmp/MERGED-2365383916/v1.ConfigMap.daftar-prod.daftar-config-4b659t9k6h
--- /tmp/LIVE-758939971/v1.ConfigMap.daftar-prod.daftar-config-4b659t9k6h	2026-12-14 12:05:28.779297919 +0000
+++ /tmp/MERGED-2365383916/v1.ConfigMap.daftar-prod.daftar-config-4b659t9k6h	2026-12-14 12:05:28.779297919 +0000
@@ -0,0 +1,11 @@
+apiVersion: v1
+data:
+  LOG_LEVEL: warn
+  config.json: |
+    {"greeting": "Welcome to Kapra", "pageSize": 40}
+kind: ConfigMap
+metadata:
+  creationTimestamp: "2026-12-14T12:05:28Z"
+  name: daftar-config-4b659t9k6h
+  namespace: daftar-prod
+  uid: 185e98b2-93f9-4d38-9d2d-3a96c109adce
(exit 1)

$ (cd challenges/lab-21-3-two-environments && kubectl --context kind-kc-c21 apply -k overlays/prod)
namespace/daftar-prod unchanged
configmap/daftar-config-4b659t9k6h created
secret/daftar-db-6ttm2ff4f8 unchanged
service/daftar-api unchanged
limitrange/kc-defaults unchanged
deployment.apps/daftar-api configured

$ kubectl -n daftar-prod rollout status deployment/daftar-api --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 2 out of 3 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl get replicasets -n daftar-prod
NAME                    DESIRED   CURRENT   READY   AGE
daftar-api-56997c5dd7   3         3         3       3s
daftar-api-5b86d4855    0         0         0       6s
daftar-api-7fc9fbc6bf   0         0         0       11s

# Back to the root, and check
$ node --test challenges/lab-21-3-two-environments/test.mjs
context guard: ok (kind-kc-c21)
✔ overlays/dev and overlays/prod exist (4.282795ms)
✔ the base holds the Deployment and the Service once, with no namespace, and generates daftar-config (4.438608ms)
✔ no overlay holds a copy of the Deployment (1.158ms)
✔ the dev overlay: daftar-dev, 1 replica, LOG_LEVEL debug, pageSize 5, image from the base (3.476036ms)
✔ the prod overlay: daftar-prod, 3 replicas, LOG_LEVEL warn, pageSize 40, image from the base (1.21127ms)
✔ .gitignore in the lab folder ignores db.env, and no Secret manifest sits in base/ or overlays/ (1.18494ms)
✔ each db.env holds DB_PASSWORD with 8 or more characters, and the prod value is new (2.817713ms)
✔ kubectl kustomize builds both overlays, with hashed daftar-config and daftar-db the Deployment refers to (206.463752ms)
✔ git ignores both db.env files, tracks none and no Secret, and dev/ and prod/ are gone (13.446303ms)
✔ 0 hits for your two new values, and their base64, in tracked files and in the whole history (209.407493ms)
✔ live: the context guard passes and start.mjs has run (48.996236ms)
✔ live: kubectl diff -k on each overlay prints nothing (1203.304368ms)
✔ live: dev runs 1 Pod and prod 3, both rolled out, both reading hashed daftar-config and daftar-db (125.72201ms)
✔ live: GET /config says debug and 5 in dev, warn and 40 in prod, and dbPasswordSet true in both (227.91839ms)
✔ live: the change to pageSize 40 rolled the prod Pods (184.913359ms)
✔ live: every check passed, facts written (1.293042ms)
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2438.127833

$ node challenges/lab-21-3-two-environments/run.mjs
context guard: ok (kind-kc-c21)
dev: 1 ready of 1, image daftar-api:1.0.0, ConfigMap daftar-config-9k6dfb49b5, Secret daftar-db-2979gk6588
dev: GET /config logLevel debug, pageSize 5, dbPasswordSet true
prod: 3 ready of 3, image daftar-api:1.0.0, ConfigMap daftar-config-4b659t9k6h, Secret daftar-db-6ttm2ff4f8
prod: GET /config logLevel warn, pageSize 40, dbPasswordSet true
facts written: node toolkit/facts.js l21.3

$ git status --short --untracked-files=all | grep db.env
(exit 1)

$ node toolkit/facts.js l21.3
l21.3.committed_secret_hits = 0
l21.3.dev_log_level         = "debug"
l21.3.minutes               = 0
l21.3.passed                = true
l21.3.prod_log_level        = "warn"
l21.3.prod_page_size        = 40
l21.3.prod_password_changed = true
l21.3.prod_ready_replicas   = 3
l21.3.started_at            = "2026-12-14T12:05:19.846Z"

$ git add challenges/lab-21-3-two-environments facts.json && git commit -m "Lab 21.3: one base, two overlays"
[main 2812ef3] Lab 21.3: one base, two overlays
 22 files changed, 19 insertions(+), 175 deletions(-)
 rename challenges/lab-21-3-two-environments/{reference => }/.gitignore (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/base/config.json (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/base/deployment.yaml (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/base/kustomization.yaml (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/base/service.yaml (100%)
 delete mode 100644 challenges/lab-21-3-two-environments/dev/configmap.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/dev/deployment.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/dev/service.yaml
 rename challenges/lab-21-3-two-environments/{reference => }/overlays/dev/config.json (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/overlays/dev/kustomization.yaml (100%)
 rename challenges/lab-21-3-two-environments/{ => overlays}/dev/namespace.yaml (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/overlays/prod/config.json (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/overlays/prod/kustomization.yaml (100%)
 rename challenges/lab-21-3-two-environments/{ => overlays}/prod/namespace.yaml (100%)
 rename challenges/lab-21-3-two-environments/{reference => }/overlays/prod/replicas.yaml (100%)
 delete mode 100644 challenges/lab-21-3-two-environments/prod/configmap.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/prod/deployment.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/prod/secret.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/prod/service.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/reference/overlays/dev/namespace.yaml
 delete mode 100644 challenges/lab-21-3-two-environments/reference/overlays/prod/namespace.yaml
 create mode 100644 facts.json


==================================================================
Final test, then facts.json
==================================================================

$ node --test challenges/lab-21-3-two-environments/test.mjs
context guard: ok (kind-kc-c21)
✔ overlays/dev and overlays/prod exist (3.627796ms)
✔ the base holds the Deployment and the Service once, with no namespace, and generates daftar-config (4.07466ms)
✔ no overlay holds a copy of the Deployment (0.981972ms)
✔ the dev overlay: daftar-dev, 1 replica, LOG_LEVEL debug, pageSize 5, image from the base (2.065894ms)
✔ the prod overlay: daftar-prod, 3 replicas, LOG_LEVEL warn, pageSize 40, image from the base (1.18442ms)
✔ .gitignore in the lab folder ignores db.env, and no Secret manifest sits in base/ or overlays/ (1.17432ms)
✔ each db.env holds DB_PASSWORD with 8 or more characters, and the prod value is new (2.704337ms)
✔ kubectl kustomize builds both overlays, with hashed daftar-config and daftar-db the Deployment refers to (205.848054ms)
✔ git ignores both db.env files, tracks none and no Secret, and dev/ and prod/ are gone (14.644987ms)
✔ 0 hits for your two new values, and their base64, in tracked files and in the whole history (205.685357ms)
✔ live: the context guard passes and start.mjs has run (47.384493ms)
✔ live: kubectl diff -k on each overlay prints nothing (1166.281743ms)
✔ live: dev runs 1 Pod and prod 3, both rolled out, both reading hashed daftar-config and daftar-db (144.382525ms)
✔ live: GET /config says debug and 5 in dev, warn and 40 in prod, and dbPasswordSet true in both (206.344056ms)
✔ live: the change to pageSize 40 rolled the prod Pods (189.011104ms)
✔ live: every check passed, facts written (1.185241ms)
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2308.285573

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
  "l21.3.committed_secret_hits": 0,
  "l21.3.dev_log_level": "debug",
  "l21.3.minutes": 0,
  "l21.3.passed": true,
  "l21.3.prod_log_level": "warn",
  "l21.3.prod_page_size": 40,
  "l21.3.prod_password_changed": true,
  "l21.3.prod_ready_replicas": 3,
  "l21.3.started_at": "2026-12-14T12:05:19.846Z"
}

$ cat challenges/lab-21-3-two-environments/results.md
# Lab 21.3 results

Not recorded yet: no reference run has been made.

The first reference run on kind v0.33.0 records here, for each command of the README, the command, its output and a one-line note, in the shape the `replay` canvas uses (the `diff -r` lines, both builds with their hash suffixes, `git check-ignore`, `kubectl diff -k` after the change to `pageSize` 40, and the test), and replaces the sample output in chapter 21.3.


$ node toolkit/cluster.mjs delete kc-c21
cluster.mjs: deleting kc-c21
cluster.mjs: done
cleanup done (script exit 0)
```
