# Challenge 18, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. A reference run has no person to read the scan, so `triage.md` and `.trivyignore` were written from `scans/summary.json` by one fixed rule (a finding with a fixed version is "plan", one without is "accept" with an expiry date; the script is ci/ref-runs-b3/gen-triage.mjs). Every finding here has a fixed version, so all are "plan" and `.trivyignore` holds no entry. That is a script's decision, not a person's.

Update 2026-12-14: No fix was proposed for this part.

Key numbers (the scan of 2026-12-14, Trivy v0.76.2 by digest, database updated 2026-12-14T07:10Z, so the counts are of that day only): daftar-api:1.0.0 and daftar-web:1.0.0 each show **4** CRITICAL and **72** HIGH findings, **76** with a fix, base not end of life; the gate (CRITICAL, ignore unfixed) exits **1**; the Pod asked for `daftar-api:1.0.0` and the node reports an imageID of the form `docker.io/library/import-2026-12-14@sha256:...` (kind loads the image as an archive). The long Trivy tables are cut in this file. The test passes (16 of 16).

```text
Challenge 18, reference run: tools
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
ae0ac3f base

$ helm version --short
v4.3.2+g8346aaa

$ uname -r
7.0.0-1020-azure

$ df -h / | tail -n 1
/dev/root        72G   60G   12G  84% /

Before part 1: the cluster, both images, the namespaces
============================================================


$ node toolkit/check-setup.mjs
Node.js 24                     ok     v24.22.3
Docker engine reachable        ok     28.0.4
Docker cgroup version 2        ok     2
kind v0.33.0                   ok     v0.33.0
kubectl 1.36 to 1.38           ok     v1.37.2
Memory Docker can use          info   7933 MB
Free disk for Docker           ok     12.7 GB free
Current kubectl context        info   none set
wrote 8 facts to facts.json (c0.p1.*); no check failed

$ node toolkit/cluster.mjs create kc-c18
cluster.mjs: creating kc-c18 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c18-control-plane is Ready
cluster.mjs: current context is now kind-kc-c18
cluster.mjs: done in 44 s

$ kubectl config current-context
kind-kc-c18

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE   VERSION
kc-c18-control-plane   Ready    control-plane   24s   v1.37.0

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 0.7s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.1s done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 16.78MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.0s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 32.51MB / 50.91MB 0.3s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 2.2s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.6s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.9s done
#9 writing image sha256:61eec1e0fc89400805453f306233d4a1e7737efb2e954a5002428f7bebca9146 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.9s

$ kind load docker-image daftar-api:1.0.0 --name kc-c18
Image: "daftar-api:1.0.0" with ID "sha256:61eec1e0fc89400805453f306233d4a1e7737efb2e954a5002428f7bebca9146" not yet present on node "kc-c18-control-plane", loading...

$ docker build -t daftar-web:1.0.0 apps/daftar-web
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 592B done
#1 DONE 0.0s

#2 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#2 DONE 0.1s

#3 [internal] load .dockerignore
#3 transferring context:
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
#7 DONE 0.5s

#8 exporting to image
#8 exporting layers
#8 exporting layers 0.2s done
#8 writing image sha256:c9d4030711303d7abcccba3e44cc3751ac4b13d37c726b6a75338b46f65a3b25 done
#8 naming to docker.io/library/daftar-web:1.0.0 done
#8 DONE 0.2s

$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/namespaces.yaml
namespace/c18 created
limitrange/c18-defaults created
namespace/c18-shop created
limitrange/c18-shop-defaults created
namespace/tenant-a created
limitrange/tenant-a-defaults created

Part 1: scan the course images
============================================================


# Step 2: the test fails on the starter
$ node --test challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs
✖ files: triage.md has no blanks left (1.893143ms)
✖ files: triage.md decides every finding of both images (1.992899ms)
✖ files: triage.md names the running imageID (0.335849ms)
✖ files: .trivyignore gives every accepted finding a reason comment and an exp: date (0.875489ms)
✔ files: every finding you accept in triage.md is in .trivyignore (1.486442ms)
✔ files: .gitignore keeps the saved images out of git (0.20845ms)
✔ files: the scanner is pinned by digest, not by tag alone (0.246ms)
✔ files: summarize() counts HIGH and CRITICAL, fixable and end of life (17.612692ms)
✔ files: summarize() reads EOSL only when it is true, and an empty report (0.348772ms)
✔ files: the triage and ignore readers (0.991275ms)
✖ facts: the c18.p1 facts exist with the right types (0.474848ms)
✖ facts: c18.p1.trivy_ref is the pinned scanner (0.201427ms)
✖ facts: scans/summary.json matches the facts (0.306203ms)
✖ facts: triage.md has a row for every finding in the summary (0.255047ms)
✖ facts: Running imageID in triage.md is c18.p1.image_id (0.25082ms)
✖ facts: .trivyignore lists only scanned ids, each expiring within 90 days of the scan (0.292186ms)
ℹ tests 16
ℹ suites 0
ℹ pass 6
ℹ fail 10
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 171.646418

✖ failing tests:

test at challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:130:1
✖ files: triage.md has no blanks left (1.893143ms)
  AssertionError [ERR_ASSERTION]: triage.md still has blanks (____): fill in every one from scans/summary.json
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:132:10)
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

test at challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:135:1
✖ files: triage.md decides every finding of both images (1.992899ms)
  AssertionError [ERR_ASSERTION]: daftar-api:1.0.0: ____ has decision "____": use fix now, plan or accept
  daftar-api:1.0.0: ____ has no reason
  daftar-web:1.0.0: write a table row for each finding, or the line: No HIGH or CRITICAL findings.
  + actual - expected
  
  + [
  +   'daftar-api:1.0.0: ____ has decision "____": use fix now, plan or accept',
  +   'daftar-api:1.0.0: ____ has no reason',
  +   'daftar-web:1.0.0: write a table row for each finding, or the line: No HIGH or CRITICAL findings.'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:138:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'daftar-api:1.0.0: ____ has decision "____": use fix now, plan or accept', 'daftar-api:1.0.0: ____ has no reason', 'daftar-web:1.0.0: write a table row for each finding, or the line: No HIGH or CRITICAL findings.' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:141:1
✖ files: triage.md names the running imageID (0.335849ms)
  AssertionError [ERR_ASSERTION]: triage.md: copy the GOT column of kubectl get pods into the line Running imageID:
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:143:10)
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

test at challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:146:1
✖ files: .trivyignore gives every accepted finding a reason comment and an exp: date (0.875489ms)
  AssertionError [ERR_ASSERTION]: every accepted finding needs a reason comment and an exp: date (fix: CVE-0000-00000)
  + actual - expected
  
  + [
  +   'CVE-0000-00000'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:149:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'CVE-0000-00000' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:225:1
✖ facts: the c18.p1 facts exist with the right types (0.474848ms)
  AssertionError [ERR_ASSERTION]: c18.p1.trivy_ref is missing: run node challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:116:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs:227:3)
[... 110 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 3 to 6: the Pod, and both images saved as tar files (git-ignored)
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/app.yaml
deployment.apps/daftar-api created

$ kubectl rollout status deployment/daftar-api -n c18 --timeout=180s
Waiting for deployment "daftar-api" rollout to finish: 0 of 1 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ mkdir -p challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/images

$ docker save daftar-api:1.0.0 -o challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/images/daftar-api.tar

$ docker save daftar-web:1.0.0 -o challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/images/daftar-web.tar

# Steps 7 to 10: the pinned scanner, a table of HIGH and CRITICAL findings, the gate
TRIVY=ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb

$ docker run --rm -v "$PWD/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/images:/work" -v c18-trivy-cache:/root/.cache ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb image --input /work/daftar-api.tar --severity HIGH,CRITICAL
Unable to find image 'ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb' locally
ghcr.io/aquasecurity/trivy@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb: Pulling from aquasecurity/trivy
7b229517ed22: Pulling fs layer
9f087194f4fe: Pulling fs layer
d7953b8bb0ca: Pulling fs layer
ac09fd37397a: Pulling fs layer
ac09fd37397a: Waiting
7b229517ed22: Verifying Checksum
7b229517ed22: Download complete
9f087194f4fe: Verifying Checksum
9f087194f4fe: Download complete
ac09fd37397a: Verifying Checksum
ac09fd37397a: Download complete
d7953b8bb0ca: Verifying Checksum
d7953b8bb0ca: Download complete
7b229517ed22: Pull complete
9f087194f4fe: Pull complete
d7953b8bb0ca: Pull complete
ac09fd37397a: Pull complete
Digest: sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb
Status: Downloaded newer image for ghcr.io/aquasecurity/trivy@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb
2026-12-14T11:54:37Z	INFO	[vulndb] Need to update DB
2026-12-14T11:54:37Z	INFO	[vulndb] Downloading vulnerability DB...
2026-12-14T11:54:37Z	INFO	[vulndb] Downloading artifact...	repo="mirror.gcr.io/aquasec/trivy-db:2"
31.78 MiB / 148.18 MiB [------------>_______________________________________________] 21.45% ? p/s ?80.97 MiB / 148.18 MiB [-------------------------------->___________________________] 54.64% ? p/s ?127.36 MiB / 148.18 MiB [-------------------------------------------------->________] 85.95% ? p/s ?148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 193.76 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 193.76 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 193.76 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 181.26 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 181.26 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 181.26 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 169.57 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 169.57 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 169.57 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 158.63 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 158.63 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 158.63 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 148.39 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 148.39 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 148.39 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 138.82 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 138.82 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 138.82 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 129.86 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 129.86 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 129.86 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 121.49 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 121.49 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 121.49 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 113.65 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 113.65 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 113.65 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 106.32 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 106.32 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [------------------------------------------->] 100.00% 106.32 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 99.46 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 99.46 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 99.46 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 93.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 93.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 93.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 87.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 87.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 87.04 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-------------------------------------------->] 100.00% 81.42 MiB p/s ETA 0s148.18 MiB / 148.18 MiB [-----------------------------------------------] 100.00% 17.35 MiB p/s 8.7s2026-12-14T11:54:46Z	INFO	[vulndb] Artifact successfully downloaded	repo="mirror.gcr.io/aquasec/trivy-db:2"
2026-12-14T11:54:47Z	INFO	[vuln] Vulnerability scanning is enabled
2026-12-14T11:54:47Z	INFO	[secret] Secret scanning is enabled
2026-12-14T11:54:47Z	INFO	[secret] If your scanning is slow, please try '--scanners vuln' to disable secret scanning
2026-12-14T11:54:47Z	INFO	[secret] Please see https://trivy.dev/docs/v0.76/guide/scanner/secret#recommendation for faster secret detection
2026-12-14T11:54:49Z	INFO	Detected OS	family="alpine" version="3.22.2"
2026-12-14T11:54:49Z	INFO	[alpine] Detecting vulnerabilities...	os_version="3.22" repository="3.22" pkg_num=18
2026-12-14T11:54:49Z	INFO	Number of language-specific files	num=1
2026-12-14T11:54:49Z	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-14T11:54:49Z	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.76/guide/scanner/vulnerability#severity-selection for details.
2026-12-14T11:54:49Z	INFO	Table result includes only package filenames. Use '--format json' option to get the full path to the package file.

Report Summary

┌──────────────────────────────────────────────────────────────────────────────────┬──────────┬─────────────────┬─────────┐
│                                      Target                                      │   Type   │ Vulnerabilities │ Secrets │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ /work/daftar-api.tar (alpine 3.22.2)                                             │  alpine  │       31        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ opt/yarn-v1.22.22/package.json                                                   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/corepack/package.json                                 │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/balanced-match/package.json  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/brace-expansion/package.json │ node-pkg │        1        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/ansi-reg- │ node-pkg │        0        │    -    │
│ ex/package.json                                                                  │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/emoji-re- │ node-pkg │        0        │    -    │
│ gex/package.json                                                                 │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/string-w- │ node-pkg │        0        │    -    │
│ idth/package.json                                                                │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/strip-an- │ node-pkg │        0        │    -    │
│ si/package.json                                                                  │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/fs-minipass/package.json     │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/string-locale-compare/packa- │ node-pkg │        0        │    -    │
│ ge.json                                                                          │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/agent/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/arborist/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/config/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/fs/package.json              │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/git/package.json             │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/installed-package-contents/- │ node-pkg │        0        │    -    │
│ package.json                                                                     │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/map-workspaces/package.json  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/metavuln-calculator/package- │ node-pkg │        0        │    -    │
│ .json                                                                            │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/name-from-folder/package.js- │ node-pkg │        0        │    -    │
│ on                                                                               │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/node-gyp/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/package-json/package.json    │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/promise-spawn/package.json   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/query/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/redact/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/run-script/package.json      │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@pkgjs/parseargs/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/bundle/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/core/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/protobuf-specs/package.js- │ node-pkg │        0        │    -    │
│ on                                                                               │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/sign/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/tuf/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/verify/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@tufjs/canonical-json/package.json   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
[... 378 more lines of this output left out of this file; the full log is in the artifact ...]
====================================
Total: 31 (HIGH: 29, CRITICAL: 2)

┌───────────────┬─────────────────┬──────────┬────────┬───────────────────┬───────────────┬──────────────────────────────────────────────────────────────┐
│    Library    │  Vulnerability  │ Severity │ Status │ Installed Version │ Fixed Version │                            Title                             │
├───────────────┼─────────────────┼──────────┼────────┼───────────────────┼───────────────┼──────────────────────────────────────────────────────────────┤
│ busybox       │ CVE-2026-140044 │ HIGH     │ fixed  │ 1.37.0-r19        │ 1.37.0-r21    │ busybox: BusyBox: Information disclosure via unconfigured    │
│               │                 │          │        │                   │               │ HTTP daemon document root                                    │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-140044                  │
├───────────────┤                 │          │        │                   │               │                                                              │
│ busybox-binsh │                 │          │        │                   │               │                                                              │
│               │                 │          │        │                   │               │                                                              │
│               │                 │          │        │                   │               │                                                              │
├───────────────┼─────────────────┼──────────┤        ├───────────────────┼───────────────┼──────────────────────────────────────────────────────────────┤
│ libcrypto3    │ CVE-2026-31789  │ CRITICAL │        │ 3.5.4-r0          │ 3.5.6-r0      │ openssl: OpenSSL: Heap buffer overflow on 32-bit systems     │
│               │                 │          │        │                   │               │ from large X.509 certificate...                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-31789                   │
│               ├─────────────────┼──────────┤        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2025-15467  │ HIGH     │        │                   │ 3.5.5-r0      │ openssl: OpenSSL: Remote code execution or Denial of Service │
│               │                 │          │        │                   │               │ via oversized Initialization...                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2025-15467                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2025-69421  │          │        │                   │               │ openssl: OpenSSL: Denial of Service via malformed PKCS#12    │
│               │                 │          │        │                   │               │ file processing                                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2025-69421                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-107494 │          │        │                   │ 3.5.10-r0     │ openssl: OpenSSL: Denial of Service via unbounded QUIC frame │
│               │                 │          │        │                   │               │ queueing                                                     │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-107494                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-124709 │          │        │                   │ 3.5.9-r2      │ openssl: openssl: Denial of Service via memory leak in QUIC  │
│               │                 │          │        │                   │               │ stream handling...                                           │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-124709                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-14456  │          │        │                   │ 3.5.8-r0      │ openssl: OpenSSL: Denial of Service via unbounded memory     │
│               │                 │          │        │                   │               │ growth in QUIC server...                                     │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-14456                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28387  │          │        │                   │ 3.5.6-r0      │ openssl: OpenSSL: Arbitrary code execution due to            │
│               │                 │          │        │                   │               │ use-after-free in DANE TLSA authentication...                │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28387                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28388  │          │        │                   │               │ openssl: OpenSSL: Denial of Service due to NULL pointer      │
│               │                 │          │        │                   │               │ dereference in delta...                                      │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28388                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28389  │          │        │                   │               │ openssl: OpenSSL: Denial of Service vulnerability in CMS     │
│               │                 │          │        │                   │               │ processing                                                   │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28389                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28390  │          │        │                   │               │ openssl: OpenSSL: Denial of Service due to NULL pointer      │
│               │                 │          │        │                   │               │ dereference in CMS...                                        │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28390                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-45447  │          │        │                   │ 3.5.7-r0      │ openssl: Heap Use-After-Free in OpenSSL PKCS7_verify()       │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-45447                   │
├───────────────┼─────────────────┼──────────┤        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│ libssl3       │ CVE-2026-31789  │ CRITICAL │        │                   │ 3.5.6-r0      │ openssl: OpenSSL: Heap buffer overflow on 32-bit systems     │
│               │                 │          │        │                   │               │ from large X.509 certificate...                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-31789                   │
│               ├─────────────────┼──────────┤        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2025-15467  │ HIGH     │        │                   │ 3.5.5-r0      │ openssl: OpenSSL: Remote code execution or Denial of Service │
│               │                 │          │        │                   │               │ via oversized Initialization...                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2025-15467                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2025-69421  │          │        │                   │               │ openssl: OpenSSL: Denial of Service via malformed PKCS#12    │
│               │                 │          │        │                   │               │ file processing                                              │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2025-69421                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-107494 │          │        │                   │ 3.5.10-r0     │ openssl: OpenSSL: Denial of Service via unbounded QUIC frame │
│               │                 │          │        │                   │               │ queueing                                                     │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-107494                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-124709 │          │        │                   │ 3.5.9-r2      │ openssl: openssl: Denial of Service via memory leak in QUIC  │
│               │                 │          │        │                   │               │ stream handling...                                           │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-124709                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-14456  │          │        │                   │ 3.5.8-r0      │ openssl: OpenSSL: Denial of Service via unbounded memory     │
│               │                 │          │        │                   │               │ growth in QUIC server...                                     │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-14456                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28387  │          │        │                   │ 3.5.6-r0      │ openssl: OpenSSL: Arbitrary code execution due to            │
│               │                 │          │        │                   │               │ use-after-free in DANE TLSA authentication...                │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28387                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28388  │          │        │                   │               │ openssl: OpenSSL: Denial of Service due to NULL pointer      │
│               │                 │          │        │                   │               │ dereference in delta...                                      │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28388                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28389  │          │        │                   │               │ openssl: OpenSSL: Denial of Service vulnerability in CMS     │
│               │                 │          │        │                   │               │ processing                                                   │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28389                   │
│               ├─────────────────┤          │        │                   │               ├──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-28390  │          │        │                   │               │ openssl: OpenSSL: Denial of Service due to NULL pointer      │
│               │                 │          │        │                   │               │ dereference in CMS...                                        │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-28390                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-45447  │          │        │                   │ 3.5.7-r0      │ openssl: Heap Use-After-Free in OpenSSL PKCS7_verify()       │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-45447                   │
├───────────────┼─────────────────┤          │        ├───────────────────┼───────────────┼──────────────────────────────────────────────────────────────┤
│ musl          │ CVE-2026-107891 │          │        │ 1.2.5-r10         │ 1.2.5-r13     │ musl: musl: Arbitrary code execution via integer overflow in │
│               │                 │          │        │                   │               │ regcomp                                                      │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-107891                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-40200  │          │        │                   │ 1.2.5-r12     │ musl: musl libc: Arbitrary code execution and denial of      │
│               │                 │          │        │                   │               │ service via stack-based...                                   │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-40200                   │
├───────────────┼─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│ musl-utils    │ CVE-2026-107891 │          │        │                   │ 1.2.5-r13     │ musl: musl: Arbitrary code execution via integer overflow in │
│               │                 │          │        │                   │               │ regcomp                                                      │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-107891                  │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-40200  │          │        │                   │ 1.2.5-r12     │ musl: musl libc: Arbitrary code execution and denial of      │
│               │                 │          │        │                   │               │ service via stack-based...                                   │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-40200                   │
├───────────────┼─────────────────┤          │        ├───────────────────┼───────────────┼──────────────────────────────────────────────────────────────┤
│ ssl_client    │ CVE-2026-140044 │          │        │ 1.37.0-r19        │ 1.37.0-r21    │ busybox: BusyBox: Information disclosure via unconfigured    │
│               │                 │          │        │                   │               │ HTTP daemon document root                                    │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-140044                  │
├───────────────┼─────────────────┤          │        ├───────────────────┼───────────────┼──────────────────────────────────────────────────────────────┤
│ zlib          │ CVE-2026-22184  │          │        │ 1.3.1-r2          │ 1.3.2-r0      │ zlib: zlib: Arbitrary code execution via buffer overflow in  │
│               │                 │          │        │                   │               │ untgz utility                                                │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-22184                   │
│               ├─────────────────┤          │        │                   ├───────────────┼──────────────────────────────────────────────────────────────┤
│               │ CVE-2026-85091  │          │        │                   │ 1.3.2-r1      │ zlib: zlib: Heap buffer overflow in gz_vacate() allows       │
│               │                 │          │        │                   │               │ arbitrary code execution                                     │
│               │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-85091                   │
└───────────────┴─────────────────┴──────────┴────────┴───────────────────┴───────────────┴──────────────────────────────────────────────────────────────┘

Node.js (node-pkg)
==================
Total: 48 (HIGH: 46, CRITICAL: 2)

┌────────────────────────────────────────┬─────────────────┬──────────┬────────┬───────────────────┬─────────────────────────────────────────────────────────┬──────────────────────────────────────────────────────────────┐
│                Library                 │  Vulnerability  │ Severity │ Status │ Installed Version │                      Fixed Version                      │                            Title                             │
├────────────────────────────────────────┼─────────────────┼──────────┼────────┼───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ @isaacs/brace-expansion (package.json) │ CVE-2026-25547  │ HIGH     │ fixed  │ 5.0.0             │ 5.0.1                                                   │ brace-expansion: brace-expansion: Denial of Service via      │
│                                        │                 │          │        │                   │                                                         │ unbounded brace range expansion                              │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-25547                   │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ brace-expansion (package.json)         │ CVE-2026-102276 │          │        │ 2.0.2             │ 5.0.10, 3.0.7, 2.1.5, 1.1.19                            │ brace-expansion: brace-expansion: Denial of Service via      │
│                                        │                 │          │        │                   │                                                         │ stack exhaustion from crafted brace patterns...              │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-102276                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-102278 │          │        │                   │ 5.0.11, 3.0.8, 2.1.6, 1.1.20                            │ brace-expansion: brace-expansion: Denial of Service via      │
│                                        │                 │          │        │                   │                                                         │ uncontrolled recursion in nested brace patterns...           │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-102278                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-13149  │          │        │                   │ 5.0.7, 1.1.16, 2.1.2                                    │ brace-expansion: Brace-expansion: Denial of Service due to   │
│                                        │                 │          │        │                   │                                                         │ exponential-time complexity                                  │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-13149                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-14257  │          │        │                   │ 5.0.8, 3.0.3, 2.1.3, 1.1.17                             │ brace-expansion: Brace-expansion: Denial of Service via      │
│                                        │                 │          │        │                   │                                                         │ memory exhaustion in expand() function                       │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-14257                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-69152  │          │        │                   │ 1.1.18, 2.1.4, 3.0.6, 5.0.9                             │ brace-expansion: DoS via unbounded intermediate arrays,      │
│                                        │                 │          │        │                   │                                                         │ bypassing the CVE-2026-14257 mitigation                      │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-69152                   │
├────────────────────────────────────────┼─────────────────┼──────────┤        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ cross-spawn (package.json)             │ CVE-2026-137199 │ CRITICAL │        │ 7.0.6             │ 7.1.0, 6.0.7                                            │ cross-spawn: cross-spawn: Command injection on Windows when  │
│                                        │                 │          │        │                   │                                                         │ spawning batch files                                         │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-137199                  │
│                                        ├─────────────────┼──────────┤        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-137197 │ HIGH     │        │                   │ 7.1.1, 6.0.8                                            │ cross-spawn: Command injection on Windows when the command   │
│                                        │                 │          │        │                   │                                                         │ is not a plain...                                            │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-137197                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-137198 │          │        │                   │ 7.1.0, 6.0.7                                            │ cross-spawn: Argument injection on Windows via backslashes   │
│                                        │                 │          │        │                   │                                                         │ before a double quote                                        │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-137198                  │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ glob (package.json)                    │ CVE-2025-64756  │          │        │ 10.4.5            │ 11.1.0, 10.5.0                                          │ glob: glob: Command Injection Vulnerability via Malicious    │
│                                        │                 │          │        │                   │                                                         │ Filenames                                                    │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2025-64756                   │
│                                        │                 │          │        ├───────────────────┤                                                         │                                                              │
│                                        │                 │          │        │ 11.0.3            │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ ip-address (package.json)              │ CVE-2026-69192  │          │        │ 10.0.1            │ 10.3.1                                                  │ ip-address: ip-address: Inconsistent IP address parsing      │
│                                        │                 │          │        │                   │                                                         │ leads to Server-Side Request Forgery (SSRF)...               │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-69192                   │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ minimatch (package.json)               │ CVE-2026-26996  │          │        │ 10.0.3            │ 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3 │ minimatch: minimatch: Denial of Service via specially        │
│                                        │                 │          │        │                   │                                                         │ crafted glob patterns                                        │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-26996                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-27903  │          │        │                   │ 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3 │ minimatch: minimatch: Denial of Service due to unbounded     │
│                                        │                 │          │        │                   │                                                         │ recursive backtracking via crafted...                        │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-27903                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-27904  │          │        │                   │ 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4 │ minimatch: Minimatch: Denial of Service via catastrophic     │
│                                        │                 │          │        │                   │                                                         │ backtracking in glob expressions                             │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-27904                   │
│                                        ├─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-26996  │          │        │ 9.0.5             │ 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3 │ minimatch: minimatch: Denial of Service via specially        │
│                                        │                 │          │        │                   │                                                         │ crafted glob patterns                                        │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-26996                   │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-27903  │          │        │                   │ 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3 │ minimatch: minimatch: Denial of Service due to unbounded     │
│                                        │                 │          │        │                   │                                                         │ recursive backtracking via crafted...                        │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-27903                   │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-27904  │          │        │                   │ 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4 │ minimatch: Minimatch: Denial of Service via catastrophic     │
│                                        │                 │          │        │                   │                                                         │ backtracking in glob expressions                             │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-27904                   │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
│                                        │                 │          │        │                   │                                                         │                                                              │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ pacote (package.json)                  │ CVE-2026-9496   │          │        │ 21.0.3            │ 21.5.1                                                  │ pacote: Pacote: Denial of Service via crafted spec.rawSpec   │
│                                        │                 │          │        │                   │                                                         │ value in addGitSha function...                               │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-9496                    │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ picomatch (package.json)               │ CVE-2026-33671  │          │        │ 4.0.3             │ 4.0.4, 3.0.2, 2.3.2                                     │ picomatch: Picomatch: Regular Expression Denial of Service   │
│                                        │                 │          │        │                   │                                                         │ via crafted extglob patterns                                 │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-33671                   │
├────────────────────────────────────────┼─────────────────┤          │        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ sigstore (package.json)                │ CVE-2026-48815  │          │        │ 4.0.0             │ 4.1.1                                                   │ sigstore: Sigstore: Unauthorized certificates accepted due   │
│                                        │                 │          │        │                   │                                                         │ to ignored `certificateOIDs` verification option             │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-48815                   │
├────────────────────────────────────────┼─────────────────┼──────────┤        ├───────────────────┼─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│ tar (package.json)                     │ CVE-2026-59873  │ CRITICAL │        │ 7.5.1             │ 7.5.19                                                  │ tar: node-tar: Denial of Service via crafted gzip bomb       │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-59873                   │
│                                        ├─────────────────┼──────────┤        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140118 │ HIGH     │        │                   │ 8.0.0                                                   │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140118                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140119 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140119                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140229 │          │        │                   │                                                         │ tar: node-tar: Denial of Service via unbounded memory        │
│                                        │                 │          │        │                   │                                                         │ allocation during archive decompression...                   │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140229                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140230 │          │        │                   │                                                         │ tar: node-tar: Denial of Service via deeply nested symbolic  │
│                                        │                 │          │        │                   │                                                         │ link path                                                    │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140230                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140231 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140231                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140234 │          │        │                   │                                                         │ tar: node-tar: Denial of Service via improper NUL byte       │
│                                        │                 │          │        │                   │                                                         │ handling in archive...                                       │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140234                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140235 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ From 7.5.0 ......                                            │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140235                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140236 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140236                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140238 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140238                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140239 │          │        │                   │                                                         │ tar: node-tar: Arbitrary file read or write via improper PAX │
│                                        │                 │          │        │                   │                                                         │ header linkpath...                                           │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140239                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140240 │          │        │                   │ 8.0.2                                                   │ tar: node-tar: Denial of Service via crafted archive path    │
│                                        │                 │          │        │                   │                                                         │ handling                                                     │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140240                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140242 │          │        │                   │ 7.5.24                                                  │ tar: node-tar: Denial of Service via non-finite PAX header   │
│                                        │                 │          │        │                   │                                                         │ size                                                         │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140242                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140244 │          │        │                   │ 8.0.0                                                   │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140244                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140246 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140246                  │
│                                        ├─────────────────┤          │        │                   │                                                         ├──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-140247 │          │        │                   │                                                         │ node-tar is a tar archive manipulation library for Node.js.  │
│                                        │                 │          │        │                   │                                                         │ Prior to 8...                                                │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-140247                  │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-23745  │          │        │                   │ 7.5.3                                                   │ node-tar: tar: node-tar: Arbitrary file overwrite and        │
│                                        │                 │          │        │                   │                                                         │ symlink poisoning via unsanitized linkpaths...               │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-23745                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-23950  │          │        │                   │ 7.5.4                                                   │ node-tar: tar: node-tar: Arbitrary file overwrite via        │
│                                        │                 │          │        │                   │                                                         │ Unicode path collision race condition...                     │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-23950                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-24842  │          │        │                   │ 7.5.7                                                   │ node-tar: tar: node-tar: Arbitrary file creation via path    │
│                                        │                 │          │        │                   │                                                         │ traversal bypass in hardlink...                              │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-24842                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-26960  │          │        │                   │ 7.5.8                                                   │ node-tar: node-tar: Arbitrary file read/write via malicious  │
│                                        │                 │          │        │                   │                                                         │ archive hardlink creation                                    │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-26960                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-29786  │          │        │                   │ 7.5.10                                                  │ node-tar: hardlink path traversal via drive-relative         │
│                                        │                 │          │        │                   │                                                         │ linkpath                                                     │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-29786                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-31802  │          │        │                   │ 7.5.11                                                  │ tar: tar: File overwrite via drive-relative symlink          │
│                                        │                 │          │        │                   │                                                         │ traversal                                                    │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-31802                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-59874  │          │        │                   │ 7.5.18                                                  │ tar: Node-tar: Denial of Service via malformed tar archive   │
│                                        │                 │          │        │                   │                                                         │ header                                                       │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-59874                   │
│                                        ├─────────────────┤          │        │                   ├─────────────────────────────────────────────────────────┼──────────────────────────────────────────────────────────────┤
│                                        │ CVE-2026-73566  │          │        │                   │ 7.5.21                                                  │ tar: node-tar: Denial of Service via crafted long-path tar   │
│                                        │                 │          │        │                   │                                                         │ archive                                                      │
│                                        │                 │          │        │                   │                                                         │ https://avd.aquasec.com/nvd/cve-2026-73566                   │
└────────────────────────────────────────┴─────────────────┴──────────┴────────┴───────────────────┴─────────────────────────────────────────────────────────┴──────────────────────────────────────────────────────────────┘

$ docker run --rm -v "$PWD/challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/images:/work" -v c18-trivy-cache:/root/.cache $TRIVY image --input /work/daftar-api.tar --severity CRITICAL --ignore-unfixed --exit-code 1
2026-12-14T11:54:51Z	INFO	[vuln] Vulnerability scanning is enabled
2026-12-14T11:54:51Z	INFO	[secret] Secret scanning is enabled
2026-12-14T11:54:51Z	INFO	[secret] If your scanning is slow, please try '--scanners vuln' to disable secret scanning
2026-12-14T11:54:51Z	INFO	[secret] Please see https://trivy.dev/docs/v0.76/guide/scanner/secret#recommendation for faster secret detection
2026-12-14T11:54:51Z	INFO	Detected OS	family="alpine" version="3.22.2"
2026-12-14T11:54:51Z	INFO	[alpine] Detecting vulnerabilities...	os_version="3.22" repository="3.22" pkg_num=18
2026-12-14T11:54:51Z	INFO	Number of language-specific files	num=1
2026-12-14T11:54:51Z	INFO	[node-pkg] Detecting vulnerabilities...
2026-12-14T11:54:51Z	WARN	Using severities from other vendors for some vulnerabilities. Read https://trivy.dev/docs/v0.76/guide/scanner/vulnerability#severity-selection for details.
2026-12-14T11:54:51Z	INFO	Table result includes only package filenames. Use '--format json' option to get the full path to the package file.

Report Summary

┌──────────────────────────────────────────────────────────────────────────────────┬──────────┬─────────────────┬─────────┐
│                                      Target                                      │   Type   │ Vulnerabilities │ Secrets │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ /work/daftar-api.tar (alpine 3.22.2)                                             │  alpine  │        2        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ opt/yarn-v1.22.22/package.json                                                   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/corepack/package.json                                 │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/balanced-match/package.json  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/brace-expansion/package.json │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/ansi-reg- │ node-pkg │        0        │    -    │
│ ex/package.json                                                                  │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/emoji-re- │ node-pkg │        0        │    -    │
│ gex/package.json                                                                 │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/string-w- │ node-pkg │        0        │    -    │
│ idth/package.json                                                                │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/node_modules/strip-an- │ node-pkg │        0        │    -    │
│ si/package.json                                                                  │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/cliui/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/fs-minipass/package.json     │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@isaacs/string-locale-compare/packa- │ node-pkg │        0        │    -    │
│ ge.json                                                                          │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/agent/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/arborist/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/config/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/fs/package.json              │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/git/package.json             │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/installed-package-contents/- │ node-pkg │        0        │    -    │
│ package.json                                                                     │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/map-workspaces/package.json  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/metavuln-calculator/package- │ node-pkg │        0        │    -    │
│ .json                                                                            │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/name-from-folder/package.js- │ node-pkg │        0        │    -    │
│ on                                                                               │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/node-gyp/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/package-json/package.json    │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/promise-spawn/package.json   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/query/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/redact/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@npmcli/run-script/package.json      │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@pkgjs/parseargs/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/bundle/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/core/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/protobuf-specs/package.js- │ node-pkg │        0        │    -    │
│ on                                                                               │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/sign/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/tuf/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@sigstore/verify/package.json        │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@tufjs/canonical-json/package.json   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@tufjs/models/node_modules/minimatc- │ node-pkg │        0        │    -    │
│ h/package.json                                                                   │          │                 │         │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/@tufjs/models/package.json           │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/abbrev/package.json                  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/agent-base/package.json              │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/ansi-regex/package.json              │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/ansi-styles/package.json             │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/aproba/package.json                  │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/archy/package.json                   │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/balanced-match/package.json          │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/bin-links/package.json               │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/binary-extensions/package.json       │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
│ usr/local/lib/node_modules/npm/node_modules/brace-expansion/package.json         │ node-pkg │        0        │    -    │
├──────────────────────────────────────────────────────────────────────────────────┼──────────┼─────────────────┼─────────┤
[... 353 more lines of this output left out of this file; the full log is in the artifact ...]
====================================
Total: 2 (CRITICAL: 2)

┌────────────┬────────────────┬──────────┬────────┬───────────────────┬───────────────┬──────────────────────────────────────────────────────────┐
│  Library   │ Vulnerability  │ Severity │ Status │ Installed Version │ Fixed Version │                          Title                           │
├────────────┼────────────────┼──────────┼────────┼───────────────────┼───────────────┼──────────────────────────────────────────────────────────┤
│ libcrypto3 │ CVE-2026-31789 │ CRITICAL │ fixed  │ 3.5.4-r0          │ 3.5.6-r0      │ openssl: OpenSSL: Heap buffer overflow on 32-bit systems │
│            │                │          │        │                   │               │ from large X.509 certificate...                          │
│            │                │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-31789               │
├────────────┤                │          │        │                   │               │                                                          │
│ libssl3    │                │          │        │                   │               │                                                          │
│            │                │          │        │                   │               │                                                          │
│            │                │          │        │                   │               │                                                          │
└────────────┴────────────────┴──────────┴────────┴───────────────────┴───────────────┴──────────────────────────────────────────────────────────┘

Node.js (node-pkg)
==================
Total: 2 (CRITICAL: 2)

┌────────────────────────────┬─────────────────┬──────────┬────────┬───────────────────┬───────────────┬─────────────────────────────────────────────────────────────┐
│          Library           │  Vulnerability  │ Severity │ Status │ Installed Version │ Fixed Version │                            Title                            │
├────────────────────────────┼─────────────────┼──────────┼────────┼───────────────────┼───────────────┼─────────────────────────────────────────────────────────────┤
│ cross-spawn (package.json) │ CVE-2026-137199 │ CRITICAL │ fixed  │ 7.0.6             │ 7.1.0, 6.0.7  │ cross-spawn: cross-spawn: Command injection on Windows when │
│                            │                 │          │        │                   │               │ spawning batch files                                        │
│                            │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-137199                 │
├────────────────────────────┼─────────────────┤          │        ├───────────────────┼───────────────┼─────────────────────────────────────────────────────────────┤
│ tar (package.json)         │ CVE-2026-59873  │          │        │ 7.5.1             │ 7.5.19        │ tar: node-tar: Denial of Service via crafted gzip bomb      │
│                            │                 │          │        │                   │               │ https://avd.aquasec.com/nvd/cve-2026-59873                  │
└────────────────────────────┴─────────────────┴──────────┴────────┴───────────────────┴───────────────┴─────────────────────────────────────────────────────────────┘

$ echo $?
1

# Step 11: what the Pod asked for and what the node runs
$ kubectl get pods -n c18 -l app=daftar-api -o 'custom-columns=POD:.metadata.name,ASKED:.spec.containers[0].image,GOT:.status.containerStatuses[0].imageID'
POD                           ASKED              GOT
daftar-api-5d79bddf95-xl74k   daftar-api:1.0.0   docker.io/library/import-2026-12-14@sha256:77441322a98a12667e16d691edfa3f1341626937b2ee0a81272bb8b5957c5b16

# Step 12: run.mjs
$ node challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/run.mjs
context guard: ok (kind-kc-c18)
scanning daftar-api:1.0.0 (the first scan downloads the database into c18-trivy-cache)
scanning daftar-web:1.0.0 (the first scan downloads the database into c18-trivy-cache)
scanner:     ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb
daftar-api:  critical 4  high 72  fixable 76  end of life no
daftar-web:  critical 4  high 72  fixable 76  end of life no
gate (CRITICAL, ignore unfixed, exit code 1): exit 1
running Pod: asked daftar-api:1.0.0   got docker.io/library/import-2026-12-14@sha256:77441322a98a12667e16d691edfa3f1341626937b2ee0a81272bb8b5957c5b16
summary:     challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/scans/summary.json (db updated 2026-12-14T07:10:27.921487845Z)
facts: c18.p1 written (node toolkit/facts.js c18.p1). Now fill in triage.md and .trivyignore.

$ cat challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/scans/summary.json
{
  "scanned_at": "2026-12-14T11:54:52.970Z",
  "trivy": "ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb",
  "db_updated_at": "2026-12-14T07:10:27.921487845Z",
  "images": {
    "daftar-api:1.0.0": {
      "eosl": false,
      "critical": 4,
      "high": 72,
      "fixable": 76,
      "findings": [
        {
          "id": "CVE-2026-137199",
          "pkg": "cross-spawn",
          "severity": "CRITICAL",
          "installed": "7.0.6",
          "fixed": "7.1.0, 6.0.7"
        },
        {
          "id": "CVE-2026-31789",
          "pkg": "libcrypto3",
          "severity": "CRITICAL",
          "installed": "3.5.4-r0",
          "fixed": "3.5.6-r0"
        },
        {
          "id": "CVE-2026-31789",
          "pkg": "libssl3",
          "severity": "CRITICAL",
          "installed": "3.5.4-r0",
          "fixed": "3.5.6-r0"
        },
        {
          "id": "CVE-2026-59873",
          "pkg": "tar",
          "severity": "CRITICAL",
          "installed": "7.5.1",
          "fixed": "7.5.19"
        },
        {
          "id": "CVE-2025-15467",
          "pkg": "libcrypto3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.5-r0"
        },
        {
          "id": "CVE-2025-15467",
          "pkg": "libssl3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.5-r0"
        },
        {
          "id": "CVE-2025-64756",
          "pkg": "glob",
          "severity": "HIGH",
          "installed": "10.4.5",
          "fixed": "11.1.0, 10.5.0"
        },
        {
          "id": "CVE-2025-64756",
          "pkg": "glob",
          "severity": "HIGH",
          "installed": "11.0.3",
          "fixed": "11.1.0, 10.5.0"
        },
        {
          "id": "CVE-2025-69421",
          "pkg": "libcrypto3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.5-r0"
        },
        {
          "id": "CVE-2025-69421",
          "pkg": "libssl3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.5-r0"
        },
        {
          "id": "CVE-2026-102276",
          "pkg": "brace-expansion",
          "severity": "HIGH",
          "installed": "2.0.2",
          "fixed": "5.0.10, 3.0.7, 2.1.5, 1.1.19"
        },
        {
          "id": "CVE-2026-102278",
          "pkg": "brace-expansion",
          "severity": "HIGH",
          "installed": "2.0.2",
          "fixed": "5.0.11, 3.0.8, 2.1.6, 1.1.20"
        },
        {
          "id": "CVE-2026-107494",
          "pkg": "libcrypto3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.10-r0"
        },
        {
          "id": "CVE-2026-107494",
          "pkg": "libssl3",
          "severity": "HIGH",
          "installed": "3.5.4-r0",
          "fixed": "3.5.10-r0"
        },
        {
          "id": "CVE-2026-107891",
          "pkg": "musl",
          "severity": "HIGH",
          "installed": "1.2.5-r10",
          "fixed": "1.2.5-r13"
        },
        {
          "id": "CVE-2026-107891",
          "pkg": "musl-utils",
          "severity": "HIGH",
[... 968 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 13 and 14: triage.md and .trivyignore, from the scan by a fixed rule (see gen-triage.mjs), then the facts
$ node /home/runner/work/Edorax-core/Edorax-core/ci/ref-runs-b3/gen-triage.mjs challenges/challenge-18-security-in-depth/part-1-scan-the-course-images
gen-triage: wrote challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/triage.md and challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/.trivyignore (0 accepted, expiry 2027-02-12)

$ cat challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/triage.md
# Challenge 18 part 1: triage

Scanned on: 2026-12-14 with ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb

Decisions below were made by the reference run's own rule, not by a person: a finding with a fixed version is planned (a rebuild on a newer base), a finding with no fixed version is accepted until its expiry date.

## daftar-api:1.0.0

| Finding | Package | Severity | Decision (fix now, plan, accept) | Reason |
|---|---|---|---|---|
| CVE-2026-137199 | cross-spawn | CRITICAL | plan | fixed in 7.1.0, 6.0.7; installed 7.0.6; rebuild on a newer base |
| CVE-2026-31789 | libcrypto3 | CRITICAL | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-31789 | libssl3 | CRITICAL | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-59873 | tar | CRITICAL | plan | fixed in 7.5.19; installed 7.5.1; rebuild on a newer base |
| CVE-2025-15467 | libcrypto3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-15467 | libssl3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-64756 | glob | HIGH | plan | fixed in 11.1.0, 10.5.0; installed 10.4.5; rebuild on a newer base |
| CVE-2025-64756 | glob | HIGH | plan | fixed in 11.1.0, 10.5.0; installed 11.0.3; rebuild on a newer base |
| CVE-2025-69421 | libcrypto3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-69421 | libssl3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-102276 | brace-expansion | HIGH | plan | fixed in 5.0.10, 3.0.7, 2.1.5, 1.1.19; installed 2.0.2; rebuild on a newer base |
| CVE-2026-102278 | brace-expansion | HIGH | plan | fixed in 5.0.11, 3.0.8, 2.1.6, 1.1.20; installed 2.0.2; rebuild on a newer base |
| CVE-2026-107494 | libcrypto3 | HIGH | plan | fixed in 3.5.10-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-107494 | libssl3 | HIGH | plan | fixed in 3.5.10-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-107891 | musl | HIGH | plan | fixed in 1.2.5-r13; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-107891 | musl-utils | HIGH | plan | fixed in 1.2.5-r13; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-124709 | libcrypto3 | HIGH | plan | fixed in 3.5.9-r2; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-124709 | libssl3 | HIGH | plan | fixed in 3.5.9-r2; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-13149 | brace-expansion | HIGH | plan | fixed in 5.0.7, 1.1.16, 2.1.2; installed 2.0.2; rebuild on a newer base |
| CVE-2026-137197 | cross-spawn | HIGH | plan | fixed in 7.1.1, 6.0.8; installed 7.0.6; rebuild on a newer base |
| CVE-2026-137198 | cross-spawn | HIGH | plan | fixed in 7.1.0, 6.0.7; installed 7.0.6; rebuild on a newer base |
| CVE-2026-140044 | busybox | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140044 | busybox-binsh | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140044 | ssl_client | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140118 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140119 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140229 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140230 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140231 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140234 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140235 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140236 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140238 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140239 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140240 | tar | HIGH | plan | fixed in 8.0.2; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140242 | tar | HIGH | plan | fixed in 7.5.24; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140244 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140246 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140247 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-14257 | brace-expansion | HIGH | plan | fixed in 5.0.8, 3.0.3, 2.1.3, 1.1.17; installed 2.0.2; rebuild on a newer base |
| CVE-2026-14456 | libcrypto3 | HIGH | plan | fixed in 3.5.8-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-14456 | libssl3 | HIGH | plan | fixed in 3.5.8-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-22184 | zlib | HIGH | plan | fixed in 1.3.2-r0; installed 1.3.1-r2; rebuild on a newer base |
| CVE-2026-23745 | tar | HIGH | plan | fixed in 7.5.3; installed 7.5.1; rebuild on a newer base |
| CVE-2026-23950 | tar | HIGH | plan | fixed in 7.5.4; installed 7.5.1; rebuild on a newer base |
| CVE-2026-24842 | tar | HIGH | plan | fixed in 7.5.7; installed 7.5.1; rebuild on a newer base |
| CVE-2026-25547 | @isaacs/brace-expansion | HIGH | plan | fixed in 5.0.1; installed 5.0.0; rebuild on a newer base |
| CVE-2026-26960 | tar | HIGH | plan | fixed in 7.5.8; installed 7.5.1; rebuild on a newer base |
| CVE-2026-26996 | minimatch | HIGH | plan | fixed in 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3; installed 10.0.3; rebuild on a newer base |
| CVE-2026-26996 | minimatch | HIGH | plan | fixed in 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3; installed 9.0.5; rebuild on a newer base |
| CVE-2026-27903 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3; installed 10.0.3; rebuild on a newer base |
| CVE-2026-27903 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3; installed 9.0.5; rebuild on a newer base |
| CVE-2026-27904 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4; installed 10.0.3; rebuild on a newer base |
| CVE-2026-27904 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4; installed 9.0.5; rebuild on a newer base |
| CVE-2026-28387 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28387 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28388 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28388 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28389 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28389 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28390 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28390 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-29786 | tar | HIGH | plan | fixed in 7.5.10; installed 7.5.1; rebuild on a newer base |
| CVE-2026-31802 | tar | HIGH | plan | fixed in 7.5.11; installed 7.5.1; rebuild on a newer base |
| CVE-2026-33671 | picomatch | HIGH | plan | fixed in 4.0.4, 3.0.2, 2.3.2; installed 4.0.3; rebuild on a newer base |
| CVE-2026-40200 | musl | HIGH | plan | fixed in 1.2.5-r12; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-40200 | musl-utils | HIGH | plan | fixed in 1.2.5-r12; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-45447 | libcrypto3 | HIGH | plan | fixed in 3.5.7-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-45447 | libssl3 | HIGH | plan | fixed in 3.5.7-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-48815 | sigstore | HIGH | plan | fixed in 4.1.1; installed 4.0.0; rebuild on a newer base |
| CVE-2026-59874 | tar | HIGH | plan | fixed in 7.5.18; installed 7.5.1; rebuild on a newer base |
| CVE-2026-69152 | brace-expansion | HIGH | plan | fixed in 1.1.18, 2.1.4, 3.0.6, 5.0.9; installed 2.0.2; rebuild on a newer base |
| CVE-2026-69192 | ip-address | HIGH | plan | fixed in 10.3.1; installed 10.0.1; rebuild on a newer base |
| CVE-2026-73566 | tar | HIGH | plan | fixed in 7.5.21; installed 7.5.1; rebuild on a newer base |
| CVE-2026-85091 | zlib | HIGH | plan | fixed in 1.3.2-r1; installed 1.3.1-r2; rebuild on a newer base |
| CVE-2026-9496 | pacote | HIGH | plan | fixed in 21.5.1; installed 21.0.3; rebuild on a newer base |

## daftar-web:1.0.0

| Finding | Package | Severity | Decision (fix now, plan, accept) | Reason |
|---|---|---|---|---|
| CVE-2026-137199 | cross-spawn | CRITICAL | plan | fixed in 7.1.0, 6.0.7; installed 7.0.6; rebuild on a newer base |
| CVE-2026-31789 | libcrypto3 | CRITICAL | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-31789 | libssl3 | CRITICAL | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-59873 | tar | CRITICAL | plan | fixed in 7.5.19; installed 7.5.1; rebuild on a newer base |
| CVE-2025-15467 | libcrypto3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-15467 | libssl3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-64756 | glob | HIGH | plan | fixed in 11.1.0, 10.5.0; installed 10.4.5; rebuild on a newer base |
| CVE-2025-64756 | glob | HIGH | plan | fixed in 11.1.0, 10.5.0; installed 11.0.3; rebuild on a newer base |
| CVE-2025-69421 | libcrypto3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2025-69421 | libssl3 | HIGH | plan | fixed in 3.5.5-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-102276 | brace-expansion | HIGH | plan | fixed in 5.0.10, 3.0.7, 2.1.5, 1.1.19; installed 2.0.2; rebuild on a newer base |
| CVE-2026-102278 | brace-expansion | HIGH | plan | fixed in 5.0.11, 3.0.8, 2.1.6, 1.1.20; installed 2.0.2; rebuild on a newer base |
| CVE-2026-107494 | libcrypto3 | HIGH | plan | fixed in 3.5.10-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-107494 | libssl3 | HIGH | plan | fixed in 3.5.10-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-107891 | musl | HIGH | plan | fixed in 1.2.5-r13; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-107891 | musl-utils | HIGH | plan | fixed in 1.2.5-r13; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-124709 | libcrypto3 | HIGH | plan | fixed in 3.5.9-r2; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-124709 | libssl3 | HIGH | plan | fixed in 3.5.9-r2; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-13149 | brace-expansion | HIGH | plan | fixed in 5.0.7, 1.1.16, 2.1.2; installed 2.0.2; rebuild on a newer base |
| CVE-2026-137197 | cross-spawn | HIGH | plan | fixed in 7.1.1, 6.0.8; installed 7.0.6; rebuild on a newer base |
| CVE-2026-137198 | cross-spawn | HIGH | plan | fixed in 7.1.0, 6.0.7; installed 7.0.6; rebuild on a newer base |
| CVE-2026-140044 | busybox | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140044 | busybox-binsh | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140044 | ssl_client | HIGH | plan | fixed in 1.37.0-r21; installed 1.37.0-r19; rebuild on a newer base |
| CVE-2026-140118 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140119 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140229 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140230 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140231 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140234 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140235 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140236 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140238 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140239 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140240 | tar | HIGH | plan | fixed in 8.0.2; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140242 | tar | HIGH | plan | fixed in 7.5.24; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140244 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140246 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-140247 | tar | HIGH | plan | fixed in 8.0.0; installed 7.5.1; rebuild on a newer base |
| CVE-2026-14257 | brace-expansion | HIGH | plan | fixed in 5.0.8, 3.0.3, 2.1.3, 1.1.17; installed 2.0.2; rebuild on a newer base |
| CVE-2026-14456 | libcrypto3 | HIGH | plan | fixed in 3.5.8-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-14456 | libssl3 | HIGH | plan | fixed in 3.5.8-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-22184 | zlib | HIGH | plan | fixed in 1.3.2-r0; installed 1.3.1-r2; rebuild on a newer base |
| CVE-2026-23745 | tar | HIGH | plan | fixed in 7.5.3; installed 7.5.1; rebuild on a newer base |
| CVE-2026-23950 | tar | HIGH | plan | fixed in 7.5.4; installed 7.5.1; rebuild on a newer base |
| CVE-2026-24842 | tar | HIGH | plan | fixed in 7.5.7; installed 7.5.1; rebuild on a newer base |
| CVE-2026-25547 | @isaacs/brace-expansion | HIGH | plan | fixed in 5.0.1; installed 5.0.0; rebuild on a newer base |
| CVE-2026-26960 | tar | HIGH | plan | fixed in 7.5.8; installed 7.5.1; rebuild on a newer base |
| CVE-2026-26996 | minimatch | HIGH | plan | fixed in 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3; installed 10.0.3; rebuild on a newer base |
| CVE-2026-26996 | minimatch | HIGH | plan | fixed in 10.2.1, 9.0.6, 8.0.5, 7.4.7, 6.2.1, 5.1.7, 4.2.4, 3.1.3; installed 9.0.5; rebuild on a newer base |
| CVE-2026-27903 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3; installed 10.0.3; rebuild on a newer base |
| CVE-2026-27903 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.3; installed 9.0.5; rebuild on a newer base |
| CVE-2026-27904 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4; installed 10.0.3; rebuild on a newer base |
| CVE-2026-27904 | minimatch | HIGH | plan | fixed in 10.2.3, 9.0.7, 8.0.6, 7.4.8, 6.2.2, 5.1.8, 4.2.5, 3.1.4; installed 9.0.5; rebuild on a newer base |
| CVE-2026-28387 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28387 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28388 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28388 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28389 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28389 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28390 | libcrypto3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-28390 | libssl3 | HIGH | plan | fixed in 3.5.6-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-29786 | tar | HIGH | plan | fixed in 7.5.10; installed 7.5.1; rebuild on a newer base |
| CVE-2026-31802 | tar | HIGH | plan | fixed in 7.5.11; installed 7.5.1; rebuild on a newer base |
| CVE-2026-33671 | picomatch | HIGH | plan | fixed in 4.0.4, 3.0.2, 2.3.2; installed 4.0.3; rebuild on a newer base |
| CVE-2026-40200 | musl | HIGH | plan | fixed in 1.2.5-r12; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-40200 | musl-utils | HIGH | plan | fixed in 1.2.5-r12; installed 1.2.5-r10; rebuild on a newer base |
| CVE-2026-45447 | libcrypto3 | HIGH | plan | fixed in 3.5.7-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-45447 | libssl3 | HIGH | plan | fixed in 3.5.7-r0; installed 3.5.4-r0; rebuild on a newer base |
| CVE-2026-48815 | sigstore | HIGH | plan | fixed in 4.1.1; installed 4.0.0; rebuild on a newer base |
| CVE-2026-59874 | tar | HIGH | plan | fixed in 7.5.18; installed 7.5.1; rebuild on a newer base |
| CVE-2026-69152 | brace-expansion | HIGH | plan | fixed in 1.1.18, 2.1.4, 3.0.6, 5.0.9; installed 2.0.2; rebuild on a newer base |
| CVE-2026-69192 | ip-address | HIGH | plan | fixed in 10.3.1; installed 10.0.1; rebuild on a newer base |
| CVE-2026-73566 | tar | HIGH | plan | fixed in 7.5.21; installed 7.5.1; rebuild on a newer base |
| CVE-2026-85091 | zlib | HIGH | plan | fixed in 1.3.2-r1; installed 1.3.1-r2; rebuild on a newer base |
| CVE-2026-9496 | pacote | HIGH | plan | fixed in 21.5.1; installed 21.0.3; rebuild on a newer base |

Running imageID: docker.io/library/import-2026-12-14@sha256:77441322a98a12667e16d691edfa3f1341626937b2ee0a81272bb8b5957c5b16

$ cat challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/.trivyignore
# Nothing accepted: no finding without a fix in this scan.

$ node toolkit/facts.js c18.p1
c18.p1.daftar_api_critical = 4
c18.p1.daftar_api_eosl     = false
c18.p1.daftar_api_fixable  = 76
c18.p1.daftar_api_high     = 72
c18.p1.daftar_web_critical = 4
c18.p1.daftar_web_eosl     = false
c18.p1.daftar_web_fixable  = 76
c18.p1.daftar_web_high     = 72
c18.p1.gate_exit_code      = 1
c18.p1.image_asked         = "daftar-api:1.0.0"
c18.p1.image_id            = "docker.io/library/import-2026-12-14@sha256:77441322a98a12667e16d691edfa3f1341626937b2ee0a81272bb8b5957c5b16"
c18.p1.trivy_ref           = "ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb"

# Step 15: the test
$ node --test challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/test.mjs
✔ files: triage.md has no blanks left (1.504939ms)
✔ files: triage.md decides every finding of both images (3.399608ms)
✔ files: triage.md names the running imageID (0.691732ms)
✔ files: .trivyignore gives every accepted finding a reason comment and an exp: date (0.433339ms)
✔ files: every finding you accept in triage.md is in .trivyignore (0.874202ms)
✔ files: .gitignore keeps the saved images out of git (0.303346ms)
✔ files: the scanner is pinned by digest, not by tag alone (0.359922ms)
✔ files: summarize() counts HIGH and CRITICAL, fixable and end of life (8.153763ms)
✔ files: summarize() reads EOSL only when it is true, and an empty report (0.358319ms)
✔ files: the triage and ignore readers (0.922312ms)
✔ facts: the c18.p1 facts exist with the right types (0.489744ms)
✔ facts: c18.p1.trivy_ref is the pinned scanner (0.171099ms)
✔ facts: scans/summary.json matches the facts (0.710887ms)
✔ facts: triage.md has a row for every finding in the summary (1.088763ms)
✔ facts: Running imageID in triage.md is c18.p1.image_id (1.458814ms)
✔ facts: .trivyignore lists only scanned ids, each expiring within 90 days of the scan (0.500945ms)
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 143.977015

# Steps 16 and 17: commit
$ git add challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/triage.md challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/.trivyignore challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/scans/summary.json facts.json && git commit -m "Challenge 18 part 1: scan and triage the course images"
[main 24239f9] Challenge 18 part 1: scan and triage the course images
 4 files changed, 1268 insertions(+), 7 deletions(-)
 create mode 100644 challenges/challenge-18-security-in-depth/part-1-scan-the-course-images/scans/summary.json
 create mode 100644 facts.json
```
