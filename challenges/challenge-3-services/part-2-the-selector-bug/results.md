# Challenge 3, part 2: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none for this part (the DNS problem of part 1 is not in this part).

Key numbers: with the teammate's selector (tier=backend) the Service has **0** endpoints and a request from a Pod fails with Connection refused; after removing tier: backend it has **2** endpoints and the request works. The test passes (2 of 2).

```text
Part 2: the Service that finds nothing
==================================================================

# Step 1: the test fails on purpose
$ node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs
✖ every selector label is in the api Pod template (3.005235ms)
✖ after the fix the Service has 2 endpoints and the request works (0.144528ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 74.934578

✖ failing tests:

test at challenges/challenge-3-services/part-2-the-selector-bug/test.mjs:17:1
✖ every selector label is in the api Pod template (3.005235ms)
  AssertionError [ERR_ASSERTION]: the selector asks for tier=backend, and the Pod template has no such label (part-1-service-and-dns/api-deployment.yaml)
  + actual - expected
  
  + [
  +   'tier=backend'
  + ]
  - []
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'tier=backend' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-3-services/part-2-the-selector-bug/test.mjs:30:1
✖ after the fix the Service has 2 endpoints and the request works (0.144528ms)
  AssertionError [ERR_ASSERTION]: no c3.p2 facts yet: run node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

# Step 2: replace the api's Service with the teammate's version (selector has tier: backend)
$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
service/daftar-api configured

# Step 3: run.mjs: one request from a throwaway Pod fails
$ node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs
context guard: ok (kind-kc-c3)
endpoints: 0
selector labels no Pod has: tier
request from a Pod in kapra: failed: wget: can't connect to remote host (10.96.88.26): Connection refused
wrote 5 facts to facts.json (c3.p2.*)

# Step 4: no address
$ kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS     ENDPOINTS   AGE
daftar-api-srdcn   IPv4          <unset>   <unset>     45s

# Step 5: the Service's selector
$ kubectl get service daftar-api -n kapra -o wide
NAME         TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)   AGE   SELECTOR
daftar-api   ClusterIP   10.96.88.26   <none>        80/TCP    45s   app=daftar-api,tier=backend

# Step 6: no api Pod has tier=backend
$ kubectl get pods -n kapra --show-labels
NAME                         READY   STATUS        RESTARTS   AGE   LABELS
daftar-api-8f56f95cf-cknjr   1/1     Running       0          45s   app=daftar-api,pod-template-hash=8f56f95cf
daftar-api-8f56f95cf-r25h8   1/1     Running       0          18s   app=daftar-api,pod-template-hash=8f56f95cf
postgres-5945c66bf8-9cgkc    1/1     Running       0          45s   app=postgres,pod-template-hash=5945c66bf8
web-test-mbnet               0/1     Terminating   0          3s    kc.challenge=3

# Step 7: fix the file (remove tier: backend from the selector) and apply it again
$ cp -R challenges/challenge-3-services/part-2-the-selector-bug/reference/. challenges/challenge-3-services/part-2-the-selector-bug/ && rm -rf challenges/challenge-3-services/part-2-the-selector-bug/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
diff --git a/challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml b/challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
index cf28c3d..3d0ac74 100644
--- a/challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
+++ b/challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
@@ -1,5 +1,3 @@
-# Tidied by a teammate (a made-up story): "added tier: backend to the selector, so it is
-# clear which tier this Service is for".
 apiVersion: v1
 kind: Service
 metadata:
@@ -8,7 +6,6 @@ metadata:
 spec:
   selector:
     app: daftar-api
-    tier: backend
   ports:
     - name: http
       port: 80

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml
service/daftar-api configured

$ kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS                AGE
daftar-api-srdcn   IPv4          8080    10.244.0.7,10.244.0.13   45s

# Step 8: run.mjs: the request works
$ node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs
context guard: ok (kind-kc-c3)
endpoints: 2
selector labels no Pod has: none
request from a Pod in kapra: ok
wrote 2 facts to facts.json (c3.p2.*)

# Step 9: the test passes
$ node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs
✔ every selector label is in the api Pod template (2.41078ms)
✔ after the fix the Service has 2 endpoints and the request works (0.125202ms)
ℹ tests 2
ℹ suites 0
ℹ pass 2
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 77.78506

$ git add -A challenges/challenge-3-services/part-2-the-selector-bug && git commit -m "Challenge 3 part 2: remove tier: backend from the Service selector, the smaller change"
[main 051ec54] Challenge 3 part 2: remove tier: backend from the Service selector, the smaller change
 2 files changed, 15 deletions(-)
 delete mode 100644 challenges/challenge-3-services/part-2-the-selector-bug/reference/api-service.yaml

==================================================================
```
