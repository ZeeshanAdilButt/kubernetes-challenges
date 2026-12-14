# Challenge 3, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used (see challenge-bugs.md): the unpatched part 1 test FAILS, only on `postgres from kapra should resolve`. `run.mjs` counts a lookup as good only when `nslookup` exits 0, and busybox 1.37.0 exits 1 when any search-domain candidate is NXDOMAIN, even though the answer for `postgres.kapra.svc.cluster.local` is printed (challenge bug 1). The test passes (4 of 4) only with the proposed one-line change to `run.mjs` (`return r.output.includes(pgIp);`), which the run applied to a copy at the end and ran as a diagnostic (the second block below). That change is now in the course's `run.mjs` (2026-12-14), so this part passes as written. The facts.json next to this file is from that patched run.

Key numbers: 2 api endpoints and 1 postgres endpoint; the cluster IP stays when a Pod is replaced and the Pod IP changes; the EndpointSlice updated after **1.01 s** (median of 3; trials 0.76, 10.79 and 1.01 s, the 10.79 s one is a slow shared runner) in the final run, 1.59 s in the patched run; GET /items through the port-forward answered **200**; DNS: same namespace short yes (with the fix), other namespace short no, other namespace full yes.

Without the fix, the part 1 run in the order of the README:

```text
Part 1: a Service for each, and DNS
==================================================================

# Step 1: the test fails on purpose: the Service files are empty
$ node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs
✖ api-service.yaml selects the api Pods on port 80 (1.934632ms)
✖ postgres-service.yaml is called postgres and listens on 5432 (0.381116ms)
✔ DB_URL still names the host postgres (0.536309ms)
✖ the facts show endpoints, a kept cluster IP, DNS and GET /items (0.170894ms)
ℹ tests 4
ℹ suites 0
ℹ pass 1
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 80.376642

✖ failing tests:

test at challenges/challenge-3-services/part-1-service-and-dns/test.mjs:36:1
✖ api-service.yaml selects the api Pods on port 80 (1.934632ms)
  AssertionError [ERR_ASSERTION]: api-service.yaml has an empty spec: the selector and ports are missing
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-3-services/part-1-service-and-dns/test.mjs:45:1
✖ postgres-service.yaml is called postgres and listens on 5432 (0.381116ms)
  AssertionError [ERR_ASSERTION]: postgres-service.yaml has an empty spec: the selector and ports are missing
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-3-services/part-1-service-and-dns/test.mjs:61:1
✖ the facts show endpoints, a kept cluster IP, DNS and GET /items (0.170894ms)
  AssertionError [ERR_ASSERTION]: no c3.p1 facts yet: run node challenges/challenge-3-services/part-1-service-and-dns/run.mjs first
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

# Step 2: the namespace kapra and its LimitRange
$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/namespace.yaml
namespace/kapra created
limitrange/kc-defaults created

# Step 3: one database Pod and two api Pods
$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/postgres.yaml
deployment.apps/postgres created

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/api-deployment.yaml
deployment.apps/daftar-api created

# Step 4: write both Service files, then apply them
$ cp -R challenges/challenge-3-services/part-1-service-and-dns/reference/. challenges/challenge-3-services/part-1-service-and-dns/ && rm -rf challenges/challenge-3-services/part-1-service-and-dns/reference   (the reference fix, laid over its parent)

$ git diff -- challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml
diff --git a/challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml b/challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml
index 2332f33..3d0ac74 100644
--- a/challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml
+++ b/challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml
@@ -3,5 +3,10 @@ kind: Service
 metadata:
   name: daftar-api
   namespace: kapra
-# selector and ports go here
-spec: {}
+spec:
+  selector:
+    app: daftar-api
+  ports:
+    - name: http
+      port: 80
+      targetPort: http
diff --git a/challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml b/challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml
index 375343c..44c5bbc 100644
--- a/challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml
+++ b/challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml
@@ -3,5 +3,10 @@ kind: Service
 metadata:
   name: postgres
   namespace: kapra
-# selector and ports go here
-spec: {}
+spec:
+  selector:
+    app: postgres
+  ports:
+    - name: postgres
+      port: 5432
+      targetPort: postgres

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-1-service-and-dns/api-service.yaml -f challenges/challenge-3-services/part-1-service-and-dns/postgres-service.yaml
service/daftar-api created
service/postgres created

$ kubectl --context kind-kc-c3 wait --for=condition=Available deployment/postgres deployment/daftar-api -n kapra --timeout=300s
deployment.apps/postgres condition met
deployment.apps/daftar-api condition met

# Step 5: a cluster IP for each
$ kubectl get service -n kapra
NAME         TYPE        CLUSTER-IP    EXTERNAL-IP   PORT(S)    AGE
daftar-api   ClusterIP   10.96.88.26   <none>        80/TCP     10s
postgres     ClusterIP   10.96.56.33   <none>        5432/TCP   10s

# Step 6: two Pod addresses on port 8080
$ kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api
NAME               ADDRESSTYPE   PORTS   ENDPOINTS               AGE
daftar-api-srdcn   IPv4          8080    10.244.0.6,10.244.0.7   10s

# Step 7: the three lookups (-i without -t: the runner has no terminal)
$ kubectl --context kind-kc-c3 run dns-test -n kapra --rm -i --restart=Never --image=busybox:1.37.0 -- nslookup postgres < /dev/null
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

Name:	postgres.kapra.svc.cluster.local
Address: 10.96.56.33

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/dns-test, falling back to streaming logs: Internal error occurred: Internal error occurred: error attaching to container: failed to load task: context deadline exceeded
pod "dns-test" deleted from kapra namespace
pod kapra/dns-test terminated (Error)
(exit 1)

$ kubectl --context kind-kc-c3 run dns-test --rm -i --restart=Never --image=busybox:1.37.0 -- nslookup postgres < /dev/null
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.default.svc.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.default.svc.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/dns-test, falling back to streaming logs: Internal error occurred: Internal error occurred: error attaching to container: failed to load task: no running task found: task bca0cbe444b978d0fd22286f73d30408c86614cb892ecddf0170496a773d9ac0 not found
Server:		10.96.0.10
Address:	10.96.0.10:53

** server can't find postgres.default.svc.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.default.svc.cluster.local: NXDOMAIN

** server can't find postgres.svc.cluster.local: NXDOMAIN

** server can't find postgres.cluster.local: NXDOMAIN

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

** server can't find postgres.3bpb15tmsvjermwi4mh4rre5ig.gx.internal.cloudapp.net: NXDOMAIN

pod "dns-test" deleted from default namespace
pod default/dns-test terminated (Error)
(exit 1)

$ kubectl --context kind-kc-c3 run dns-test --rm -i --restart=Never --image=busybox:1.37.0 -- nslookup postgres.kapra.svc.cluster.local < /dev/null
Server:		10.96.0.10
Address:	10.96.0.10:53

Name:	postgres.kapra.svc.cluster.local
Address: 10.96.56.33

All commands and output from this session will be recorded in container logs, including credentials and sensitive information passed through the command prompt.
If you don't see a command prompt, try pressing enter.
warning: couldn't attach to pod/dns-test, falling back to streaming logs: unable to upgrade connection: container dns-test not found in pod dns-test_default
Server:		10.96.0.10
Address:	10.96.0.10:53

Name:	postgres.kapra.svc.cluster.local
Address: 10.96.56.33

pod "dns-test" deleted from default namespace

# Step 8: the Pod addresses are not the Service addresses
$ kubectl get pods -n kapra -o wide
NAME                         READY   STATUS    RESTARTS   AGE   IP           NODE                  NOMINATED NODE   READINESS GATES
daftar-api-8f56f95cf-95sg2   1/1     Running   0          21s   10.244.0.6   kc-c3-control-plane   <none>           <none>
daftar-api-8f56f95cf-cknjr   1/1     Running   0          21s   10.244.0.7   kc-c3-control-plane   <none>           <none>
postgres-5945c66bf8-9cgkc    1/1     Running   0          21s   10.244.0.5   kc-c3-control-plane   <none>           <none>

# Step 9: run.mjs (about three minutes)
$ node challenges/challenge-3-services/part-1-service-and-dns/run.mjs
context guard: ok (kind-kc-c3)
api endpoints: 2   postgres endpoints: 1
  trial 1: deleted daftar-api-8f56f95cf-95sg2 (10.244.0.6), slice updated after 1.07 s
  trial 2: deleted daftar-api-8f56f95cf-2m72z (10.244.0.11), slice updated after 1.61 s
  trial 3: deleted daftar-api-8f56f95cf-8g8lf (10.244.0.12), slice updated after 1.86 s
deleted an api Pod 3 times: cluster IP kept yes, Pod IP changed yes
endpoint update (median of 3): 1.61 s
dns: same namespace short no, other namespace short no, other namespace full yes
GET /items through port-forward: 200
wrote 10 facts to facts.json (c3.p1.*)

# Step 10: the test passes
$ node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs
✔ api-service.yaml selects the api Pods on port 80 (2.546485ms)
✔ postgres-service.yaml is called postgres and listens on 5432 (0.918714ms)
✔ DB_URL still names the host postgres (0.400895ms)
✖ the facts show endpoints, a kept cluster IP, DNS and GET /items (0.762227ms)
ℹ tests 4
ℹ suites 0
ℹ pass 3
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 83.832044

✖ failing tests:

test at challenges/challenge-3-services/part-1-service-and-dns/test.mjs:61:1
✖ the facts show endpoints, a kept cluster IP, DNS and GET /items (0.762227ms)
  AssertionError [ERR_ASSERTION]: postgres from kapra should resolve
  
  false !== true
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

$ git add -A challenges/challenge-3-services/part-1-service-and-dns && git commit -m "Challenge 3 part 1: Services for the api and Postgres"
[main 71be7cd] Challenge 3 part 1: Services for the api and Postgres
 4 files changed, 14 insertions(+), 28 deletions(-)
 delete mode 100644 challenges/challenge-3-services/part-1-service-and-dns/reference/api-service.yaml
 delete mode 100644 challenges/challenge-3-services/part-1-service-and-dns/reference/postgres-service.yaml

==================================================================
```

