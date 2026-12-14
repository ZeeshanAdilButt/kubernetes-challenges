# Challenge 18, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49280060175 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Fixes the run used: none. Falco (the README's optional steps 18b to 18d) was skipped with `--falco-skip`: a reference run of the optional path was not done. `findings.md` is the reference file, with lines 3 to 6 rewritten from this run's own facts.

Update 2026-12-14: No fix was proposed for this part. The AppArmor outcome in the key numbers is now described in the README table and the chapter as a possible result on a machine where the kernel has AppArmor.

Key numbers: Seccomp **0** with `Unconfined`, **2** with `RuntimeDefault`. `/sys/module/apparmor/parameters/enabled` on the node says **Y**, yet the kubelet refused the Pod `apparmor-check` at admission: `Cannot enforce AppArmor: AppArmor is not enabled on the host` (outcome **not-admitted**; the README expects that outcome only when the kernel has no AppArmor, and expects the container runtime's `apparmor is not supported` when the kernel has it). Kernel `7.0.0-1020-azure`, 5.8 or newer. The test passes (8 of 8).

```text
Part 3: watch at run time
============================================================


# Step 2: the test fails on the starter
$ node --test challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs
✖ files: hardened.yaml asks for seccomp RuntimeDefault, not Unconfined (1.797371ms)
✖ files: findings.md has no blanks left (0.287808ms)
✔ files: apparmor-check.yaml asks for AppArmor RuntimeDefault by name (3.120065ms)
✖ facts: seccomp mode 2 from RuntimeDefault (0.427129ms)
✖ facts: the AppArmor result is recorded (0.301824ms)
✖ facts: the kernel is recorded (0.276036ms)
✖ facts: Falco was skipped, or tried, and an alert was found and Falco removed (1.373429ms)
✔ cluster: no Helm release falco is left in namespace falco (163.30913ms)
ℹ tests 8
ℹ suites 0
ℹ pass 2
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 292.81143

✖ failing tests:

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:42:1
✖ files: hardened.yaml asks for seccomp RuntimeDefault, not Unconfined (1.797371ms)
  AssertionError [ERR_ASSERTION]: hardened.yaml still says Unconfined: set seccompProfile type RuntimeDefault, delete the Pod and apply again
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:44:10)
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

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:55:1
✖ files: findings.md has no blanks left (0.287808ms)
  AssertionError [ERR_ASSERTION]: findings.md still has blanks (____): answer all six lines in your own words
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:58:10)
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

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:70:1
✖ facts: seccomp mode 2 from RuntimeDefault (0.427129ms)
  AssertionError [ERR_ASSERTION]: c18.p3.seccomp_mode is missing: run node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:72:16)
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

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:76:1
✖ facts: the AppArmor result is recorded (0.301824ms)
  AssertionError [ERR_ASSERTION]: c18.p3.apparmor_enabled is missing: run node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:78:19)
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

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:85:1
✖ facts: the kernel is recorded (0.276036ms)
  AssertionError [ERR_ASSERTION]: c18.p3.kernel is missing: run node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:87:18)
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

test at challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:92:1
✖ facts: Falco was skipped, or tried, and an alert was found and Falco removed (1.373429ms)
  AssertionError [ERR_ASSERTION]: c18.p3.falco_tried is missing: run node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-skip, or node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-install
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:35:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs:95:23)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
[... 10 more lines of this output left out of this file; the full log is in the artifact ...]
# Steps 3 to 5: the starter pod (seccomp Unconfined)
$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
pod/runtime-check created

$ kubectl wait --for=condition=Ready pod/runtime-check -n c18 --timeout=60s
pod/runtime-check condition met

$ kubectl exec -n c18 runtime-check -- grep "^Seccomp:" /proc/1/status
Seccomp:	0

# Steps 6 to 10: RuntimeDefault (the reference file), delete the Pod, apply again
$ cp challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/reference/hardened.yaml challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
diff --git a/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml b/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
index faa4011..34d5de5 100644
--- a/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
+++ b/challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
@@ -15,7 +15,7 @@ spec:
     runAsUser: 10001
     runAsGroup: 10001
     seccompProfile:
-      type: Unconfined
+      type: RuntimeDefault
   containers:
     - name: runtime-check
       image: daftar-api:1.0.0

$ kubectl --context kind-kc-c18 delete pod runtime-check -n c18
pod "runtime-check" deleted from c18 namespace

$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml
pod/runtime-check created

$ kubectl wait --for=condition=Ready pod/runtime-check -n c18 --timeout=60s
pod/runtime-check condition met

$ kubectl exec -n c18 runtime-check -- grep "^Seccomp:" /proc/1/status
Seccomp:	2

# Steps 11 to 15: AppArmor in the kernel, and the Pod that asks for it
$ docker exec kc-c18-control-plane cat /sys/module/apparmor/parameters/enabled
Y

$ kubectl --context kind-kc-c18 apply -f challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/apparmor-check.yaml
pod/apparmor-check created

$ kubectl get pod apparmor-check -n c18
NAME             READY   STATUS     RESTARTS   AGE
apparmor-check   0/1     AppArmor   0          20s

$ kubectl describe pod apparmor-check -n c18 | tail -n 25
    Readiness:    http-get http://:8080/ready delay=0s timeout=1s period=5s successThreshold=1 failureThreshold=3
    Environment:  <none>
    Mounts:
      /tmp from tmp (rw)
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-7drpw (ro)
Volumes:
  tmp:
    Type:       EmptyDir (a temporary directory that shares a pod's lifetime)
    Medium:     
    SizeLimit:  <unset>
  kube-api-access-7drpw:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s
Events:
  Type     Reason     Age   From               Message
  ----     ------     ----  ----               -------
  Normal   Scheduled  20s   default-scheduler  Successfully assigned c18/apparmor-check to kc-c18-control-plane
  Warning  AppArmor   20s   kubelet            Cannot enforce AppArmor: AppArmor is not enabled on the host

# Steps 16 and 17: run.mjs, the kernel
$ node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs
context guard: ok (kind-kc-c18)
seccomp mode:      2   (RuntimeDefault)
AppArmor on node:  Y
apparmor-check:    not-admitted   AppArmor | Pod was rejected: Cannot enforce AppArmor: AppArmor is not enabled on the host | Scheduled: Successfully assi
kernel:            7.0.0-1020-azure   at least 5.8: yes
facts: c18.p3 written. Next: --falco-skip, or --falco-install

$ docker exec kc-c18-control-plane uname -r
7.0.0-1020-azure

# Step 18a: Falco is skipped in this reference run (18b to 18d are optional)
$ node challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/run.mjs --falco-skip
context guard: ok (kind-kc-c18)
Falco:             skipped (facts written)

# Step 19: findings.md (the reference file; lines 3 to 6 are what this run's facts below say)
$ cp challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/reference/findings.md challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/findings.md   (the reference fix of this file)

# Steps 20 to 23: the facts, the test, commit
$ node toolkit/facts.js c18.p3
c18.p3.apparmor_detail      = "AppArmor | Pod was rejected: Cannot enforce AppArmor: AppArmor is not enabled on the host | Scheduled: Successfully assigned c18/apparmor-check to kc-c18-control-plane; AppArmor: Cannot enforce AppArmor: AppArmor is not enabled on the host"
c18.p3.apparmor_enabled     = "Y"
c18.p3.apparmor_outcome     = "not-admitted"
c18.p3.falco_alert_seen     = false
c18.p3.falco_error          = "skipped"
c18.p3.falco_ready          = false
c18.p3.falco_tried          = false
c18.p3.kernel               = "7.0.0-1020-azure"
c18.p3.kernel_at_least_5_8  = true
c18.p3.seccomp_mode         = 2
c18.p3.seccomp_profile_type = "RuntimeDefault"

# findings.md lines 3 to 6 get this run's own facts (the reference file only points at them)
$ cat challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/findings.md
<!-- Reference sample, written before any reference run: lines 3 to 6 depend on the kernel under Docker and are replaced with what the reference machine shows. -->
# Challenge 18 part 3: what I found

1. Seccomp line before my change, and what it means: Seccomp: 0. No seccomp filter is attached, so the process may make any system call the kernel offers.
2. Seccomp line after RuntimeDefault, and what it means: Seccomp: 2. The runtime's default filter is attached, and calls outside it are refused.
3. /sys/module/apparmor/parameters/enabled on kc-c18-control-plane: "Y".
4. apparmor-check outcome: "not-admitted", detail "AppArmor | Pod was rejected: Cannot enforce AppArmor: AppArmor is not enabled on the host | Scheduled: Successfully assigned c18/apparmor-check to kc-c18-control-plane; AppArmor: Cannot enforce AppArmor: AppArmor is not enabled on the host". A Pod that asks for AppArmor needs the kubelet and the container runtime to agree; on kind the runtime cannot apply a profile, so (enforce) is for a real node.
5. Kernel under Docker: "7.0.0-1020-azure", 5.8 or newer: true.
6. Falco: tried false (skipped in this reference run, the optional step), ready false, alert seen false.

$ node --test challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/test.mjs
✔ files: hardened.yaml asks for seccomp RuntimeDefault, not Unconfined (3.880668ms)
✔ files: findings.md has no blanks left (0.234438ms)
✔ files: apparmor-check.yaml asks for AppArmor RuntimeDefault by name (0.735756ms)
✔ facts: seccomp mode 2 from RuntimeDefault (1.253354ms)
✔ facts: the AppArmor result is recorded (0.344515ms)
✔ facts: the kernel is recorded (0.200324ms)
✔ facts: Falco was skipped, or tried, and an alert was found and Falco removed (0.287438ms)
✔ cluster: no Helm release falco is left in namespace falco (157.814132ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 278.823384

$ git add challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/hardened.yaml challenges/challenge-18-security-in-depth/part-3-watch-at-run-time/findings.md facts.json && git commit -m "Challenge 18 part 3: seccomp, AppArmor and Falco"
[main 656cf97] Challenge 18 part 3: seccomp, AppArmor and Falco
 3 files changed, 20 insertions(+), 8 deletions(-)
```
