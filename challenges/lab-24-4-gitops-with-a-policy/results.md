# Lab 24.4: GitOps with a policy, results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner, kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Node.js 24 and Docker Engine 28.0.4. Run 49283759442 of the workflow k8s-ref-runs-b6 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times are the measurements of a shared runner, not of a laptop.

Done differently from a learner, in one place only: Argo CD reads a GitHub repository, and a CI run has none to push to. The script ran a small git server in a container on the kind network, made `origin` the GitHub style address https://github.com/kapra-reference/kubernetes-challenges.git with a pushInsteadOf rule to that server, gave the Application the http form of the same address, and pointed github.com at the server inside Argo CD's repo-server with hostAliases. Every other step is the README's: the three installs with the CRDs read before and after each, the Application (only the repoURL changed first, then the reference file with self-heal), the policy (the starter, then the reference with Deny for kapra-shop), the plain Secret removed from Git and pruned, a real kubeseal against the real controller, daftar-debug pushed without limits (refused by the policy) and then fixed in Git. The reference findings.md was laid over the starter. Nothing needed a person.

Key numbers: Argo CD v3.6.1, Kyverno v1.20.0, Sealed Secrets 0.41.2; the Application is Synced and Healthy at b122328 (origin/main), self-heal on; a hand scale to 5 went back to 2 in 1.6 s (median of 3); the policy is Deny, refuses a Pod with no limits in kapra-shop (the message names require-requests-limits) and admits it outside, and Argo CD's repo-server restarted fine; daftar-debug runs with limits; daftar-db comes from a SealedSecret; 0 plain Secrets in Git. The test passes (6 of 6); run.mjs measured 9.6 minutes. One surprise: after the fix of daftar-debug was pushed, the Application stayed OutOfSync for more than 5 minutes ("Retrying operation. Attempt #5") and only moved on with the next commit (the README table of lab 24.4 now says so, 2026-12-14: Argo CD keeps retrying the failed operation, so refresh and push one more small commit if it stays OutOfSync).