With the one-line fix to a copy of run.mjs (the diagnostic at the end of the run):

```text
# Diagnostic: part 1 run.mjs with the lookup judged by its answer, not by the exit code of nslookup
# (the facts.json below comes from this patched copy; the part 1 test result above is the unpatched one)
$ diff challenges/challenge-3-services/part-1-service-and-dns/run.mjs challenges/challenge-3-services/part-1-service-and-dns/run.verify.mjs
80c80
<   return r.code === 0 && r.output.includes(pgIp);
---
>   return r.output.includes(pgIp);
(exit 1)

$ node challenges/challenge-3-services/part-1-service-and-dns/run.verify.mjs
context guard: ok (kind-kc-c3)
api endpoints: 2   postgres endpoints: 1
  trial 1: deleted daftar-api-8f56f95cf-bxcvp (10.244.0.21), slice updated after 10.76 s
  trial 2: deleted daftar-api-8f56f95cf-r25h8 (10.244.0.13), slice updated after 1.59 s
  trial 3: deleted daftar-api-8f56f95cf-hcxfj (10.244.0.27), slice updated after 1.04 s
deleted an api Pod 3 times: cluster IP kept yes, Pod IP changed yes
endpoint update (median of 3): 1.59 s
dns: same namespace short yes, other namespace short no, other namespace full yes
GET /items through port-forward: 200
wrote 10 facts to facts.json (c3.p1.*)

$ node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs
✔ api-service.yaml selects the api Pods on port 80 (2.512509ms)
✔ postgres-service.yaml is called postgres and listens on 5432 (0.922863ms)
✔ DB_URL still names the host postgres (0.376529ms)
✔ the facts show endpoints, a kept cluster IP, DNS and GET /items (1.110165ms)
ℹ tests 4
ℹ suites 0
ℹ pass 4
```
