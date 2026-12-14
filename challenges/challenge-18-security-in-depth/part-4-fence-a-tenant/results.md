# Challenge 18, part 4: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. The starter binding (built-in `admin`) was applied first and showed the hole (dana could delete network policies and create role bindings); then the reference `tenant.yaml`, `quota.yaml` and `policies.yaml` were laid over the starter and the old binding was deleted first, as the README says.

Update 2026-12-14: No fix was proposed for this part.

Key numbers: dana can create Deployments (yes) and cannot delete network policies, update resource quotas, create role bindings, list Pods or read Secrets in tenant-a (all no); the namespace enforces `restricted` and refuses the privileged Pod; the quota is requests 2 CPU and 2Gi, limits 4 CPU and 4Gi, 10 Pods; the LimitRange default CPU is 500m; the probe from tenant-a is **blocked** (exit 2) and from tenant-b **allowed**. The test passes (14 of 14).

```text
Part 4: fence a tenant
============================================================


# Step 2: the test fails on the starter
$ node --test challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs
✖ files: tenant.yaml binds a narrow Role, not admin (3.868344ms)
✖ files: the Role tenant-b-developer cannot touch the fence (1.809885ms)
✖ files: the namespace enforces the restricted level (0.923397ms)
✖ files: quota.yaml holds the quota and a LimitRange that fits inside it (0.351879ms)
✖ files: policies.yaml denies ingress and allows the same namespace (0.2624ms)
✔ files: the given workload and privileged Pod (1.668601ms)
✔ files: parseCanI reads yes and no, and refuses anything else (0.791871ms)
✔ files: the probe Pod meets restricted and the log reader (1.55063ms)
✖ facts: the tenant can work but cannot touch its fence or its neighbour (0.561931ms)
✖ facts: Pod Security refuses the privileged Pod (0.460411ms)
✖ facts: the quota holds the five values (0.359863ms)
✖ facts: the network fence blocks tenant-a and allows tenant-b (0.395219ms)
✖ cluster: RoleBinding tenant-b-devs points at Role/tenant-b-developer (177.738217ms)
✖ cluster: both NetworkPolicies exist in tenant-b (176.591782ms)
ℹ tests 14
ℹ suites 0
ℹ pass 3
ℹ fail 11
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 494.017618

✖ failing tests:

test at challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:56:1
✖ files: tenant.yaml binds a narrow Role, not admin (3.868344ms)
  AssertionError [ERR_ASSERTION]: the tenant can delete its own network policy: replace admin with a narrow Role
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:60:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'admin',
    expected: 'admin',
    operator: 'notStrictEqual',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:65:1
✖ files: the Role tenant-b-developer cannot touch the fence (1.809885ms)
  AssertionError [ERR_ASSERTION]: write a Role tenant-b-developer in tenant-b (chapter 18.4's agency-developer)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:67:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: '==',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:80:1
✖ files: the namespace enforces the restricted level (0.923397ms)
  AssertionError [ERR_ASSERTION]: label the Namespace tenant-b with pod-security.kubernetes.io/enforce: restricted
  + actual - expected
  
  + undefined
  - 'restricted'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:83:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 'restricted',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:86:1
✖ files: quota.yaml holds the quota and a LimitRange that fits inside it (0.351879ms)
  AssertionError [ERR_ASSERTION]: quota.yaml still holds only the starter comment: write its objects (chapter 18.5, part 4)
      at written (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:49:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:87:13)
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

test at challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:106:1
✖ files: policies.yaml denies ingress and allows the same namespace (0.2624ms)
  AssertionError [ERR_ASSERTION]: policies.yaml still holds only the starter comment: write its objects (chapter 18.5, part 4)
      at written (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:49:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs:107:13)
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

[... 119 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 3 to 5: the starter binding uses the built-in admin role
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/tenant.yaml
namespace/tenant-b created
rolebinding.rbac.authorization.k8s.io/tenant-b-devs created

$ kubectl auth can-i delete networkpolicies -n tenant-b --as=dana --as-group=tenant-b-devs
yes

$ kubectl auth can-i create rolebindings -n tenant-b --as=dana --as-group=tenant-b-devs
yes

# Steps 6 to 8: tenant.yaml, quota.yaml and policies.yaml (the reference files); a roleRef cannot change, so delete the binding first
$ cp -R challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/reference/. challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/ && rm -rf challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/reference   (the reference fix, laid over its parent)

$ git diff --stat -- challenges/challenge-18-security-in-depth/part-4-fence-a-tenant
 .../part-4-fence-a-tenant/policies.yaml            | 25 +++++++++++-
 .../part-4-fence-a-tenant/quota.yaml               | 32 +++++++++++++++-
 .../part-4-fence-a-tenant/reference/policies.yaml  | 24 ------------
 .../part-4-fence-a-tenant/reference/quota.yaml     | 31 ---------------
 .../part-4-fence-a-tenant/reference/tenant.yaml    | 44 ----------------------
 .../part-4-fence-a-tenant/tenant.yaml              | 26 ++++++++++++-
 6 files changed, 79 insertions(+), 103 deletions(-)

$ kubectl --context kind-kc-c18 delete rolebinding tenant-b-devs -n tenant-b
rolebinding.rbac.authorization.k8s.io "tenant-b-devs" deleted from tenant-b namespace

$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/tenant.yaml -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/quota.yaml -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/policies.yaml
namespace/tenant-b configured
role.rbac.authorization.k8s.io/tenant-b-developer created
rolebinding.rbac.authorization.k8s.io/tenant-b-devs created
resourcequota/tenant-b-quota created
limitrange/tenant-b-defaults created
networkpolicy.networking.k8s.io/default-deny-ingress created
networkpolicy.networking.k8s.io/allow-same-namespace created

# Steps 9 to 13: what dana may do, and the restricted level
$ kubectl auth can-i create deployments -n tenant-b --as=dana --as-group=tenant-b-devs
yes

$ kubectl auth can-i delete networkpolicies -n tenant-b --as=dana --as-group=tenant-b-devs
no
(exit 1)

$ kubectl auth can-i update resourcequotas -n tenant-b --as=dana --as-group=tenant-b-devs
no
(exit 1)

$ kubectl auth can-i list pods -n tenant-a --as=dana --as-group=tenant-b-devs
no
(exit 1)

$ kubectl --context kind-kc-c18 apply --dry-run=server -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/privileged.yaml -n tenant-b
Error from server (Forbidden): error when creating "challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/privileged.yaml": pods "privileged" is forbidden: violates PodSecurity "restricted:latest": privileged (container "privileged" must not set securityContext.privileged=true), allowPrivilegeEscalation != false (container "privileged" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "privileged" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "privileged" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "privileged" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
(exit 1)

# Steps 14 and 15: the workload
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/workload.yaml
deployment.apps/shop created
service/shop created

$ kubectl rollout status deployment/shop -n tenant-b --timeout=180s
Waiting for deployment "shop" rollout to finish: 0 of 1 updated replicas are available...
deployment "shop" successfully rolled out

# Steps 16 and 17: the probes, one at a time (exit 2 means blocked)
$ node challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/probe.mjs --from tenant-a/neighbour --to shop.tenant-b.svc.cluster.local:8080
context guard: ok (kind-kc-c18)
probe tenant-a/neighbour -> shop.tenant-b.svc.cluster.local:8080
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)

$ node challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/probe.mjs --from tenant-b/probe --to shop.tenant-b.svc.cluster.local:8080
context guard: ok (kind-kc-c18)
probe tenant-b/probe -> shop.tenant-b.svc.cluster.local:8080
try 1: connected
allowed

# Steps 18 to 22: run.mjs, the facts, the test, commit
$ node challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/run.mjs
context guard: ok (kind-kc-c18)
as dana in tenant-b-devs:
  create deployments in tenant-b     yes
  delete networkpolicies in tenant-b no
  update resourcequotas in tenant-b  no
  create rolebindings in tenant-b    no
  list pods in tenant-a              no
  get secrets in tenant-a            no
  get networkpolicies in tenant-b    yes
  get resourcequotas in tenant-b     yes
Pod Security enforce: restricted   privileged Pod: refused
quota: limits.cpu 4, limits.memory 4Gi, pods 10, requests.cpu 2, requests.memory 2Gi
LimitRange default cpu: 500m
probe tenant-a -> shop.tenant-b:8080   blocked
probe tenant-b -> shop.tenant-b:8080   allowed
facts: c18.p4 written (node toolkit/facts.js c18.p4)

$ node toolkit/facts.js c18.p4
c18.p4.can_create_deployments     = "yes"
c18.p4.can_create_rolebindings    = "no"
c18.p4.can_delete_networkpolicies = "no"
c18.p4.can_get_secrets_tenant_a   = "no"
c18.p4.can_list_pods_tenant_a     = "no"
c18.p4.can_read_own_netpol        = "yes"
c18.p4.can_update_resourcequotas  = "no"
c18.p4.from_tenant_a              = "blocked"
c18.p4.from_tenant_b              = "allowed"
c18.p4.limitrange_default_cpu     = "500m"
c18.p4.privileged_refused         = true
c18.p4.psa_enforce                = "restricted"
c18.p4.quota_hard                 = {"limits.cpu":"4","limits.memory":"4Gi","pods":"10","requests.cpu":"2","requests.memory":"2Gi"}

$ node --test challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/test.mjs
✔ files: tenant.yaml binds a narrow Role, not admin (6.994641ms)
✔ files: the Role tenant-b-developer cannot touch the fence (1.02665ms)
✔ files: the namespace enforces the restricted level (0.77546ms)
✔ files: quota.yaml holds the quota and a LimitRange that fits inside it (1.28298ms)
✔ files: policies.yaml denies ingress and allows the same namespace (0.830764ms)
✔ files: the given workload and privileged Pod (0.81277ms)
✔ files: parseCanI reads yes and no, and refuses anything else (0.473446ms)
✔ files: the probe Pod meets restricted and the log reader (0.942132ms)
✔ facts: the tenant can work but cannot touch its fence or its neighbour (0.517247ms)
✔ facts: Pod Security refuses the privileged Pod (0.428431ms)
✔ facts: the quota holds the five values (0.284973ms)
✔ facts: the network fence blocks tenant-a and allows tenant-b (0.209822ms)
✔ cluster: RoleBinding tenant-b-devs points at Role/tenant-b-developer (174.585265ms)
✔ cluster: both NetworkPolicies exist in tenant-b (222.005877ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 532.250653

$ git add challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/tenant.yaml challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/quota.yaml challenges/challenge-18-security-in-depth/part-4-fence-a-tenant/policies.yaml facts.json && git commit -m "Challenge 18 part 4: fence a tenant namespace"
[main cde6c8b] Challenge 18 part 4: fence a tenant namespace
 4 files changed, 99 insertions(+), 5 deletions(-)
```
