# Challenge 20, part 1: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (2 CPU, 7.9 GB, shared), kind v0.33.0, Kubernetes v1.37.0, kubectl v1.37.2, Helm v4.3.2, Node.js 24, Docker Engine 28.0.4. Run 49305548573 of the workflow k8s-ref-runs-b4 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop. Difference from the README: Argo CD reads the repository from a stand-in for GitHub (a bare repository on the runner served over HTTPS, github.com pointed at it for argocd-repo-server, repository Secret marked insecure), because a reference run has no repository on GitHub and creates none. origin is https://github.com/ref-run/kubernetes-challenges.git, the push address is the bare repository. Kyverno's images were loaded into the node at the start (run 1 lost the network in the middle of part 3).

Fixes the run used: repoURL in both Applications set to the origin, prod newTag 1.0.0 (reference file), selfHeal true in daftar-prod (reference file), the guess true (reference value) committed before the drift.

Update 2026-12-14: Fixes noted as proposed or applied to a copy are now in the course. No challenge file changed for this part. Challenge 20 ran against a local bare Git repository standing in for GitHub, because Argo CD must clone a repository from GitHub and a reference run has none. A learner needs a GitHub repository of their own, so this is a limit of the reference run, not a bug.

Key numbers: the starter test passes 1 of 8, the final run passes **8 of 8**. Argo CD v3.6.1; both Applications Synced and Healthy; prod ran ImagePullBackOff on daftar-api:1.0.1 until the fix; a hand scale of dev to 3 stayed (OutOfSync, no selfHeal); a hand scale of prod to 5 was undone in a median **17.1 s** (the guess "a hand scale without self-heal stays" was true: prod stayed at 4 until selfHeal was added).