```text
==================================================================
Before the lab: the cluster, the image, setup.mjs
==================================================================

$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: no cluster kc-c24, nothing to delete

$ node toolkit/cluster.mjs create kc-c24
cluster.mjs: creating kc-c24 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c24-control-plane is Ready
cluster.mjs: current context is now kind-kc-c24
cluster.mjs: done in 45 s

$ kubectl config current-context
kind-kc-c24

$ docker build -t daftar-api:1.0.0 apps/daftar-api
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
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 0.0s done
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 6.29MB / 50.91MB 0.2s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 0B / 447B 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 18.87MB / 50.91MB 0.3s
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 34.60MB / 50.91MB 0.4s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.5s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.4s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.5s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.8s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 4.1s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.8s done
#9 writing image sha256:96379623865f7f0200e1a003b47745b3d14c3d73b26c47012249c693dfd282fa done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.8s

$ kind load docker-image daftar-api:1.0.0 --name kc-c24
Image: "daftar-api:1.0.0" with ID "sha256:96379623865f7f0200e1a003b47745b3d14c3d73b26c47012249c693dfd282fa" not yet present on node "kc-c24-control-plane", loading...

$ node challenges/lab-24-4-gitops-with-a-policy/setup.mjs
context guard: ok (kind-kc-c24)
CRDs on the cluster now: 0
start time: 2026-12-14T12:15:41.384Z (in .lab-start.json)
next: install Argo CD, Kyverno and Sealed Secrets, and read kubectl get crds after each

# the starter test fails on purpose
$ node --test challenges/lab-24-4-gitops-with-a-policy/test.mjs
✖ gitops/apps/kapra-shop.yaml: your repository, and self-heal (3.494548ms)
✖ policy/require-requests-limits.yaml: Deny, for kapra-shop only (2.852811ms)
✖ no plain Secret in the lab's files (11.683787ms)
✖ the shop overlay: a SealedSecret daftar-db, and daftar-debug with requests and limits (0.547891ms)
✖ findings.md: every blank filled in, and the refusal quoted (0.341466ms)
✖ facts: the tools, the sync, self-heal, the policy and the secret (0.817327ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 138.846348

✖ failing tests:

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:26:1
✖ gitops/apps/kapra-shop.yaml: your repository, and self-heal (3.494548ms)
  AssertionError [ERR_ASSERTION]: put your repository in repoURL
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:28:10)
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

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:32:1
✖ policy/require-requests-limits.yaml: Deny, for kapra-shop only (2.852811ms)
  AssertionError [ERR_ASSERTION]: the policy only audits: set validationActions to [Deny]
  + actual - expected
  
    [
  +   'Audit'
  -   'Deny'
    ]
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:34:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async startSubtestAfterBootstrap (node:internal/test_runner/harness:387:3) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'Audit' ],
    expected: [ 'Deny' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:40:1
✖ no plain Secret in the lab's files (11.683787ms)
  AssertionError [ERR_ASSERTION]: a plain Secret is in Git: gitops/overlays/shop/db-secret.yaml; git rm it and seal the password instead
  + actual - expected
  
  + [
  +   'gitops/overlays/shop/db-secret.yaml'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:42:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'gitops/overlays/shop/db-secret.yaml' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:45:1
✖ the shop overlay: a SealedSecret daftar-db, and daftar-debug with requests and limits (0.547891ms)
  AssertionError [ERR_ASSERTION]: gitops/overlays/shop/sealed-db.yaml is missing: seal the password with kubeseal
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:47:10)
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

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:59:1
✖ findings.md: every blank filled in, and the refusal quoted (0.341466ms)
  AssertionError [ERR_ASSERTION]: fill in every ____ in findings.md
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:61:10)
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

test at challenges/lab-24-4-gitops-with-a-policy/test.mjs:85:1
✖ facts: the tools, the sync, self-heal, the policy and the secret (0.817327ms)
  AssertionError [ERR_ASSERTION]: l24.4.argocd_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.kyverno_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.sealed_secrets_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.repo_matches_origin is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.app_synced is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.app_healthy is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.revision_is_origin_main is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.self_heal is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.policy_actions is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.nolimits_refused_in_shop is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.outside_admitted is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.argocd_restart_ok is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.debug_ready_with_limits is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.debug_in_app is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.secret_from_sealed is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.plain_secrets_in_git is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.git_revision is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.drift_revert_s is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.refusal_message_seen is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  l24.4.minutes is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs
  + actual - expected
  
  + [
  +   'l24.4.argocd_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.kyverno_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.sealed_secrets_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.repo_matches_origin is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.app_synced is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.app_healthy is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.revision_is_origin_main is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.self_heal is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.policy_actions is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.nolimits_refused_in_shop is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.outside_admitted is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.argocd_restart_ok is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.debug_ready_with_limits is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.debug_in_app is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.secret_from_sealed is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.plain_secrets_in_git is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.git_revision is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.drift_revert_s is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.refusal_message_seen is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs',
  +   'l24.4.minutes is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-24-4-gitops-with-a-policy/test.mjs:100:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l24.4.argocd_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.kyverno_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.sealed_secrets_version is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.repo_matches_origin is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.app_synced is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.app_healthy is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.revision_is_origin_main is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.self_heal is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.policy_actions is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.nolimits_refused_in_shop is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.outside_admitted is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.argocd_restart_ok is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.debug_ready_with_limits is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.debug_in_app is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.secret_from_sealed is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.plain_secrets_in_git is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.git_revision is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.drift_revert_s is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.refusal_message_seen is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs', 'l24.4.minutes is missing: run node challenges/lab-24-4-gitops-with-a-policy/run.mjs' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)


==================================================================
Install the three tools, reading the CRDs before and after each
==================================================================

$ kubectl get crds
No resources found

$ kubectl --context kind-kc-c24 create namespace argocd
namespace/argocd created

$ kubectl --context kind-kc-c24 apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.1/manifests/install.yaml
customresourcedefinition.apiextensions.k8s.io/applications.argoproj.io serverside-applied
customresourcedefinition.apiextensions.k8s.io/applicationsets.argoproj.io serverside-applied
customresourcedefinition.apiextensions.k8s.io/appprojects.argoproj.io serverside-applied
serviceaccount/argocd-application-controller serverside-applied
serviceaccount/argocd-applicationset-controller serverside-applied
serviceaccount/argocd-dex-server serverside-applied
serviceaccount/argocd-notifications-controller serverside-applied
serviceaccount/argocd-redis serverside-applied
serviceaccount/argocd-repo-server serverside-applied
serviceaccount/argocd-server serverside-applied
role.rbac.authorization.k8s.io/argocd-application-controller serverside-applied
role.rbac.authorization.k8s.io/argocd-applicationset-controller serverside-applied
role.rbac.authorization.k8s.io/argocd-dex-server serverside-applied
role.rbac.authorization.k8s.io/argocd-notifications-controller serverside-applied
role.rbac.authorization.k8s.io/argocd-redis serverside-applied
role.rbac.authorization.k8s.io/argocd-server serverside-applied
clusterrole.rbac.authorization.k8s.io/argocd-application-controller serverside-applied
clusterrole.rbac.authorization.k8s.io/argocd-applicationset-controller serverside-applied
clusterrole.rbac.authorization.k8s.io/argocd-server serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-application-controller serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-applicationset-controller serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-dex-server serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-notifications-controller serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-redis serverside-applied
rolebinding.rbac.authorization.k8s.io/argocd-server serverside-applied
clusterrolebinding.rbac.authorization.k8s.io/argocd-application-controller serverside-applied
clusterrolebinding.rbac.authorization.k8s.io/argocd-applicationset-controller serverside-applied
clusterrolebinding.rbac.authorization.k8s.io/argocd-server serverside-applied
configmap/argocd-cm serverside-applied
configmap/argocd-cmd-params-cm serverside-applied
configmap/argocd-gpg-keys-cm serverside-applied
configmap/argocd-notifications-cm serverside-applied
configmap/argocd-rbac-cm serverside-applied
configmap/argocd-ssh-known-hosts-cm serverside-applied
configmap/argocd-tls-certs-cm serverside-applied
secret/argocd-notifications-secret serverside-applied
secret/argocd-secret serverside-applied
service/argocd-application-controller serverside-applied
service/argocd-applicationset-controller serverside-applied
service/argocd-dex-server serverside-applied
service/argocd-metrics serverside-applied
service/argocd-notifications-controller-metrics serverside-applied
service/argocd-redis serverside-applied
service/argocd-repo-server serverside-applied
service/argocd-server serverside-applied
service/argocd-server-metrics serverside-applied
deployment.apps/argocd-applicationset-controller serverside-applied
deployment.apps/argocd-dex-server serverside-applied
deployment.apps/argocd-notifications-controller serverside-applied
deployment.apps/argocd-redis serverside-applied
deployment.apps/argocd-repo-server serverside-applied
deployment.apps/argocd-server serverside-applied
statefulset.apps/argocd-application-controller serverside-applied
networkpolicy.networking.k8s.io/argocd-application-controller-network-policy serverside-applied
networkpolicy.networking.k8s.io/argocd-applicationset-controller-network-policy serverside-applied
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

$ kubectl rollout status statefulset/argocd-application-controller -n argocd --timeout=300s
partitioned roll out complete: 1 new pods have been updated...

$ kubectl get crds
NAME                          SCOPE        VERSIONS            CREATED AT
applications.argoproj.io      Namespaced   v1alpha1(storage)   2026-12-14T12:15:42Z
applicationsets.argoproj.io   Namespaced   v1alpha1(storage)   2026-12-14T12:15:42Z
appprojects.argoproj.io       Namespaced   v1alpha1(storage)   2026-12-14T12:15:43Z

$ kubectl --context kind-kc-c24 create -f https://github.com/kyverno/kyverno/releases/download/v1.20.0/install.yaml
namespace/kyverno created
serviceaccount/kyverno-admission-controller created
serviceaccount/kyverno-background-controller created
serviceaccount/kyverno-cleanup-controller created
serviceaccount/kyverno-reports-controller created
configmap/kyverno created
configmap/kyverno-metrics created
customresourcedefinition.apiextensions.k8s.io/cleanuppolicies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/clustercleanuppolicies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/clusterpolicies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/globalcontextentries.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/policyexceptions.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/updaterequests.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/clusterephemeralreports.reports.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/ephemeralreports.reports.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/clusterpolicyreports.wgpolicyk8s.io created
customresourcedefinition.apiextensions.k8s.io/policyreports.wgpolicyk8s.io created
customresourcedefinition.apiextensions.k8s.io/deletingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/generatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/imagevalidatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/mutatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/namespaceddeletingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/namespacedgeneratingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/namespacedimagevalidatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/namespacedmutatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/namespacedvalidatingpolicies.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/policyexceptions.policies.kyverno.io created
customresourcedefinition.apiextensions.k8s.io/validatingpolicies.policies.kyverno.io created
clusterrole.rbac.authorization.k8s.io/kyverno:admission-controller created
clusterrole.rbac.authorization.k8s.io/kyverno:admission-controller:core created
clusterrole.rbac.authorization.k8s.io/kyverno:background-controller created
clusterrole.rbac.authorization.k8s.io/kyverno:background-controller:core created
clusterrole.rbac.authorization.k8s.io/kyverno:cleanup-controller created
clusterrole.rbac.authorization.k8s.io/kyverno:cleanup-controller:core created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:admin:policies created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:view:policies created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:admin:policyreports created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:view:policyreports created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:admin:reports created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:view:reports created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:admin:updaterequests created
clusterrole.rbac.authorization.k8s.io/kyverno:rbac:view:updaterequests created
clusterrole.rbac.authorization.k8s.io/kyverno:reports-controller created
clusterrole.rbac.authorization.k8s.io/kyverno:reports-controller:core created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:admission-controller created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:admission-controller:view created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:background-controller created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:background-controller:view created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:cleanup-controller created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:reports-controller created
clusterrolebinding.rbac.authorization.k8s.io/kyverno:reports-controller:view created
role.rbac.authorization.k8s.io/kyverno:admission-controller created
role.rbac.authorization.k8s.io/kyverno:background-controller created
role.rbac.authorization.k8s.io/kyverno:cleanup-controller created
role.rbac.authorization.k8s.io/kyverno:reports-controller created
rolebinding.rbac.authorization.k8s.io/kyverno:admission-controller created
rolebinding.rbac.authorization.k8s.io/kyverno:background-controller created
rolebinding.rbac.authorization.k8s.io/kyverno:cleanup-controller created
rolebinding.rbac.authorization.k8s.io/kyverno:reports-controller created
service/kyverno-svc created
service/kyverno-svc-metrics created
service/kyverno-background-controller-metrics created
service/kyverno-cleanup-controller created
service/kyverno-cleanup-controller-metrics created
service/kyverno-reports-controller-metrics created
deployment.apps/kyverno-admission-controller created
deployment.apps/kyverno-background-controller created
deployment.apps/kyverno-cleanup-controller created
deployment.apps/kyverno-reports-controller created

$ kubectl wait --for=condition=Available deployment --all -n kyverno --timeout=300s
deployment.apps/kyverno-admission-controller condition met
deployment.apps/kyverno-background-controller condition met
deployment.apps/kyverno-cleanup-controller condition met
deployment.apps/kyverno-reports-controller condition met

$ kubectl get crds
NAME                                                    SCOPE        VERSIONS                       CREATED AT
applications.argoproj.io                                Namespaced   v1alpha1(storage)              2026-12-14T12:15:42Z
applicationsets.argoproj.io                             Namespaced   v1alpha1(storage)              2026-12-14T12:15:42Z
appprojects.argoproj.io                                 Namespaced   v1alpha1(storage)              2026-12-14T12:15:43Z
cleanuppolicies.kyverno.io                              Namespaced   v2(storage),v2beta1            2026-12-14T12:16:31Z
clustercleanuppolicies.kyverno.io                       Cluster      v2(storage),v2beta1            2026-12-14T12:16:31Z
clusterephemeralreports.reports.kyverno.io              Cluster      v1(storage)                    2026-12-14T12:16:32Z
clusterpolicies.kyverno.io                              Cluster      v1(storage),v2beta1            2026-12-14T12:16:31Z
clusterpolicyreports.wgpolicyk8s.io                     Cluster      v1alpha2(storage)              2026-12-14T12:16:32Z
deletingpolicies.policies.kyverno.io                    Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
ephemeralreports.reports.kyverno.io                     Namespaced   v1(storage)                    2026-12-14T12:16:32Z
generatingpolicies.policies.kyverno.io                  Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
globalcontextentries.kyverno.io                         Cluster      v2,v2alpha1,v2beta1(storage)   2026-12-14T12:16:31Z
imagevalidatingpolicies.policies.kyverno.io             Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
mutatingpolicies.policies.kyverno.io                    Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
namespaceddeletingpolicies.policies.kyverno.io          Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedgeneratingpolicies.policies.kyverno.io        Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedimagevalidatingpolicies.policies.kyverno.io   Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedmutatingpolicies.policies.kyverno.io          Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:34Z
namespacedvalidatingpolicies.policies.kyverno.io        Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:34Z
policies.kyverno.io                                     Namespaced   v1(storage),v2beta1            2026-12-14T12:16:32Z
policyexceptions.kyverno.io                             Namespaced   v2(storage),v2beta1            2026-12-14T12:16:32Z
policyexceptions.policies.kyverno.io                    Namespaced   v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:34Z
policyreports.wgpolicyk8s.io                            Namespaced   v1alpha2(storage)              2026-12-14T12:16:33Z
updaterequests.kyverno.io                               Namespaced   v2(storage)                    2026-12-14T12:16:32Z
validatingpolicies.policies.kyverno.io                  Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:34Z

$ kubectl --context kind-kc-c24 apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml
clusterrole.rbac.authorization.k8s.io/secrets-unsealer created
serviceaccount/sealed-secrets-controller created
deployment.apps/sealed-secrets-controller created
rolebinding.rbac.authorization.k8s.io/sealed-secrets-service-proxier created
rolebinding.rbac.authorization.k8s.io/sealed-secrets-controller created
role.rbac.authorization.k8s.io/sealed-secrets-key-admin created
customresourcedefinition.apiextensions.k8s.io/sealedsecrets.bitnami.com created
service/sealed-secrets-controller created
role.rbac.authorization.k8s.io/sealed-secrets-service-proxier created
service/sealed-secrets-controller-metrics created
clusterrolebinding.rbac.authorization.k8s.io/sealed-secrets-controller created

$ kubectl rollout status deployment/sealed-secrets-controller -n kube-system --timeout=180s
Waiting for deployment "sealed-secrets-controller" rollout to finish: 0 of 1 updated replicas are available...
Waiting for deployment "sealed-secrets-controller" rollout to finish: 0 of 1 updated replicas are available...
deployment "sealed-secrets-controller" successfully rolled out

$ kubectl get crds
NAME                                                    SCOPE        VERSIONS                       CREATED AT
applications.argoproj.io                                Namespaced   v1alpha1(storage)              2026-12-14T12:15:42Z
applicationsets.argoproj.io                             Namespaced   v1alpha1(storage)              2026-12-14T12:15:42Z
appprojects.argoproj.io                                 Namespaced   v1alpha1(storage)              2026-12-14T12:15:43Z
cleanuppolicies.kyverno.io                              Namespaced   v2(storage),v2beta1            2026-12-14T12:16:31Z
clustercleanuppolicies.kyverno.io                       Cluster      v2(storage),v2beta1            2026-12-14T12:16:31Z
clusterephemeralreports.reports.kyverno.io              Cluster      v1(storage)                    2026-12-14T12:16:32Z
clusterpolicies.kyverno.io                              Cluster      v1(storage),v2beta1            2026-12-14T12:16:31Z
clusterpolicyreports.wgpolicyk8s.io                     Cluster      v1alpha2(storage)              2026-12-14T12:16:32Z
deletingpolicies.policies.kyverno.io                    Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
ephemeralreports.reports.kyverno.io                     Namespaced   v1(storage)                    2026-12-14T12:16:32Z
generatingpolicies.policies.kyverno.io                  Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
globalcontextentries.kyverno.io                         Cluster      v2,v2alpha1,v2beta1(storage)   2026-12-14T12:16:31Z
imagevalidatingpolicies.policies.kyverno.io             Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
mutatingpolicies.policies.kyverno.io                    Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:33Z
namespaceddeletingpolicies.policies.kyverno.io          Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedgeneratingpolicies.policies.kyverno.io        Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedimagevalidatingpolicies.policies.kyverno.io   Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:33Z
namespacedmutatingpolicies.policies.kyverno.io          Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:34Z
namespacedvalidatingpolicies.policies.kyverno.io        Namespaced   v1,v1beta1(storage)            2026-12-14T12:16:34Z
policies.kyverno.io                                     Namespaced   v1(storage),v2beta1            2026-12-14T12:16:32Z
policyexceptions.kyverno.io                             Namespaced   v2(storage),v2beta1            2026-12-14T12:16:32Z
policyexceptions.policies.kyverno.io                    Namespaced   v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:34Z
policyreports.wgpolicyk8s.io                            Namespaced   v1alpha2(storage)              2026-12-14T12:16:33Z
sealedsecrets.bitnami.com                               Namespaced   v1alpha1(storage)              2026-12-14T12:17:01Z
updaterequests.kyverno.io                               Namespaced   v2(storage)                    2026-12-14T12:16:32Z
validatingpolicies.policies.kyverno.io                  Cluster      v1,v1alpha1,v1beta1(storage)   2026-12-14T12:16:34Z

$ kubectl get pods -A
NAMESPACE            NAME                                                READY   STATUS    RESTARTS   AGE
argocd               argocd-application-controller-0                     1/1     Running   0          109s
argocd               argocd-applicationset-controller-794bb95c9d-wsmfz   1/1     Running   0          110s
argocd               argocd-dex-server-66cf64bfcf-qrvn6                  1/1     Running   0          110s
argocd               argocd-notifications-controller-5878c8d644-q6wrd    1/1     Running   0          110s
argocd               argocd-redis-5869b7547-nrgrw                        1/1     Running   0          110s
argocd               argocd-repo-server-7d55cc466b-l7zcc                 1/1     Running   0          110s
argocd               argocd-server-85b849c688-hpgg5                      1/1     Running   0          110s
kube-system          coredns-559f6c778d-kktwm                            1/1     Running   0          2m18s
kube-system          coredns-559f6c778d-whff5                            1/1     Running   0          2m18s
kube-system          etcd-kc-c24-control-plane                           1/1     Running   0          2m26s
kube-system          kindnet-qcb75                                       1/1     Running   0          2m19s
kube-system          kube-apiserver-kc-c24-control-plane                 1/1     Running   0          2m26s
kube-system          kube-controller-manager-kc-c24-control-plane        1/1     Running   0          2m26s
kube-system          kube-proxy-gd42h                                    1/1     Running   0          2m19s
kube-system          kube-scheduler-kc-c24-control-plane                 1/1     Running   0          2m26s
kube-system          sealed-secrets-controller-68b754c44c-k7k96          1/1     Running   0          33s
kyverno              kyverno-admission-controller-6c59d5ff79-k4tpl       1/1     Running   0          59s
kyverno              kyverno-background-controller-7489fd7988-bt7zm      1/1     Running   0          59s
kyverno              kyverno-cleanup-controller-5b99ccbbb5-gbrn5         1/1     Running   0          58s
kyverno              kyverno-reports-controller-594d5d588c-m7nq2         1/1     Running   0          58s
local-path-storage   local-path-provisioner-75f7fc7dc5-v52fs             1/1     Running   0          2m18s


==================================================================
Your repository: the git server of this run (the stand-in for GitHub)
==================================================================

$ git init -q --bare -b main /tmp/tmp.7Lajoqxyze/gitsrv/git/kapra-reference/kubernetes-challenges.git

$ git -C /tmp/tmp.7Lajoqxyze/gitsrv/git/kapra-reference/kubernetes-challenges.git config http.receivepack true

$ chmod -R a+rwX /tmp/tmp.7Lajoqxyze/gitsrv

$ docker run -d --name kc-gitsrv --network kind -v /tmp/tmp.7Lajoqxyze/gitsrv/git:/srv/git -v /tmp/tmp.7Lajoqxyze/gitsrv/conf:/conf:ro alpine:3.21 sh /conf/start.sh
Unable to find image 'alpine:3.21' locally
3.21: Pulling from library/alpine
871d48e9bf6b: Pulling fs layer
871d48e9bf6b: Download complete
871d48e9bf6b: Pull complete
Digest: sha256:bc21487101ae47172509130ee1092cc273a831968d64b617776d1f69c81e42ab
Status: Downloaded newer image for alpine:3.21
b16984eddd29b4874953978f74c6a91920186b0278a051f967a1d24056f1d9c7

git server address on the kind network: 172.18.0.3

$ docker logs kc-gitsrv
git-http-backend: /usr/libexec/git-core/git-http-backend

# origin is the GitHub style URL; git push goes to the git server (pushInsteadOf)
$ git remote add origin https://github.com/kapra-reference/kubernetes-challenges.git

$ git config url."http://172.18.0.3/kapra-reference/kubernetes-challenges.git".pushInsteadOf "https://github.com/kapra-reference/kubernetes-challenges.git"

$ git config http.postBuffer 524288000

$ git remote get-url origin
https://github.com/kapra-reference/kubernetes-challenges.git

$ git push -u origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
 * [new branch]      main -> main
branch 'main' set up to track 'origin/main'.

$ git rev-parse --short=7 origin/main
2404aea

# Argo CD's repo-server resolves github.com to the git server (see the top of this script)
$ kubectl --context kind-kc-c24 patch deployment argocd-repo-server -n argocd --type=json -p '[{"op":"add","path":"/spec/template/spec/hostAliases","value":[{"ip":"172.18.0.3","hostnames":["github.com"]}]}]'
deployment.apps/argocd-repo-server patched

$ kubectl rollout status deployment/argocd-repo-server -n argocd --timeout=180s
Waiting for deployment "argocd-repo-server" rollout to finish: 0 out of 1 new replicas have been updated...
Waiting for deployment "argocd-repo-server" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "argocd-repo-server" rollout to finish: 1 old replicas are pending termination...
deployment "argocd-repo-server" successfully rolled out

$ kubectl exec -n argocd deployment/argocd-repo-server -- cat /etc/hosts
Defaulted container "argocd-repo-server" out of: argocd-repo-server, copyutil (init)
# Kubernetes-managed hosts file.
127.0.0.1	localhost
::1	localhost ip6-localhost ip6-loopback
fe00::0	ip6-localnet
fe00::0	ip6-mcastprefix
fe00::1	ip6-allnodes
fe00::2	ip6-allrouters
10.244.0.17	argocd-repo-server-6bbc4c77b6-xjhzv

# Entries added by HostAliases.
172.18.0.3	github.com


==================================================================
The Application: your repository first, then self-heal
==================================================================

# the starter Application: only the repoURL is changed, to your repository
$ sed -i 's#https://github.com/YOUR-NAME/kubernetes-challenges.git#http://github.com/kapra-reference/kubernetes-challenges.git#' challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml

$ git diff -- challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
diff --git a/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml b/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
index 60dde5f..a4f8b86 100644
--- a/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
+++ b/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
@@ -8,7 +8,7 @@ metadata:
 spec:
   project: default
   source:
-    repoURL: https://github.com/YOUR-NAME/kubernetes-challenges.git
+    repoURL: http://github.com/kapra-reference/kubernetes-challenges.git
     targetRevision: main
     path: challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop
   destination:

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
application.argoproj.io/kapra-shop created

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

# Synced and Healthy at 2404aeae8ca40df21b9f084f6e4ed96380f9dd09

$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   Synced        Healthy

$ kubectl get deployment -n kapra-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           2s

# no self-heal yet: a hand scale stays
$ kubectl --context kind-kc-c24 scale deployment daftar-api -n kapra-shop --replicas=5
deployment.apps/daftar-api scaled

$ kubectl get deployment daftar-api -n kapra-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   5/5     5            5           47s

# the fix: the reference Application (self-heal on). Its repoURL is the same one.
$ cp challenges/lab-24-4-gitops-with-a-policy/reference/gitops/apps/kapra-shop.yaml challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml

$ sed -i 's#https://github.com/kapra-reference/kubernetes-challenges.git#http://github.com/kapra-reference/kubernetes-challenges.git#' challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml

$ git diff -- challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
diff --git a/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml b/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
index 60dde5f..1703953 100644
--- a/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
+++ b/challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
@@ -8,7 +8,7 @@ metadata:
 spec:
   project: default
   source:
-    repoURL: https://github.com/YOUR-NAME/kubernetes-challenges.git
+    repoURL: http://github.com/kapra-reference/kubernetes-challenges.git
     targetRevision: main
     path: challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop
   destination:
@@ -17,5 +17,6 @@ spec:
   syncPolicy:
     automated:
       prune: true
+      selfHeal: true
     syncOptions:
       - CreateNamespace=true

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-4-gitops-with-a-policy/gitops/apps/kapra-shop.yaml
application.argoproj.io/kapra-shop configured

$ kubectl get deployment daftar-api -n kapra-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           50s

$ git add challenges/lab-24-4-gitops-with-a-policy && git commit -m "Lab 24.4: your repository and self-heal in the Application"
[main eec55b7] Lab 24.4: your repository and self-heal in the Application
 1 file changed, 2 insertions(+), 1 deletion(-)


==================================================================
The policy: Deny, for kapra-shop only
==================================================================

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
validatingpolicy.policies.kyverno.io/require-requests-limits created

$ kubectl get validatingpolicies.policies.kyverno.io
NAME                      AGE   READY
require-requests-limits   0s    

# the fix: the reference policy
$ cp challenges/lab-24-4-gitops-with-a-policy/reference/policy/require-requests-limits.yaml challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml

$ git diff -- challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
diff --git a/challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml b/challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
index fcbff82..044e53b 100644
--- a/challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
+++ b/challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
@@ -1,4 +1,4 @@
-# Kapra's admission policy: every container sets CPU and memory requests and limits (chapter 20.5).
+# Reference answer for lab 24.4: Deny, for the namespace kapra-shop only.
 apiVersion: policies.kyverno.io/v1
 kind: ValidatingPolicy
 metadata:
@@ -7,11 +7,16 @@ metadata:
     kc.challenge: "24"
 spec:
   validationActions:
-    - Audit
+    - Deny
   autogen:
     podControllers:
       controllers: [deployments, statefulsets, jobs, cronjobs]
   matchConstraints:
+    namespaceSelector:
+      matchExpressions:
+        - key: kubernetes.io/metadata.name
+          operator: In
+          values: [kapra-shop]
     resourceRules:
       - apiGroups: ['']
         apiVersions: [v1]

$ kubectl --context kind-kc-c24 apply -f challenges/lab-24-4-gitops-with-a-policy/policy/require-requests-limits.yaml
validatingpolicy.policies.kyverno.io/require-requests-limits configured

$ kubectl get validatingpolicies.policies.kyverno.io require-requests-limits -o yaml
apiVersion: policies.kyverno.io/v1
kind: ValidatingPolicy
metadata:
  annotations:
    kubectl.kubernetes.io/last-applied-configuration: |
      {"apiVersion":"policies.kyverno.io/v1","kind":"ValidatingPolicy","metadata":{"annotations":{},"labels":{"kc.challenge":"24"},"name":"require-requests-limits"},"spec":{"autogen":{"podControllers":{"controllers":["deployments","statefulsets","jobs","cronjobs"]}},"matchConstraints":{"namespaceSelector":{"matchExpressions":[{"key":"kubernetes.io/metadata.name","operator":"In","values":["kapra-shop"]}]},"resourceRules":[{"apiGroups":[""],"apiVersions":["v1"],"operations":["CREATE","UPDATE"],"resources":["pods"]}]},"validationActions":["Deny"],"validations":[{"expression":"variables.allContainers.all(c, has(c.resources) \u0026\u0026 has(c.resources.requests) \u0026\u0026 has(c.resources.requests.cpu) \u0026\u0026 has(c.resources.requests.memory) \u0026\u0026 has(c.resources.limits) \u0026\u0026 has(c.resources.limits.cpu) \u0026\u0026 has(c.resources.limits.memory))","message":"Every container needs CPU and memory requests and limits."}],"variables":[{"expression":"object.spec.containers + object.spec.?initContainers.orValue([])","name":"allContainers"}]}}
  creationTimestamp: "2026-12-14T12:18:47Z"
  generation: 2
  labels:
    kc.challenge: "24"
  name: require-requests-limits
  resourceVersion: "1985"
  uid: de1276c3-40b0-434f-8e52-9de0677664c0
spec:
  autogen:
    podControllers:
      controllers:
      - deployments
      - statefulsets
      - jobs
      - cronjobs
  matchConstraints:
    namespaceSelector:
      matchExpressions:
      - key: kubernetes.io/metadata.name
        operator: In
        values:
        - kapra-shop
    resourceRules:
    - apiGroups:
      - ""
      apiVersions:
      - v1
      operations:
      - CREATE
      - UPDATE
      resources:
      - pods
  validationActions:
  - Deny
  validations:
  - expression: variables.allContainers.all(c, has(c.resources) && has(c.resources.requests)
      && has(c.resources.requests.cpu) && has(c.resources.requests.memory) && has(c.resources.limits)
      && has(c.resources.limits.cpu) && has(c.resources.limits.memory))
    message: Every container needs CPU and memory requests and limits.
  variables:
  - expression: object.spec.containers + object.spec.?initContainers.orValue([])
    name: allContainers
status:
  autogen:
    configs:
      cronjobs:
        spec:
          autogen:
            podControllers:
              controllers:
              - deployments
              - statefulsets
              - jobs
              - cronjobs
          matchConstraints:
            namespaceSelector:
              matchExpressions:
              - key: kubernetes.io/metadata.name
                operator: In
                values:
                - kapra-shop
            resourceRules:
            - apiGroups:
              - batch
              apiVersions:
              - v1
              operations:
              - CREATE
              - UPDATE
              resources:
              - cronjobs
          validationActions:
          - Deny
          validations:
          - expression: variables.allContainers.all(c, has(c.resources) && has(c.resources.requests)
              && has(c.resources.requests.cpu) && has(c.resources.requests.memory)
              && has(c.resources.limits) && has(c.resources.limits.cpu) && has(c.resources.limits.memory))
            message: Every container needs CPU and memory requests and limits.
          variables:
          - expression: object.spec.jobTemplate.spec.template.spec.containers + object.spec.jobTemplate.spec.template.spec.?initContainers.orValue([])
            name: allContainers
        targets:
        - group: batch
          kind: CronJob
          resource: cronjobs
          version: v1
      defaults:
        spec:
          autogen:
            podControllers:
              controllers:
              - deployments
              - statefulsets
              - jobs
              - cronjobs
          matchConstraints:
            namespaceSelector:
              matchExpressions:
              - key: kubernetes.io/metadata.name
                operator: In
                values:
                - kapra-shop
            resourceRules:
            - apiGroups:
              - apps
              apiVersions:
              - v1
              operations:
              - CREATE
              - UPDATE
              resources:
              - deployments
              - statefulsets
            - apiGroups:
              - batch
              apiVersions:
              - v1
              operations:
              - CREATE
              - UPDATE
              resources:
              - jobs
          validationActions:
          - Deny
          validations:
          - expression: variables.allContainers.all(c, has(c.resources) && has(c.resources.requests)
              && has(c.resources.requests.cpu) && has(c.resources.requests.memory)
              && has(c.resources.limits) && has(c.resources.limits.cpu) && has(c.resources.limits.memory))
            message: Every container needs CPU and memory requests and limits.
          variables:
          - expression: object.spec.template.spec.containers + object.spec.template.spec.?initContainers.orValue([])
            name: allContainers
        targets:
        - group: apps
          kind: Deployment
          resource: deployments
          version: v1
        - group: apps
          kind: StatefulSet
          resource: statefulsets
          version: v1
        - group: batch
          kind: Job
          resource: jobs
          version: v1
  conditionStatus:
    conditions:
    - lastTransitionTime: "2026-12-14T12:18:47Z"
      message: Webhook configured.
      reason: Succeeded
      status: "True"
      type: WebhookConfigured
    - lastTransitionTime: "2026-12-14T12:18:47Z"
      message: Policy is ready for reporting.
      reason: Succeeded
      status: "True"
      type: RBACPermissionsGranted
    message: 'skip generating ValidatingAdmissionPolicy: not enabled.'
    ready: true
  generated: false

$ git add challenges/lab-24-4-gitops-with-a-policy && git commit -m "Lab 24.4: the policy denies, for kapra-shop only"
[main 3ab3a73] Lab 24.4: the policy denies, for kapra-shop only
 1 file changed, 7 insertions(+), 2 deletions(-)


==================================================================
The secret: out of Git first, then sealed
==================================================================

# step 1: the plain Secret leaves Git, the sync prunes it
$ git rm challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/db-secret.yaml
rm 'challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/db-secret.yaml'

$ sed -i '/db-secret.yaml/d' challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml

$ cat challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: kapra-shop
resources:
  - ../../base
replicas:
  - name: daftar-api
    count: 2

$ git add challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml && git commit -m "Lab 24.4: remove the plain Secret from Git"
[main 957b811] Lab 24.4: remove the plain Secret from Git
 2 files changed, 10 deletions(-)
 delete mode 100644 challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/db-secret.yaml

$ git push origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
   2404aea..957b811  main -> main

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

# Synced and Healthy at 957b8118069cdf84b328802f4bcee73e509c20fc

$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   Synced        Healthy

$ kubectl get secret -n kapra-shop
No resources found in kapra-shop namespace.

# step 2: seal the password (kubeseal asks the controller for its public key)
$ kubectl --context kind-kc-c24 create secret generic daftar-db -n kapra-shop --from-literal=DB_PASSWORD=lab-only-not-real-2 --dry-run=client -o yaml | kubeseal --context kind-kc-c24 --format yaml > challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/sealed-db.yaml

$ grep -c 'kind: SealedSecret' challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/sealed-db.yaml
1

$ sed -i 's#  - ../../base#  - ../../base\n  - sealed-db.yaml#' challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml

$ cat challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: kapra-shop
resources:
  - ../../base
  - sealed-db.yaml
replicas:
  - name: daftar-api
    count: 2

$ git add challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop && git commit -m "Lab 24.4: the password as a SealedSecret"
[main 5d4d2a3] Lab 24.4: the password as a SealedSecret
 2 files changed, 14 insertions(+)
 create mode 100644 challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/sealed-db.yaml

$ git push origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
   957b811..5d4d2a3  main -> main

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

# Synced and Healthy at 5d4d2a384d8d165314a0fffca2177142a18be941

$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   Synced        Healthy

$ kubectl get sealedsecret,secret -n kapra-shop
NAME                                 AGE
sealedsecret.bitnami.com/daftar-db   5s

NAME               TYPE     DATA   AGE
secret/daftar-db   Opaque   1      5s

$ kubectl get secret daftar-db -n kapra-shop -o jsonpath='{.metadata.ownerReferences[*].kind}'
SealedSecret


==================================================================
daftar-debug: pushed once without limits, then fixed in Git
==================================================================

# step 1: starter/debug.yaml as it is, listed in the overlay
$ cp challenges/lab-24-4-gitops-with-a-policy/starter/debug.yaml challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml

$ sed -i 's#  - sealed-db.yaml#  - sealed-db.yaml\n  - debug.yaml#' challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml

$ cat challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: kapra-shop
resources:
  - ../../base
  - sealed-db.yaml
  - debug.yaml
replicas:
  - name: daftar-api
    count: 2

$ git add challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop && git commit -m "Lab 24.4: add daftar-debug"
[main ef0750d] Lab 24.4: add daftar-debug
 2 files changed, 28 insertions(+)
 create mode 100644 challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml

$ git push origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
   5d4d2a3..ef0750d  main -> main

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

$ kubectl get application kapra-shop -n argocd -o jsonpath='{.status.operationState.phase}{"\n"}{.status.operationState.message}{"\n"}'
Running
one or more synchronization tasks completed unsuccessfully, reason: admission webhook "vpol.validate.kyverno.svc-fail" denied the request: Policy require-requests-limits failed: Every container needs CPU and memory requests and limits.. Retrying attempt #1 at 2026-12-14T12:19:35Z.

$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   OutOfSync     Healthy

$ kubectl get deployment -n kapra-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           98s

# step 2: the fix in Git: requests and limits on daftar-debug (the reference file), as a new commit
$ cp challenges/lab-24-4-gitops-with-a-policy/reference/gitops/overlays/shop/debug.yaml challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml

$ git diff -- challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml
diff --git a/challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml b/challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml
index eb46c49..a009373 100644
--- a/challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml
+++ b/challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/debug.yaml
@@ -1,5 +1,4 @@
-# A teammate's debug Deployment for the shop. It sets no requests or limits.
-# Copy it to gitops/overlays/shop/debug.yaml and list it in the overlay.
+# Reference answer for lab 24.4: the debug Deployment with its requests and limits.
 apiVersion: apps/v1
 kind: Deployment
 metadata:
@@ -25,3 +24,10 @@ spec:
           ports:
             - name: http
               containerPort: 8080
+          resources:
+            requests:
+              cpu: 50m
+              memory: 64Mi
+            limits:
+              cpu: 200m
+              memory: 128Mi

$ git add challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop && git commit -m "Lab 24.4: requests and limits on daftar-debug"
[main 8f688f9] Lab 24.4: requests and limits on daftar-debug
 1 file changed, 8 insertions(+), 2 deletions(-)

$ git push origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
   ef0750d..8f688f9  main -> main

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

(wait timed out after 300 s: [ "$(kubectl get application kapra-shop -n argocd -o jsonpath='{.status.sync.status}/{.status.health.status} {.status.sync.revision}')" = "Synced/Healthy 8f688f95d9aa6fad5e9b5fd0944ebeb8e73297b4" ])
# not Synced and Healthy at 8f688f95d9aa6fad5e9b5fd0944ebeb8e73297b4 after the wait:
OutOfSync/Healthy 8f688f95d9aa6fad5e9b5fd0944ebeb8e73297b4
$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   OutOfSync     Healthy

$ kubectl get application kapra-shop -n argocd -o jsonpath='{.status.conditions}{"\n"}{.status.operationState.message}{"\n"}'

Retrying operation. Attempt #5

$ kubectl get deployment -n kapra-shop
NAME         READY   UP-TO-DATE   AVAILABLE   AGE
daftar-api   2/2     2            2           6m43s

$ kubectl rollout status deployment/daftar-debug -n kapra-shop --timeout=180s
Error from server (NotFound): deployments.apps "daftar-debug" not found
(exit 1)

--- diagnostics for namespace kapra-shop
NAME                   STATUS   ROLES           AGE     VERSION   INTERNAL-IP   EXTERNAL-IP   OS-IMAGE                       KERNEL-VERSION             CONTAINER-RUNTIME
kc-c24-control-plane   Ready    control-plane   9m35s   v1.37.0   172.18.0.2    <none>        Debian GNU/Linux 13 (trixie)   7.0.0-1020-azure (amd64)   containerd://2.3.4
NAMESPACE            NAME                                                READY   STATUS    RESTARTS   AGE     IP            NODE                   NOMINATED NODE   READINESS GATES
argocd               argocd-application-controller-0                     1/1     Running   0          8m55s   10.244.0.11   kc-c24-control-plane   <none>           <none>
argocd               argocd-applicationset-controller-794bb95c9d-wsmfz   1/1     Running   0          8m56s   10.244.0.6    kc-c24-control-plane   <none>           <none>
argocd               argocd-dex-server-66cf64bfcf-qrvn6                  1/1     Running   0          8m56s   10.244.0.7    kc-c24-control-plane   <none>           <none>
argocd               argocd-notifications-controller-5878c8d644-q6wrd    1/1     Running   0          8m56s   10.244.0.5    kc-c24-control-plane   <none>           <none>
argocd               argocd-redis-5869b7547-nrgrw                        1/1     Running   0          8m56s   10.244.0.9    kc-c24-control-plane   <none>           <none>
argocd               argocd-repo-server-6bbc4c77b6-xjhzv                 1/1     Running   0          7m1s    10.244.0.17   kc-c24-control-plane   <none>           <none>
argocd               argocd-server-85b849c688-hpgg5                      1/1     Running   0          8m56s   10.244.0.10   kc-c24-control-plane   <none>           <none>
kapra-shop           daftar-api-676f8dc9f-8xp6n                          1/1     Running   0          6m41s   10.244.0.21   kc-c24-control-plane   <none>           <none>
kapra-shop           daftar-api-676f8dc9f-fdw4n                          1/1     Running   0          6m43s   10.244.0.19   kc-c24-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-kktwm                            1/1     Running   0          9m24s   10.244.0.2    kc-c24-control-plane   <none>           <none>
kube-system          coredns-559f6c778d-whff5                            1/1     Running   0          9m24s   10.244.0.4    kc-c24-control-plane   <none>           <none>
kube-system          etcd-kc-c24-control-plane                           1/1     Running   0          9m32s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          kindnet-qcb75                                       1/1     Running   0          9m25s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          kube-apiserver-kc-c24-control-plane                 1/1     Running   0          9m32s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          kube-controller-manager-kc-c24-control-plane        1/1     Running   0          9m32s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          kube-proxy-gd42h                                    1/1     Running   0          9m25s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          kube-scheduler-kc-c24-control-plane                 1/1     Running   0          9m32s   172.18.0.2    kc-c24-control-plane   <none>           <none>
kube-system          sealed-secrets-controller-68b754c44c-k7k96          1/1     Running   0          7m39s   10.244.0.16   kc-c24-control-plane   <none>           <none>
kyverno              kyverno-admission-controller-6c59d5ff79-k4tpl       1/1     Running   0          8m5s    10.244.0.13   kc-c24-control-plane   <none>           <none>
kyverno              kyverno-background-controller-7489fd7988-bt7zm      1/1     Running   0          8m5s    10.244.0.12   kc-c24-control-plane   <none>           <none>
kyverno              kyverno-cleanup-controller-5b99ccbbb5-gbrn5         1/1     Running   0          8m4s    10.244.0.14   kc-c24-control-plane   <none>           <none>
kyverno              kyverno-reports-controller-594d5d588c-m7nq2         1/1     Running   0          8m4s    10.244.0.15   kc-c24-control-plane   <none>           <none>
local-path-storage   local-path-provisioner-75f7fc7dc5-v52fs             1/1     Running   0          9m24s   10.244.0.3    kc-c24-control-plane   <none>           <none>
6m44s       Normal    Scheduled           pod/daftar-api-676f8dc9f-4kfgd    Successfully assigned kapra-shop/daftar-api-676f8dc9f-4kfgd to kc-c24-control-plane
6m44s       Normal    Pulled              pod/daftar-api-676f8dc9f-4kfgd    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
6m44s       Normal    SuccessfulCreate    replicaset/daftar-api-676f8dc9f   Created pod: daftar-api-676f8dc9f-4kfgd
6m44s       Normal    SuccessfulCreate    replicaset/daftar-api-676f8dc9f   Created pod: daftar-api-676f8dc9f-fdw4n
6m44s       Normal    Created             pod/daftar-api-676f8dc9f-fdw4n    Container created
6m44s       Normal    Pulled              pod/daftar-api-676f8dc9f-fdw4n    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
6m44s       Normal    Scheduled           pod/daftar-api-676f8dc9f-fdw4n    Successfully assigned kapra-shop/daftar-api-676f8dc9f-fdw4n to kc-c24-control-plane
6m44s       Normal    ScalingReplicaSet   deployment/daftar-api             Scaled up replica set daftar-api-676f8dc9f from 0 to 2
6m43s       Warning   Unhealthy           pod/daftar-api-676f8dc9f-fdw4n    Readiness probe failed: Get "http://10.244.0.19:8080/ready": dial tcp 10.244.0.19:8080: connect: connection refused
6m43s       Warning   Unhealthy           pod/daftar-api-676f8dc9f-4kfgd    Readiness probe failed: Get "http://10.244.0.18:8080/ready": dial tcp 10.244.0.18:8080: connect: connection refused
6m43s       Normal    Started             pod/daftar-api-676f8dc9f-fdw4n    Container started
6m43s       Normal    Started             pod/daftar-api-676f8dc9f-4kfgd    Container started
6m43s       Normal    Created             pod/daftar-api-676f8dc9f-4kfgd    Container created
6m42s       Normal    SuccessfulCreate    replicaset/daftar-api-676f8dc9f   Created pod: daftar-api-676f8dc9f-rlzc9
6m42s       Normal    SuccessfulCreate    replicaset/daftar-api-676f8dc9f   Created pod: daftar-api-676f8dc9f-8xp6n
6m42s       Normal    Scheduled           pod/daftar-api-676f8dc9f-8xp6n    Successfully assigned kapra-shop/daftar-api-676f8dc9f-8xp6n to kc-c24-control-plane
6m42s       Normal    ScalingReplicaSet   deployment/daftar-api             Scaled up replica set daftar-api-676f8dc9f from 2 to 5
6m42s       Normal    Scheduled           pod/daftar-api-676f8dc9f-xfqpz    Successfully assigned kapra-shop/daftar-api-676f8dc9f-xfqpz to kc-c24-control-plane
6m42s       Normal    Scheduled           pod/daftar-api-676f8dc9f-rlzc9    Successfully assigned kapra-shop/daftar-api-676f8dc9f-rlzc9 to kc-c24-control-plane
6m42s       Normal    SuccessfulCreate    replicaset/daftar-api-676f8dc9f   Created pod: daftar-api-676f8dc9f-xfqpz
6m41s       Warning   Unhealthy           pod/daftar-api-676f8dc9f-8xp6n    Readiness probe failed: Get "http://10.244.0.21:8080/ready": dial tcp 10.244.0.21:8080: connect: connection refused
6m41s       Normal    Created             pod/daftar-api-676f8dc9f-rlzc9    Container created
6m41s       Normal    Pulled              pod/daftar-api-676f8dc9f-8xp6n    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
6m41s       Normal    Pulled              pod/daftar-api-676f8dc9f-xfqpz    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
6m41s       Normal    Created             pod/daftar-api-676f8dc9f-xfqpz    Container created
6m41s       Normal    Started             pod/daftar-api-676f8dc9f-xfqpz    Container started
6m41s       Normal    Created             pod/daftar-api-676f8dc9f-8xp6n    Container created
6m41s       Normal    Started             pod/daftar-api-676f8dc9f-8xp6n    Container started
6m41s       Normal    Started             pod/daftar-api-676f8dc9f-rlzc9    Container started
6m41s       Normal    Pulled              pod/daftar-api-676f8dc9f-rlzc9    Container image "daftar-api:1.0.0" already present on machine and can be accessed by the pod
5m56s       Normal    Killing             pod/daftar-api-676f8dc9f-rlzc9    Stopping container daftar-api
5m56s       Normal    Killing             pod/daftar-api-676f8dc9f-xfqpz    Stopping container daftar-api
5m56s       Warning   Unhealthy           pod/daftar-api-676f8dc9f-xfqpz    Readiness probe failed: Get "http://10.244.0.20:8080/ready": dial tcp 10.244.0.20:8080: connect: connection refused
5m56s       Normal    SuccessfulDelete    replicaset/daftar-api-676f8dc9f   Deleted pod: daftar-api-676f8dc9f-rlzc9
5m56s       Normal    SuccessfulDelete    replicaset/daftar-api-676f8dc9f   Deleted pod: daftar-api-676f8dc9f-xfqpz
5m56s       Normal    SuccessfulDelete    replicaset/daftar-api-676f8dc9f   Deleted pod: daftar-api-676f8dc9f-4kfgd
5m56s       Warning   Unhealthy           pod/daftar-api-676f8dc9f-rlzc9    Readiness probe failed: Get "http://10.244.0.22:8080/ready": dial tcp 10.244.0.22:8080: connect: connection refused
5m56s       Normal    Killing             pod/daftar-api-676f8dc9f-4kfgd    Stopping container daftar-api
5m56s       Normal    ScalingReplicaSet   deployment/daftar-api             Scaled down replica set daftar-api-676f8dc9f from 5 to 2
5m17s       Normal    Unsealed            sealedsecret/daftar-db            SealedSecret unsealed successfully
Name:             daftar-api-676f8dc9f-8xp6n
Namespace:        kapra-shop
Priority:         0
Service Account:  default
Node:             kc-c24-control-plane/172.18.0.2
Start Time:       Mon, 14 Dec 2026 12:17:59 +0000
Labels:           app.kubernetes.io/name=daftar-api
                  pod-template-hash=676f8dc9f
Annotations:      <none>
Status:           Running
IP:               10.244.0.21
IPs:
  IP:           10.244.0.21
Controlled By:  ReplicaSet/daftar-api-676f8dc9f
Containers:
  daftar-api:
    Container ID:   containerd://d39bc798190a20d40b67c5d09309be87d11851f59271ca532718dce19ff0fc6e
    Image:          daftar-api:1.0.0
    Image ID:       docker.io/library/import-2026-12-14@sha256:affa29ccd23f2bde2c2b2870f77319f0358f71369f1293df234c4737f2febcc9
    Port:           8080/TCP (http)
    Host Port:      0/TCP (http)
    State:          Running
      Started:      Mon, 14 Dec 2026 12:18:00 +0000
    Ready:          True
    Restart Count:  0
    Limits:
      cpu:     200m
      memory:  128Mi
    Requests:
      cpu:      50m
      memory:   64Mi
    Liveness:   http-get http://:http/health delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Readiness:  http-get http://:http/ready delay=0s timeout=1s period=5s successThreshold=1 failureThreshold=3
    Environment:
      VERSION:      1.0.0
      DB_PASSWORD:  <set to the key 'DB_PASSWORD' in secret 'daftar-db'>  Optional: true
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-8n65t (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True 
  Initialized                 True 
  Ready                       True 
  ContainersReady             True 
  PodScheduled                True 
Volumes:
  kube-api-access-8n65t:
    Type:                    Projected (a volume that contains injected data from multiple sources)
    TokenExpirationSeconds:  3607
    ConfigMapName:           kube-root-ca.crt
    Optional:                false
    DownwardAPI:             true
QoS Class:                   Burstable
Node-Selectors:              <none>
Tolerations:                 node.kubernetes.io/not-ready:NoExecute op=Exists for 300s
                             node.kubernetes.io/unreachable:NoExecute op=Exists for 300s


Name:             daftar-api-676f8dc9f-fdw4n
Namespace:        kapra-shop
Priority:         0
Service Account:  default
Node:             kc-c24-control-plane/172.18.0.2
Start Time:       Mon, 14 Dec 2026 12:17:57 +0000
Labels:           app.kubernetes.io/name=daftar-api
                  pod-template-hash=676f8dc9f
Annotations:      <none>
Status:           Running
IP:               10.244.0.19
IPs:
  IP:           10.244.0.19
Controlled By:  ReplicaSet/daftar-api-676f8dc9f
Containers:
  daftar-api:
    Container ID:   containerd://9380c21329cf41caf9cecac058e2d9a457b31696c88173fc600674de3d7fcb98
    Image:          daftar-api:1.0.0
    Image ID:       docker.io/library/import-2026-12-14@sha256:affa29ccd23f2bde2c2b2870f77319f0358f71369f1293df234c4737f2febcc9
    Port:           8080/TCP (http)
    Host Port:      0/TCP (http)
    State:          Running
      Started:      Mon, 14 Dec 2026 12:17:58 +0000
    Ready:          True
    Restart Count:  0
    Limits:
      cpu:     200m
      memory:  128Mi
    Requests:
      cpu:      50m
      memory:   64Mi
    Liveness:   http-get http://:http/health delay=0s timeout=1s period=10s successThreshold=1 failureThreshold=3
    Readiness:  http-get http://:http/ready delay=0s timeout=1s period=5s successThreshold=1 failureThreshold=3
    Environment:
      VERSION:      1.0.0
      DB_PASSWORD:  <set to the key 'DB_PASSWORD' in secret 'daftar-db'>  Optional: true
    Mounts:
      /var/run/secrets/kubernetes.io/serviceaccount from kube-api-access-cx7f4 (ro)
Conditions:
  Type                        Status
  PodReadyToStartContainers   True 
  Initialized                 True 
  Ready                       True 
  ContainersReady             True 
  PodScheduled                True 
Volumes:
  kube-api-access-cx7f4:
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
--- end of diagnostics

$ diff challenges/lab-24-4-gitops-with-a-policy/gitops/overlays/shop/kustomization.yaml challenges/lab-24-4-gitops-with-a-policy/reference/gitops/overlays/shop/kustomization.yaml


==================================================================
findings.md (the reference answers), run.mjs, facts, test, commit
==================================================================

$ cp challenges/lab-24-4-gitops-with-a-policy/reference/findings.md challenges/lab-24-4-gitops-with-a-policy/findings.md   (the reference fix of this file)

$ git add challenges/lab-24-4-gitops-with-a-policy && git commit -m "Lab 24.4: findings"
[main b122328] Lab 24.4: findings
 1 file changed, 6 insertions(+), 6 deletions(-)

$ git push origin main
To http://172.18.0.3/kapra-reference/kubernetes-challenges.git
   8f688f9..b122328  main -> main

$ kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
application.argoproj.io/kapra-shop annotated

# Synced and Healthy at b12232888579ac2f6c90f294d16b418ecd7da26f

$ kubectl get applications -n argocd
NAME         SYNC STATUS   HEALTH STATUS
kapra-shop   Synced        Healthy

$ node challenges/lab-24-4-gitops-with-a-policy/run.mjs
context guard: ok (kind-kc-c24)
tools: Argo CD v3.6.1, Kyverno v1.20.0, Sealed Secrets 0.41.2
application: repoURL is your origin true, Synced/Healthy at b122328 (origin/main b122328), selfHeal true
drift: a scale to 5 went back to 2 in 1.6 s (median of 3)
policy: Deny; a Pod with no limits refused in kapra-shop true (Policy require-requests-limits failed), admitted outside true; argocd-repo-server restarted true
daftar-debug: ready with limits true, in the Application true
daftar-db from a SealedSecret: true; plain Secrets in Git: 0
minutes: 9.6
facts written: node toolkit/facts.js l24.4

$ node toolkit/facts.js l24.4
l24.4.app_healthy              = true
l24.4.app_synced               = true
l24.4.argocd_restart_ok        = true
l24.4.argocd_version           = "v3.6.1"
l24.4.debug_in_app             = true
l24.4.debug_ready_with_limits  = true
l24.4.drift_revert_s           = 1.6
l24.4.git_revision             = "b122328"
l24.4.kyverno_version          = "v1.20.0"
l24.4.minutes                  = 9.6
l24.4.nolimits_refused_in_shop = true
l24.4.outside_admitted         = true
l24.4.plain_secrets_in_git     = 0
l24.4.policy_actions           = "Deny"
l24.4.refusal_message_seen     = true
l24.4.repo_matches_origin      = true
l24.4.revision_is_origin_main  = true
l24.4.sealed_secrets_version   = "0.41.2"
l24.4.secret_from_sealed       = true
l24.4.self_heal                = true

$ node --test challenges/lab-24-4-gitops-with-a-policy/test.mjs
✔ gitops/apps/kapra-shop.yaml: your repository, and self-heal (3.333725ms)
✔ policy/require-requests-limits.yaml: Deny, for kapra-shop only (2.370766ms)
✔ no plain Secret in the lab's files (12.624827ms)
✔ the shop overlay: a SealedSecret daftar-db, and daftar-debug with requests and limits (1.221546ms)
✔ findings.md: every blank filled in, and the refusal quoted (0.476205ms)
✔ facts: the tools, the sync, self-heal, the policy and the secret (0.527381ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 196.667981

$ git add challenges/lab-24-4-gitops-with-a-policy facts.json && git commit -m "Lab 24.4: GitOps with a policy"
[main 83aa965] Lab 24.4: GitOps with a policy
 2 files changed, 33 insertions(+), 2 deletions(-)
 create mode 100644 facts.json

$ cat facts.json
{
  "l24.4.app_healthy": true,
  "l24.4.app_synced": true,
  "l24.4.argocd_restart_ok": true,
  "l24.4.argocd_version": "v3.6.1",
  "l24.4.debug_in_app": true,
  "l24.4.debug_ready_with_limits": true,
  "l24.4.drift_revert_s": 1.6,
  "l24.4.git_revision": "b122328",
  "l24.4.kyverno_version": "v1.20.0",
  "l24.4.minutes": 9.6,
  "l24.4.nolimits_refused_in_shop": true,
  "l24.4.outside_admitted": true,
  "l24.4.plain_secrets_in_git": 0,
  "l24.4.policy_actions": "Deny",
  "l24.4.refusal_message_seen": true,
  "l24.4.repo_matches_origin": true,
  "l24.4.revision_is_origin_main": true,
  "l24.4.sealed_secrets_version": "0.41.2",
  "l24.4.secret_from_sealed": true,
  "l24.4.self_heal": true
}

$ node --test challenges/lab-24-4-gitops-with-a-policy/test.mjs
✔ gitops/apps/kapra-shop.yaml: your repository, and self-heal (3.170138ms)
✔ policy/require-requests-limits.yaml: Deny, for kapra-shop only (2.236534ms)
✔ no plain Secret in the lab's files (14.67979ms)
✔ the shop overlay: a SealedSecret daftar-db, and daftar-debug with requests and limits (1.909749ms)
✔ findings.md: every blank filled in, and the refusal quoted (2.330821ms)
✔ facts: the tools, the sync, self-heal, the policy and the secret (0.549803ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 167.763793


$ docker rm -f kc-gitsrv
kc-gitsrv
$ node toolkit/cluster.mjs delete kc-c24
cluster.mjs: deleting kc-c24
cluster.mjs: done
cleanup done (script exit 0)
```
