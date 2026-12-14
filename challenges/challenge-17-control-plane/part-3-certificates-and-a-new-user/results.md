# Challenge 17, part 3: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (shared; Docker could use about 7.8 GB of memory), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2 and Node.js 24, Docker Engine 28.0.4. Run 49294668566 of the workflow k8s-ref-runs-b3 on the branch ci/verify-k8s-labs of devweekends/Edorax-core (an earlier run, 49280060175, had the same results for parts 1 and 2). Times are the measurements of a shared runner, not of a laptop.

Fixes the run used, both labelled DIAGNOSTIC in the record. (1) `run.mjs` records `c17.p3.csr_condition` from `status.conditions` only, which never holds `Issued`, so the test cannot pass for anyone: a copy of `run.mjs` with that one line changed was run once (challenge-bugs-batch3.md, bug 1). (2) The script waited until the node was 7 minutes old before `kubeadm certs renew all`: kubeadm backdates a new certificate by about 5 minutes, and `run.mjs` compares its start date with the node's creation time, so a renewal in the first 5 minutes reads as not renewed (the first run, 49280060175, showed it; challenge-bugs-batch3.md, note 2).

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. (1) `run.mjs` adds `Issued` to `c17.p3.csr_condition` when `status.certificate` is set, as `kubectl get csr` does, so the test can pass. (2) The 7 minute wait was for the CI run only: a person is never that fast, and CHECKS.md and the README already explain the 5 minute backdating.

Key numbers: apiserver certificate **364** days left, the CA **9** years; the control plane restarted after the renewal; Amina's request used the signer `kubernetes.io/kube-apiserver-client`, was Approved and Issued, and her certificate lasts **24** hours; the API server knows her as `amina` in `kapra-devs`; she can delete Deployments and list Pods in c17, and cannot read Secrets or list Pods in default. The test passes (12 of 12).