```text
Part 1: Argo CD and two environments
==================================================================

# Step 1: the test fails on the starter
$ node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs
✖ files: both Applications name your repository, not YOUR-NAME (2.910481ms)
✖ files: prod has selfHeal, dev does not (1.016143ms)
✖ files: the prod overlay runs the image the node has (newTag 1.0.0) (1.110981ms)
✖ files: prediction.json holds your guess (true or false) (0.282821ms)
✔ git: prediction.json is committed (4.333353ms)
✖ facts: the twelve c20.p1 facts exist (0.267962ms)
✖ facts: both Applications are Synced and Healthy, and repoURL matches your origin (0.174906ms)
✖ facts: dev keeps the drift, prod undoes it within 120 s (0.171709ms)
ℹ tests 8
ℹ suites 0
ℹ pass 1
ℹ fail 7
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 75.017308

✖ failing tests:

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:27:1
✖ files: both Applications name your repository, not YOUR-NAME (2.910481ms)
  AssertionError [ERR_ASSERTION]: gitops/apps/daftar-dev.yaml: put your repository in repoURL (it still names YOUR-NAME; git remote get-url origin shows yours)
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:30:12)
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

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:36:1
✖ files: prod has selfHeal, dev does not (1.016143ms)
  AssertionError [ERR_ASSERTION]: gitops/apps/daftar-prod.yaml: add selfHeal: true under automated, so a hand edit in prod is undone
  + actual - expected

  + undefined
  - true

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:40:10)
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
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:44:1
✖ files: the prod overlay runs the image the node has (newTag 1.0.0) (1.110981ms)
  AssertionError [ERR_ASSERTION]: gitops/overlays/prod/kustomization.yaml: newTag is "1.0.1"; daftar-api:1.0.1 was never built, so prod sits in ImagePullBackOff. Set newTag: "1.0.0"

  '1.0.1' !== '1.0.0'

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:48:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: '1.0.1',
    expected: '1.0.0',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:53:1
✖ files: prediction.json holds your guess (true or false) (0.282821ms)
  AssertionError [ERR_ASSERTION]: prediction.json: write true or false for prod_manual_scale_stays, then commit it before you scale
  + actual - expected

  + 'object'
  - 'boolean'

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:57:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'object',
    expected: 'boolean',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:70:1
✖ facts: the twelve c20.p1 facts exist (0.267962ms)
  AssertionError [ERR_ASSERTION]: c20.p1.argocd_version is missing: run node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:72:33)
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

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:75:1
✖ facts: both Applications are Synced and Healthy, and repoURL matches your origin (0.174906ms)
  AssertionError [ERR_ASSERTION]: c20.p1.apps_synced is undefined, want 2: run node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs

  undefined !== 2

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:77:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: 2,
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:82:1
✖ facts: dev keeps the drift, prod undoes it within 120 s (0.171709ms)
  AssertionError [ERR_ASSERTION]: c20.p1.dev_drift_left is not true: dev has no selfHeal, so the hand scale should stay
  + actual - expected

  + undefined
  - true

      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs:84:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: undefined,
    expected: true,
    operator: 'strictEqual',
    diff: 'simple'
  }
(exit 1)

# Steps 2 to 5: repoURL in both Applications (the origin), commit, push
$ git remote get-url origin
https://github.com/ref-run/kubernetes-challenges.git

$ sed -i 's#https://github.com/YOUR-NAME/kubernetes-challenges.git#https://github.com/ref-run/kubernetes-challenges.git#' challenges/challenge-20-platform-patterns/gitops/apps/daftar-dev.yaml challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml

$ git diff --stat -- challenges/challenge-20-platform-patterns/gitops/apps
 challenges/challenge-20-platform-patterns/gitops/apps/daftar-dev.yaml  | 2 +-
 challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml | 2 +-
 2 files changed, 2 insertions(+), 2 deletions(-)

$ git add challenges/challenge-20-platform-patterns/gitops/apps

$ git commit -m "Challenge 20 part 1: point the Applications at my repository"
[main 2dd9b32] Challenge 20 part 1: point the Applications at my repository
 2 files changed, 2 insertions(+), 2 deletions(-)

$ git push
To /tmp/tmp.7QoBGpMNUc/gitroot/ref-run/kubernetes-challenges.git
   df800dd..2dd9b32  main -> main

# Steps 6 to 8: Argo CD v3.6.1
$ kubectl --context kind-kc-c20 create namespace argocd
namespace/argocd created

$ kubectl --context kind-kc-c20 apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.1/manifests/install.yaml | tail -n 5
networkpolicy.networking.k8s.io/argocd-dex-server-network-policy serverside-applied
networkpolicy.networking.k8s.io/argocd-notifications-controller-network-policy serverside-applied
networkpolicy.networking.k8s.io/argocd-redis-network-policy serverside-applied
networkpolicy.networking.k8s.io/argocd-repo-server-network-policy serverside-applied
networkpolicy.networking.k8s.io/argocd-server-network-policy serverside-applied

$ kubectl wait --for=condition=Available deployment --all -n argocd --timeout=300s
deployment.apps/argocd-applicationset-controller condition met
deployment.apps/argocd-dex-server condition met
deployment.apps/argocd-notifications-controller condition met
deployment.apps/argocd-redis condition met
deployment.apps/argocd-repo-server condition met
deployment.apps/argocd-server condition met

# Extra (the stand-in, not in the README): the repository Secret, and github.com pointing at the runner for the repo server
$ kubectl --context kind-kc-c20 create secret generic kubernetes-challenges-repo -n argocd --from-literal=type=git --from-literal=url=https://github.com/ref-run/kubernetes-challenges.git --from-literal=insecure=true
secret/kubernetes-challenges-repo created

$ kubectl --context kind-kc-c20 label secret kubernetes-challenges-repo -n argocd argocd.argoproj.io/secret-type=repository
secret/kubernetes-challenges-repo labeled

$ kubectl --context kind-kc-c20 -n argocd patch deployment argocd-repo-server --type=json -p '[{"op":"add","path":"/spec/template/spec/hostAliases","value":[{"ip":"172.18.0.1","hostnames":["github.com"]}]}]'
deployment.apps/argocd-repo-server patched

$ kubectl -n argocd rollout status deployment/argocd-repo-server --timeout=180s
Waiting for deployment "argocd-repo-server" rollout to finish: 0 out of 1 new replicas have been updated...
Waiting for deployment "argocd-repo-server" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "argocd-repo-server" rollout to finish: 1 old replicas are pending termination...
deployment "argocd-repo-server" successfully rolled out

# Step 9: the two Applications
$ kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/gitops/apps/
application.argoproj.io/daftar-dev created
application.argoproj.io/daftar-prod created

# Step 10: kubectl get applications -w, for a minute
$ kubectl get applications -n argocd -w
NAME          SYNC STATUS   HEALTH STATUS
daftar-dev
daftar-prod
daftar-dev
daftar-prod
daftar-dev
daftar-prod
daftar-dev    OutOfSync     Missing
daftar-prod   OutOfSync     Missing
daftar-prod   OutOfSync     Missing
daftar-dev    OutOfSync     Missing
daftar-prod   OutOfSync     Missing
daftar-prod   OutOfSync     Missing
daftar-dev    OutOfSync     Missing
daftar-dev    OutOfSync     Missing
daftar-dev    OutOfSync     Healthy
daftar-prod   Synced        Progressing
daftar-dev    Synced        Progressing
daftar-dev    Synced        Healthy
(exit 124)

# Steps 11 and 12: prod cannot pull daftar-api:1.0.1
$ kubectl get pods -n daftar-prod
NAME                          READY   STATUS         RESTARTS   AGE
daftar-api-65b78c6f76-ggxhj   0/1     ErrImagePull   0          58s
daftar-api-65b78c6f76-v256w   0/1     ErrImagePull   0          58s

$ kubectl describe pods -n daftar-prod | grep -m 3 -i "image"
    Image:          daftar-api:1.0.1
    Image ID:
      Reason:       ErrImagePull

$ kubectl get applications -n argocd
NAME          SYNC STATUS   HEALTH STATUS
daftar-dev    Synced        Healthy
daftar-prod   Synced        Progressing

# Step 13: the prod overlay fixed (newTag 1.0.0), the reference file
$ git diff -- challenges/challenge-20-platform-patterns/gitops/overlays/prod/kustomization.yaml
diff --git a/challenges/challenge-20-platform-patterns/gitops/overlays/prod/kustomization.yaml b/challenges/challenge-20-platform-patterns/gitops/overlays/prod/kustomization.yaml
index b6a9adb..4643a07 100644
--- a/challenges/challenge-20-platform-patterns/gitops/overlays/prod/kustomization.yaml
+++ b/challenges/challenge-20-platform-patterns/gitops/overlays/prod/kustomization.yaml
@@ -7,4 +7,4 @@ replicas:
     count: 2
 images:
   - name: daftar-api
-    newTag: "1.0.1"
+    newTag: "1.0.0"

# Steps 14 to 17
$ kubectl kustomize challenges/challenge-20-platform-patterns/gitops/overlays/prod | grep image:
        image: daftar-api:1.0.0

$ git add challenges/challenge-20-platform-patterns/gitops/overlays/prod

$ git commit -m "Challenge 20 part 1: prod runs the image we have"
[main 8526ec8] Challenge 20 part 1: prod runs the image we have
 1 file changed, 1 insertion(+), 1 deletion(-)

$ git push
To /tmp/tmp.7QoBGpMNUc/gitroot/ref-run/kubernetes-challenges.git
   2dd9b32..8526ec8  main -> main

# Steps 18 and 19: refresh, then prod Synced and Healthy
$ kubectl --context kind-kc-c20 annotate application daftar-prod -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/daftar-prod annotated

$ kubectl get applications -n argocd
NAME          SYNC STATUS   HEALTH STATUS
daftar-dev    Synced        Healthy
daftar-prod   Synced        Healthy

# Steps 20 to 22: my guess (the reference value), committed before the drift
$ cat challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/prediction.json
{ "prod_manual_scale_stays": true }

$ git add challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/prediction.json

$ git commit -m "Challenge 20 part 1: my guess"
[main 2e36fc3] Challenge 20 part 1: my guess
 1 file changed, 1 insertion(+), 1 deletion(-)

# Steps 23 to 25: scale prod by hand, no selfHeal yet
$ kubectl --context kind-kc-c20 scale deployment daftar-api -n daftar-prod --replicas=4
deployment.apps/daftar-api scaled

$ kubectl get applications -n argocd
NAME          SYNC STATUS   HEALTH STATUS
daftar-dev    Synced        Healthy
daftar-prod   OutOfSync     Progressing

$ kubectl get deployment daftar-api -n daftar-prod
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   3/4     4            3           67s

# Step 26: selfHeal: true in daftar-prod.yaml (the reference file, repoURL set to the origin)
$ git diff -- challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml
diff --git a/challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml b/challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml
index cadf42e..669f611 100644
--- a/challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml
+++ b/challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml
@@ -17,5 +17,6 @@ spec:
   syncPolicy:
     automated:
       prune: true
+      selfHeal: true
     syncOptions:
       - CreateNamespace=true

# Steps 27 to 29
$ kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml
application.argoproj.io/daftar-prod configured

$ kubectl --context kind-kc-c20 scale deployment daftar-api -n daftar-prod --replicas=5
deployment.apps/daftar-api scaled

$ kubectl get deployment daftar-api -n daftar-prod -w
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/5     5            2           72s
daftar-api   2/2     5            2           72s
daftar-api   2/2     5            2           72s
daftar-api   2/2     5            2           72s
daftar-api   2/2     2            2           72s
daftar-api   2/2     2            2           103s
daftar-api   2/2     2            2           103s
daftar-api   2/2     2            2           103s
(exit 124)

$ kubectl get deployment daftar-api -n daftar-prod
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           2m12s

# Steps 30 to 32: run.mjs, the facts, the test
$ node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs
context guard: ok (kind-kc-c20)
argocd: quay.io/argoproj/argocd:v3.6.1
repoURL: both Applications read https://github.com/ref-run/kubernetes-challenges.git, the same as origin
prediction: prod_manual_scale_stays true (committed 2e36fc3)
daftar-dev   Synced     Healthy    8526ec8
daftar-prod  Synced     Healthy    8526ec8
prod image: daftar-api:1.0.0
dev: kubectl scale --replicas=3, then wait 30 s
dev after 30 s: replicas 3, sync OutOfSync (the drift stays)
dev: scaled back to 1
prod run 1: kubectl scale --replicas=5, back to 2 after 0.7 s
prod run 2: kubectl scale --replicas=5, back to 2 after 17.1 s
prod run 3: kubectl scale --replicas=5, back to 2 after 54 s
prod: median 17.1 s, ready replicas 2
facts written: c20.p1

$ node toolkit/facts.js c20.p1
c20.p1.apps_healthy                       = 2
c20.p1.apps_synced                        = 2
c20.p1.argocd_version                     = "v3.6.1"
c20.p1.dev_drift_left                     = true
c20.p1.dev_sync_status_after_drift        = "OutOfSync"
c20.p1.git_revision                       = "8526ec8"
c20.p1.prediction_prod_manual_scale_stays = true
c20.p1.prod_drift_reverted                = true
c20.p1.prod_image_tag                     = "1.0.0"
c20.p1.prod_ready_replicas                = 2
c20.p1.prod_revert_s                      = 17.1
c20.p1.repo_matches_origin                = true

$ node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs
✔ files: both Applications name your repository, not YOUR-NAME (7.950624ms)
✔ files: prod has selfHeal, dev does not (3.050595ms)
✔ files: the prod overlay runs the image the node has (newTag 1.0.0) (0.662442ms)
✔ files: prediction.json holds your guess (true or false) (0.398099ms)
✔ git: prediction.json is committed (11.379228ms)
✔ facts: the twelve c20.p1 facts exist (1.423372ms)
✔ facts: both Applications are Synced and Healthy, and repoURL matches your origin (0.629963ms)
✔ facts: dev keeps the drift, prod undoes it within 120 s (0.237787ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 114.777318

$ git add challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/results.md facts.json

$ git commit -m "Challenge 20 part 1: Argo CD and two environments"
[main 0026ec0] Challenge 20 part 1: Argo CD and two environments
 3 files changed, 59 insertions(+), 2 deletions(-)
 create mode 100644 facts.json

$ git push
To /tmp/tmp.7QoBGpMNUc/gitroot/ref-run/kubernetes-challenges.git
   8526ec8..0026ec0  main -> main


==================================================================
```
