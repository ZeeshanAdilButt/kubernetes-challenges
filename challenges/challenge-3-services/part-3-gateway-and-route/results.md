# Challenge 3, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49254253470 of the workflow k8s-ref-runs on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none for this part (the DNS problem of part 1 is not in this part).

Key numbers: bundle version Gateway API v1.6.1; the Gateway with class cloud-provider-kind was Programmed in about 26 s at address 172.18.0.3; the route first answered **500** (BackendNotFound), then **200** from daftar-api after the backend name fix; **1** distinct Pod answered 20 requests. The test passes (3 of 3).

```text
Part 3: one door, a Gateway and an HTTPRoute
==================================================================

# Remove the node label that keeps load balancers away, then start cloud-provider-kind (second terminal)
$ kubectl --context kind-kc-c3 label node kc-c3-control-plane node.kubernetes.io/exclude-from-external-load-balancers-
label "node.kubernetes.io/exclude-from-external-load-balancers" not found.
node/kc-c3-control-plane not labeled

$ sudo cloud-provider-kind   (in the background, log kept)
# Step 1: the test fails on purpose
$ node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs
✖ the Gateway uses the class cloud-provider-kind and listens on HTTP port 80 (1.158118ms)
✖ the route attaches to the Gateway and sends / to daftar-api port 80 (0.176738ms)
✖ the facts show a Programmed Gateway, a resolved route and the 500 of a missing backend (0.14488ms)
ℹ tests 3
ℹ suites 0
ℹ pass 0
ℹ fail 3
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 85.848833

✖ failing tests:

test at challenges/challenge-3-services/part-3-gateway-and-route/test.mjs:17:1
✖ the Gateway uses the class cloud-provider-kind and listens on HTTP port 80 (1.158118ms)
  AssertionError [ERR_ASSERTION]: the class example has no controller on this cluster; kubectl get gatewayclass lists the one to use
  + actual - expected
  
  + 'example'
  - 'cloud-provider-kind'
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'example',
    expected: 'cloud-provider-kind',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-3-services/part-3-gateway-and-route/test.mjs:24:1
✖ the route attaches to the Gateway and sends / to daftar-api port 80 (0.176738ms)
  AssertionError [ERR_ASSERTION]: the route names daftar-api-svc; the Service is called daftar-api
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-3-services/part-3-gateway-and-route/test.mjs:33:1
✖ the facts show a Programmed Gateway, a resolved route and the 500 of a missing backend (0.14488ms)
  AssertionError [ERR_ASSERTION]: no c3.p3 facts yet: run node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: false,
    expected: true,
    operator: '==',
    diff: 'simple'
  }
(exit 1)

# Step 2: both CRDs exist
$ kubectl get crd gateways.gateway.networking.k8s.io httproutes.gateway.networking.k8s.io
NAME                                   SCOPE        VERSIONS              CREATED AT
gateways.gateway.networking.k8s.io     Namespaced   v1(storage),v1beta1   2026-12-14T09:29:03Z
httproutes.gateway.networking.k8s.io   Namespaced   v1(storage),v1beta1   2026-12-14T09:29:03Z

# Step 3: the GatewayClass, ACCEPTED True
$ kubectl get gatewayclass
NAME                  CONTROLLER                            ACCEPTED   AGE
cloud-provider-kind   kind.sigs.k8s.io/gateway-controller   True       0s

# Step 4: apply the starter Gateway and HTTPRoute
$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
gateway.gateway.networking.k8s.io/kapra-gateway created

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
httproute.gateway.networking.k8s.io/api-route created

# Step 5: PROGRAMMED stays Unknown (class example); fix the class and apply again
$ kubectl get gateway -n kapra
NAME            CLASS     ADDRESS   PROGRAMMED   AGE
kapra-gateway   example             Unknown      15s

$ cp challenges/challenge-3-services/part-3-gateway-and-route/reference/gateway.yaml challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
diff --git a/challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml b/challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
index 3649b69..9559cf4 100644
--- a/challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
+++ b/challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
@@ -1,11 +1,10 @@
-# Copied by a teammate from a tutorial.
 apiVersion: gateway.networking.k8s.io/v1
 kind: Gateway
 metadata:
   name: kapra-gateway
   namespace: kapra
 spec:
-  gatewayClassName: example
+  gatewayClassName: cloud-provider-kind
   listeners:
     - name: http
       protocol: HTTP

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml
gateway.gateway.networking.k8s.io/kapra-gateway configured

$ kubectl --context kind-kc-c3 wait --for=condition=Programmed gateway/kapra-gateway -n kapra --timeout=300s
gateway.gateway.networking.k8s.io/kapra-gateway condition met

$ kubectl get gateway -n kapra
NAME            CLASS                 ADDRESS      PROGRAMMED   AGE
kapra-gateway   cloud-provider-kind   172.18.0.3   True         22s

Gateway address: 172.18.0.3

# Step 6: ResolvedRefs False, BackendNotFound
$ kubectl describe httproute api-route -n kapra
Name:         api-route
Namespace:    kapra
Labels:       <none>
Annotations:  <none>
API Version:  gateway.networking.k8s.io/v1
Kind:         HTTPRoute
Metadata:
  Creation Timestamp:  2026-12-14T09:29:06Z
  Generation:          1
  Resource Version:    981
  UID:                 49ca7667-a44a-4dbe-af69-55d5e14d15e8
Spec:
  Parent Refs:
    Group:  gateway.networking.k8s.io
    Kind:   Gateway
    Name:   kapra-gateway
  Rules:
    Backend Refs:
      Group:   
      Kind:    Service
      Name:    daftar-api-svc
      Port:    80
      Weight:  1
    Matches:
      Path:
        Type:   PathPrefix
        Value:  /
Status:
  Parents:
    Conditions:
      Last Transition Time:  2026-12-14T09:29:21Z
      Message:               Route is accepted.
      Observed Generation:   1
      Reason:                Accepted
      Status:                True
      Type:                  Accepted
      Last Transition Time:  2026-12-14T09:29:21Z
      Message:               backend not found
      Observed Generation:   1
      Reason:                BackendNotFound
      Status:                False
      Type:                  ResolvedRefs
    Controller Name:         kind.sigs.k8s.io/gateway-controller
    Parent Ref:
      Group:  gateway.networking.k8s.io
      Kind:   Gateway
      Name:   kapra-gateway
Events:       <none>

# Step 7: 500 before the backend fix, then fix the name and apply again
$ curl -s -o /dev/null -w '%{http_code}' http://172.18.0.3/
500

$ cp challenges/challenge-3-services/part-3-gateway-and-route/reference/route.yaml challenges/challenge-3-services/part-3-gateway-and-route/route.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
diff --git a/challenges/challenge-3-services/part-3-gateway-and-route/route.yaml b/challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
index fac6347..1577bfc 100644
--- a/challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
+++ b/challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
@@ -1,4 +1,3 @@
-# Copied by a teammate from a tutorial.
 apiVersion: gateway.networking.k8s.io/v1
 kind: HTTPRoute
 metadata:
@@ -13,5 +12,5 @@ spec:
             type: PathPrefix
             value: /
       backendRefs:
-        - name: daftar-api-svc
+        - name: daftar-api
           port: 80

$ kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/route.yaml
httproute.gateway.networking.k8s.io/api-route configured

$ curl -s -o /dev/null -w '%{http_code}' http://172.18.0.3/
200

# Step 8: call the Gateway (Linux: the address is reachable directly)
$ curl http://172.18.0.3/
  % Total    % Received % Xferd  Average Speed   Time    Time     Time  Current
                                 Dload  Upload   Total   Spent    Left  Speed
  0     0    0     0    0     0      0      0 --:--:-- --:--:-- --:--:--     0100    93  100    93    0     0  87901      0 --:--:-- --:--:-- --:--:-- 93000
{"app":"daftar-api","version":"1.0.0","hostname":"daftar-api-8f56f95cf-r25h8","requests":14}

$ docker ps --filter name=kindccm-gw --format '{{.Names}} {{.Ports}}'
kindccm-gw-8c4ae811e2ef 0.0.0.0:32768->10000/tcp, [::]:32768->10000/tcp

$ git add -A challenges/challenge-3-services/part-3-gateway-and-route && git commit -m "Challenge 3 part 3: use the cloud-provider-kind class and the daftar-api backend"
[main d206b82] Challenge 3 part 3: use the cloud-provider-kind class and the daftar-api backend
 4 files changed, 2 insertions(+), 31 deletions(-)
 delete mode 100644 challenges/challenge-3-services/part-3-gateway-and-route/reference/gateway.yaml
 delete mode 100644 challenges/challenge-3-services/part-3-gateway-and-route/reference/route.yaml

# Step 9: run.mjs
$ node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs
context guard: ok (kind-kc-c3)
Gateway API CRDs: bundle version v1.6.1
gateway kapra-gateway programmed: yes
route api-route: Accepted True, ResolvedRefs True
calling the Gateway at http://172.18.0.3:80 (address)
GET / through the Gateway: 200, app daftar-api; 1 different api Pods answered 20 requests
a rule whose backend does not exist answers: 500
wrote 9 facts to facts.json (c3.p3.*)

# Step 10: the test passes
$ node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs
✔ the Gateway uses the class cloud-provider-kind and listens on HTTP port 80 (0.791012ms)
✔ the route attaches to the Gateway and sends / to daftar-api port 80 (0.210572ms)
✔ the facts show a Programmed Gateway, a resolved route and the 500 of a missing backend (0.159ms)
ℹ tests 3
ℹ suites 0
ℹ pass 3
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 84.693695

==================================================================
```