```text
Part 3: certificates and a new user
============================================================


# Steps 2 to 4: the test fails, the certificate dates, the admin certificate
$ node --test challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs
✖ files: amina-csr.yaml asks the client signer for client auth (3.814208ms)
✖ files: the Role does not read Secrets (1.371322ms)
✖ files: the RoleBinding names the group kapra-devs, not the user Amina (0.890337ms)
✖ files: every line of findings.md is filled in (0.244164ms)
✔ files: the challenge's .gitignore keeps keys and certificates out of Git (0.832429ms)
✔ git: no .key, .crt or .csr file under challenge-17-control-plane is tracked (3.2836ms)
✔ logic: check-expiration rows, residual times, serials, the sensitive file names and fill-request (0.849882ms)
✖ facts: the renewed certificate has about a year left, the CA years (0.430791ms)
✖ facts: apiserver.crt was renewed and the API server was restarted (0.360571ms)
✖ facts: Amina's request was issued by the client signer, for at most a day (3.655032ms)
✖ facts: the API server knows Amina as amina in kapra-devs (0.284309ms)
✖ facts: Amina may manage Deployments and see Pods in c17, and nothing more (0.261667ms)
ℹ tests 12
ℹ suites 0
ℹ pass 3
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 115.96429

✖ failing tests:

test at challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:44:1
✖ files: amina-csr.yaml asks the client signer for client auth (3.814208ms)
  AssertionError [ERR_ASSERTION]: the signer and usages must be the ones for a client of the API server: signerName kubernetes.io/kube-apiserver-client and usages [client auth]
  + actual - expected
  
  + 'kubernetes.io/kube-apiserver-client-kubelet'
  - 'kubernetes.io/kube-apiserver-client'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:49:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.start (node:internal/test_runner/test:1262:17)
      at startSubtestAfterBootstrap (node:internal/test_runner/harness:387:17) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'kubernetes.io/kube-apiserver-client-kubelet',
    expected: 'kubernetes.io/kube-apiserver-client',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:55:1
✖ files: the Role does not read Secrets (1.371322ms)
  AssertionError [ERR_ASSERTION]: the Role kapra-dev still lets the team read Secrets: Amina does not need them, take secrets out
  
  1 !== 0
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:58:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 1,
    expected: 0,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:65:1
✖ files: the RoleBinding names the group kapra-devs, not the user Amina (0.890337ms)
  AssertionError [ERR_ASSERTION]: the RoleBinding names the user Amina, but her certificate says amina: names are case sensitive. Bind the group kapra-devs from her O instead
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:68:10)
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

test at challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:75:1
✖ files: every line of findings.md is filled in (0.244164ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:79:10)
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

test at challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:129:1
✖ facts: the renewed certificate has about a year left, the CA years (0.430791ms)
  AssertionError [ERR_ASSERTION]: c17.p3.apiserver_residual_days is missing: run node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run.mjs first
      at fact (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:28:10)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs:130:13)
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

[... 77 more lines of this output left out of this file; the full log is in the artifact ...]
$ docker exec kc-c17-control-plane kubeadm certs check-expiration
[check-expiration] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...
[check-expiration] Use 'kubeadm init phase upload-config kubeadm --config your-config-file' to re-upload it.

CERTIFICATE                EXPIRES                  RESIDUAL TIME   CERTIFICATE AUTHORITY   EXTERNALLY MANAGED
admin.conf                 Dec 14, 2027 13:14 UTC   364d            ca                      no      
apiserver                  Dec 14, 2027 13:14 UTC   364d            ca                      no      
apiserver-etcd-client      Dec 14, 2027 13:14 UTC   364d            etcd-ca                 no      
apiserver-kubelet-client   Dec 14, 2027 13:14 UTC   364d            ca                      no      
controller-manager.conf    Dec 14, 2027 13:14 UTC   364d            ca                      no      
etcd-healthcheck-client    Dec 14, 2027 13:14 UTC   364d            etcd-ca                 no      
etcd-peer                  Dec 14, 2027 13:14 UTC   364d            etcd-ca                 no      
etcd-server                Dec 14, 2027 13:14 UTC   364d            etcd-ca                 no      
front-proxy-client         Dec 14, 2027 13:14 UTC   364d            front-proxy-ca          no      
scheduler.conf             Dec 14, 2027 13:14 UTC   364d            ca                      no      
super-admin.conf           Dec 14, 2027 13:14 UTC   364d            ca                      no      

CERTIFICATE AUTHORITY   EXPIRES                  RESIDUAL TIME   EXTERNALLY MANAGED
ca                      Dec 11, 2036 13:14 UTC   9y              no      
etcd-ca                 Dec 11, 2036 13:14 UTC   9y              no      
front-proxy-ca          Dec 11, 2036 13:14 UTC   9y              no      

$ kubectl config view --raw --minify -o jsonpath="{.users[0].user.client-certificate-data}" | base64 -d | openssl x509 -noout -subject -enddate
subject=O = kubeadm:cluster-admins, CN = kubernetes-admin
notAfter=Dec 14 13:14:58 2027 GMT

# Not in the README (a person gets here an hour after the cluster was made): kubeadm backdates a new certificate by about 5 minutes,
# so a renewal less than 5 minutes after the node was made reads as not renewed in run.mjs. Wait until the node is 7 minutes old.
node age: 421 s

# Steps 5 to 9: renew everything, restart the control plane, copy the new admin kubeconfig
$ docker exec kc-c17-control-plane kubeadm certs renew all
[renew] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...
[renew] Use 'kubeadm init phase upload-config kubeadm --config your-config-file' to re-upload it.

certificate embedded in the kubeconfig file for the admin to use and for kubeadm itself renewed
certificate for serving the Kubernetes API renewed
certificate the apiserver uses to access etcd renewed
certificate for the API server to connect to kubelet renewed
certificate embedded in the kubeconfig file for the controller manager to use renewed
certificate for liveness probes to healthcheck etcd renewed
certificate for etcd nodes to communicate with each other renewed
certificate for serving etcd renewed
certificate for the front proxy client renewed
certificate embedded in the kubeconfig file for the scheduler manager to use renewed
certificate embedded in the kubeconfig file for the super-admin renewed

Done renewing certificates. You must restart the kube-apiserver, kube-controller-manager, kube-scheduler and etcd, so that they can use the new certificates.

$ docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/*.yaml /etc/kubernetes/manifests-off/ && sleep 20 && mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"

$ kind export kubeconfig --name kc-c17
Set kubectl context to "kind-kc-c17"

$ kubectl get nodes
NAME                   STATUS   ROLES           AGE     VERSION
kc-c17-control-plane   Ready    control-plane   7m41s   v1.37.0

$ docker exec kc-c17-control-plane kubeadm certs check-expiration
[check-expiration] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...
[check-expiration] Use 'kubeadm init phase upload-config kubeadm --config your-config-file' to re-upload it.

CERTIFICATE                EXPIRES                  RESIDUAL TIME   CERTIFICATE AUTHORITY   EXTERNALLY MANAGED
admin.conf                 Dec 14, 2027 13:22 UTC   364d            ca                      no      
apiserver                  Dec 14, 2027 13:22 UTC   364d            ca                      no      
apiserver-etcd-client      Dec 14, 2027 13:22 UTC   364d            etcd-ca                 no      
apiserver-kubelet-client   Dec 14, 2027 13:22 UTC   364d            ca                      no      
controller-manager.conf    Dec 14, 2027 13:22 UTC   364d            ca                      no      
etcd-healthcheck-client    Dec 14, 2027 13:22 UTC   364d            etcd-ca                 no      
etcd-peer                  Dec 14, 2027 13:22 UTC   364d            etcd-ca                 no      
etcd-server                Dec 14, 2027 13:22 UTC   364d            etcd-ca                 no      
front-proxy-client         Dec 14, 2027 13:22 UTC   364d            front-proxy-ca          no      
scheduler.conf             Dec 14, 2027 13:22 UTC   364d            ca                      no      
super-admin.conf           Dec 14, 2027 13:22 UTC   364d            ca                      no      

CERTIFICATE AUTHORITY   EXPIRES                  RESIDUAL TIME   EXTERNALLY MANAGED
ca                      Dec 11, 2036 13:14 UTC   9y              no      
etcd-ca                 Dec 11, 2036 13:14 UTC   9y              no      
front-proxy-ca          Dec 11, 2036 13:14 UTC   9y              no      

# Steps 10 to 12: Amina's key and request, and the request in amina-csr.yaml (the key stays out of Git)
$ openssl genrsa -out challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.key 3072

$ MSYS_NO_PATHCONV=1 openssl req -new -key challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.key -out challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.csr -subj "/CN=amina/O=kapra-devs"

$ node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/fill-request.mjs
fill-request: wrote the request (1684 base64 characters) into amina-csr.yaml

# Steps 13 and 14: apply the starter (wrong signer and usages), see it is not issued, delete it
$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina-csr.yaml
certificatesigningrequest.certificates.k8s.io/amina created

$ kubectl get csr amina
NAME    AGE   SIGNERNAME                                    REQUESTOR          REQUESTEDDURATION   CONDITION
amina   5s    kubernetes.io/kube-apiserver-client-kubelet   kubernetes-admin   24h                 Pending

$ kubectl --context kind-kc-c17 delete csr amina
certificatesigningrequest.certificates.k8s.io "amina" deleted

# Steps 15 to 19: the fixed request (the reference file, then its request filled in), approve, her certificate
$ cp challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/amina-csr.yaml challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina-csr.yaml   (the reference fix: signer and usages)

$ node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/fill-request.mjs
fill-request: wrote the request (1684 base64 characters) into amina-csr.yaml

$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina-csr.yaml
certificatesigningrequest.certificates.k8s.io/amina created

$ kubectl --context kind-kc-c17 certificate approve amina
certificatesigningrequest.certificates.k8s.io/amina approved

$ kubectl get csr amina
NAME    AGE   SIGNERNAME                            REQUESTOR          REQUESTEDDURATION   CONDITION
amina   10s   kubernetes.io/kube-apiserver-client   kubernetes-admin   24h                 Approved,Issued

$ kubectl get csr amina -o jsonpath="{.status.certificate}" | base64 -d > challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.crt

$ openssl x509 -in challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.crt -noout -subject -enddate
subject=O = kapra-devs, CN = amina
notAfter=Dec 15 13:18:01 2026 GMT

# Steps 20 to 23: her kubeconfig entries, who she is, no rights yet
$ kubectl config set-credentials amina --client-key=challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.key --client-certificate=challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina.crt --embed-certs=true
User "amina" set.

$ kubectl config set-context amina@kc-c17 --cluster=kind-kc-c17 --user=amina --namespace=c17
Context "amina@kc-c17" created.

$ kubectl config current-context
kind-kc-c17

$ kubectl --context amina@kc-c17 auth whoami
ATTRIBUTE                                           VALUE
Username                                            amina
Groups                                              [kapra-devs system:authenticated]
Extra: authentication.kubernetes.io/credential-id   [X509SHA256=05beb216da6b3da39861c2605abaad56261acc278d14bb787861057fcca583e6]

$ kubectl --context amina@kc-c17 get pods
Error from server (Forbidden): pods is forbidden: User "amina" cannot list resource "pods" in API group "" in the namespace "c17"
(exit 1)

# Steps 24 to 29: rbac.yaml fixed (the reference file), apply, what she may and may not do
$ cp challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/rbac.yaml challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml   (the reference fix of this file)

$ git diff -- challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml
diff --git a/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml b/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml
index 9a6c5e6..17dc254 100644
--- a/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml
+++ b/challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml
@@ -13,9 +13,6 @@ rules:
   - apiGroups: ["apps"]
     resources: ["deployments"]
     verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
-  - apiGroups: [""]
-    resources: ["secrets"]
-    verbs: ["get", "list"]
 ---
 apiVersion: rbac.authorization.k8s.io/v1
 kind: RoleBinding
@@ -25,8 +22,8 @@ metadata:
   labels:
     kc.challenge: "17"
 subjects:
-  - kind: User
-    name: Amina
+  - kind: Group
+    name: kapra-devs
     apiGroup: rbac.authorization.k8s.io
 roleRef:
   kind: Role

$ kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml
role.rbac.authorization.k8s.io/kapra-dev created
rolebinding.rbac.authorization.k8s.io/kapra-dev created

$ kubectl --context amina@kc-c17 get pods
NAME                          READY   STATUS    RESTARTS   AGE
daftar-api-7b86c54dbb-drzdm   1/1     Running   1          7m20s
daftar-api-7b86c54dbb-xpptq   1/1     Running   1          7m20s

$ kubectl --context amina@kc-c17 get secrets
Error from server (Forbidden): secrets is forbidden: User "amina" cannot list resource "secrets" in API group "" in the namespace "c17"
(exit 1)

$ kubectl auth can-i delete deployments -n c17 --as=amina --as-group=kapra-devs
yes

$ kubectl auth can-i get secrets -n c17 --as=amina --as-group=kapra-devs
no
(exit 1)

# Step 30: findings.md (the reference answers)
$ cp challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/findings.md challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/findings.md   (the reference fix of this file)

# Steps 31 to 35: run.mjs --record, the facts, the test, commit (no key or certificate is staged)
$ node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run.mjs --record
context guard: ok (kind-kc-c17)
certificates:      apiserver 364d left, ca 9y left
apiserver.crt:     serial 2E9BA30F36C53E84, valid from 2026-12-14T13:17:06.000Z, renewed after the cluster was made: yes
restart:           every control plane part started after apiserver.crt was written: yes
csr amina:         kubernetes.io/kube-apiserver-client, usages client auth, Approved, 24 h
amina:             user amina, groups kapra-devs, system:authenticated
can-i as amina:    delete deployments in c17: yes   list pods in c17: yes   get secrets in c17: no   list pods in default: no
facts written: c17.p3 (node toolkit/facts.js c17.p3)
results.md written

$ node toolkit/facts.js c17.p3
c17.p3.amina_can_delete_deployments   = true
c17.p3.amina_can_get_secrets          = false
c17.p3.amina_can_list_pods            = true
c17.p3.amina_can_list_pods_in_default = false
c17.p3.amina_cert_hours               = 24
c17.p3.amina_groups                   = "kapra-devs,system:authenticated"
c17.p3.amina_user                     = "amina"
c17.p3.apiserver_renewed              = true
c17.p3.apiserver_residual_days        = 364
c17.p3.ca_residual_years              = 9
c17.p3.csr_condition                  = "Approved"
c17.p3.csr_signer                     = "kubernetes.io/kube-apiserver-client"
c17.p3.restarted_after_renewal        = true

# DIAGNOSTIC (challenge bug, see challenge-bugs-batch3.md): run.mjs reads only status.conditions, which never holds Issued,
# so c17.p3.csr_condition is Approved while kubectl get csr (and the README) say Approved,Issued. A copy of run.mjs with one line changed is run once.
$ node challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/run-diagnostic.mjs --record
context guard: ok (kind-kc-c17)
certificates:      apiserver 364d left, ca 9y left
apiserver.crt:     serial 2E9BA30F36C53E84, valid from 2026-12-14T13:17:06.000Z, renewed after the cluster was made: yes
restart:           every control plane part started after apiserver.crt was written: yes
csr amina:         kubernetes.io/kube-apiserver-client, usages client auth, Approved,Issued, 24 h
amina:             user amina, groups kapra-devs, system:authenticated
can-i as amina:    delete deployments in c17: yes   list pods in c17: yes   get secrets in c17: no   list pods in default: no
facts written: c17.p3 (node toolkit/facts.js c17.p3)
results.md written

$ node toolkit/facts.js c17.p3
c17.p3.amina_can_delete_deployments   = true
c17.p3.amina_can_get_secrets          = false
c17.p3.amina_can_list_pods            = true
c17.p3.amina_can_list_pods_in_default = false
c17.p3.amina_cert_hours               = 24
c17.p3.amina_groups                   = "kapra-devs,system:authenticated"
c17.p3.amina_user                     = "amina"
c17.p3.apiserver_renewed              = true
c17.p3.apiserver_residual_days        = 364
c17.p3.ca_residual_years              = 9
c17.p3.csr_condition                  = "Approved,Issued"
c17.p3.csr_signer                     = "kubernetes.io/kube-apiserver-client"
c17.p3.restarted_after_renewal        = true

$ node --test challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/test.mjs
✔ files: amina-csr.yaml asks the client signer for client auth (4.289814ms)
✔ files: the Role does not read Secrets (1.266297ms)
✔ files: the RoleBinding names the group kapra-devs, not the user Amina (0.544864ms)
✔ files: every line of findings.md is filled in (0.31721ms)
✔ files: the challenge's .gitignore keeps keys and certificates out of Git (0.309015ms)
✔ git: no .key, .crt or .csr file under challenge-17-control-plane is tracked (3.476881ms)
✔ logic: check-expiration rows, residual times, serials, the sensitive file names and fill-request (0.852466ms)
✔ facts: the renewed certificate has about a year left, the CA years (0.397079ms)
✔ facts: apiserver.crt was renewed and the API server was restarted (0.374607ms)
✔ facts: Amina's request was issued by the client signer, for at most a day (0.481055ms)
✔ facts: the API server knows Amina as amina in kapra-devs (0.264122ms)
✔ facts: Amina may manage Deployments and see Pods in c17, and nothing more (0.406627ms)
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 110.104517

$ git add challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/amina-csr.yaml challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/rbac.yaml challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/findings.md challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/results.md facts.json && git commit -m "Challenge 17 part 3: certificates and a new user"
[main 475181b] Challenge 17 part 3: certificates and a new user
 5 files changed, 36 insertions(+), 15 deletions(-)

$ git status --short challenges/challenge-17-control-plane
 D challenges/challenge-17-control-plane/part-1-what-kubeadm-built/reference/findings.md
 D challenges/challenge-17-control-plane/part-2-back-up-and-restore-etcd/reference/prediction.json
 D challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/amina-csr.yaml
 D challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/findings.md
 D challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user/reference/rbac.yaml

$ git ls-files challenges/challenge-17-control-plane | grep -E '\.(key|crt|csr)$' | wc -l
0
```
