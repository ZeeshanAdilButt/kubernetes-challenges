# Lab 23.2: lock down a namespace: results

Reference run, 2026-12-14, on a GitHub Actions ubuntu-24.04 runner (4 CPU, shared), kind v0.33.0, Kubernetes v1.37.0 (kindest/node:v1.37.0), kubectl v1.37.2, Helm v4.3.2 and Node.js 24, Docker Engine 28.0.4. Run 49283016694 of the workflow k8s-ref-runs-b5 on the branch ci/verify-k8s-labs of devweekends/Edorax-core. Times and counts are measurements of a shared runner, not of a laptop.

Fixes the run used: The file that gave the wide right is support.yaml: deleted from the cluster and from Git, then the reference files were laid over the starter (the reference/DELETED list was not copied). The apply of deployer.yaml went through without the roleRef error.

Key numbers: No ClusterRoleBinding names a subject in kapra, and kapra:default cannot list Secrets in any namespace. daftar-api and daftar-web run as their own ServiceAccounts with no token volume. kapra-deployer can patch Deployments and list Pods in kapra and nothing else. kapra enforces restricted, both apps are ready, a plain Pod is refused. Five NetworkPolicies match the files: the web page gets 200 from the api, the api reaches Postgres, the web page, the intruder and the outsider do not. The test passes (6 of 6).

```text
Before the lab: the cluster and the image
==================================================================

$ node toolkit/cluster.mjs delete kc-c23
cluster.mjs: no cluster kc-c23, nothing to delete

$ node toolkit/cluster.mjs create kc-c23
cluster.mjs: creating kc-c23 from toolkit/kind/one-node.yaml (kindest/node:v1.37.0)
cluster.mjs: node kc-c23-control-plane is Ready
cluster.mjs: current context is now kind-kc-c23
cluster.mjs: done in 50 s

$ kubectl config current-context
kind-kc-c23

$ docker build -t daftar-api:1.0.0 apps/daftar-api
#0 building with "default" instance using docker driver

#1 [internal] load build definition from Dockerfile
#1 transferring dockerfile: 797B done
#1 DONE 0.0s

#2 [auth] library/node:pull token for registry-1.docker.io
#2 DONE 0.0s

#3 [internal] load metadata for docker.io/library/node:24.11.1-alpine3.22
#3 DONE 1.2s

#4 [internal] load .dockerignore
#4 transferring context: 62B done
#4 DONE 0.0s

#5 [internal] load build context
#5 transferring context: 22.14kB done
#5 DONE 0.0s

#6 [1/3] FROM docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43
#6 resolve docker.io/library/node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 done
#6 sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43 3.87kB / 3.87kB done
#6 sha256:d7a3af308e4006ba6d66bbae980fe39c118049b4a5eeaac8fa89e00944a2496b 1.72kB / 1.72kB done
#6 sha256:49e0ad1279de1597a3bf4335aa0b6097fab8cdbe4cdd4886a68255770d6f0fbe 6.50kB / 6.50kB done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0B / 3.80MB 0.1s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0B / 50.91MB 0.1s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0B / 1.26MB 0.1s
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 1.05MB / 3.80MB 0.2s
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 11.53MB / 50.91MB 0.2s
#6 sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 1.26MB / 1.26MB 0.1s done
#6 sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 447B / 447B 0.2s done
#6 sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 3.80MB / 3.80MB 0.3s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.3s
#6 extracting sha256:2d35ebdb57d9971fea0cac1582aa78935adf8058b2cc32db163c98822e5dfa1b 0.1s done
#6 sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 50.91MB / 50.91MB 0.8s done
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 0.1s
#6 extracting sha256:0ad6b75bfecf09f5483895f7a30ab9af8315d1d20a08329d0fc091c96bf756f0 1.0s done
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3
#6 extracting sha256:572392f439b9cba4dd81d87da90e1b64140478de7f3a1fc13d0592c31d5a4ad3 0.0s done
#6 extracting sha256:e731d1c17be0459197f82c0ffe5922a848f40c78e6f03f23f9926892e549f924 done
#6 DONE 7.0s

#7 [2/3] WORKDIR /app
#7 DONE 0.0s

#8 [3/3] COPY server.mjs pg.mjs ./
#8 DONE 0.0s

#9 exporting to image
#9 exporting layers
#9 exporting layers 0.5s done
#9 writing image sha256:de46f7186eaacdd175524f09d1156b1e002c2f38b7f87703c810cafbd87bf260 done
#9 naming to docker.io/library/daftar-api:1.0.0 done
#9 DONE 0.5s

$ kind load docker-image daftar-api:1.0.0 --name kc-c23
Image: "daftar-api:1.0.0" with ID "sha256:de46f7186eaacdd175524f09d1156b1e002c2f38b7f87703c810cafbd87bf260" not yet present on node "kc-c23-control-plane", loading...


==================================================================
The starting state
==================================================================

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
namespace/kapra created
namespace/kapra-data created

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-2-lock-down-a-namespace/data.yaml -f challenges/lab-23-2-lock-down-a-namespace/support.yaml -f challenges/lab-23-2-lock-down-a-namespace/deployer.yaml -f challenges/lab-23-2-lock-down-a-namespace/apps.yaml
secret/postgres-auth created
secret/daftar-db created
deployment.apps/postgres created
service/postgres created
networkpolicy.networking.k8s.io/default-deny-ingress created
networkpolicy.networking.k8s.io/allow-api-to-postgres created
clusterrole.rbac.authorization.k8s.io/kapra-support created
clusterrolebinding.rbac.authorization.k8s.io/kapra-support created
serviceaccount/kapra-deployer created
rolebinding.rbac.authorization.k8s.io/kapra-deployer created
Warning: would violate PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-api" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-api" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-api" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-api" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
deployment.apps/daftar-api created
Warning: would violate PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "daftar-web" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "daftar-web" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "daftar-web" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "daftar-web" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
deployment.apps/daftar-web created
service/daftar-api created

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=240s
Waiting for deployment "daftar-api" rollout to finish: 0 of 2 updated replicas are available...
Waiting for deployment "daftar-api" rollout to finish: 1 of 2 updated replicas are available...
deployment "daftar-api" successfully rolled out

$ kubectl rollout status deployment/postgres -n kapra-data --timeout=300s
Waiting for deployment "postgres" rollout to finish: 0 of 1 updated replicas are available...
deployment "postgres" successfully rolled out

# The test fails on the starter
$ node --test challenges/lab-23-2-lock-down-a-namespace/test.mjs
✖ support.yaml is gone (0.935947ms)
✖ deployer.yaml: Role deployer with only what a deploy needs, bound to kapra-deployer (1.787607ms)
✖ apps.yaml: each app has its own ServiceAccount with no token, and meets restricted (1.504939ms)
✖ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (0.560419ms)
✖ policies/: default deny, DNS for every Pod, web to api, and api to Postgres with both selectors in one entry (0.515671ms)
✖ facts: every right, token, level, probe and policy meets its goal (1.358327ms)
ℹ tests 6
ℹ suites 0
ℹ pass 0
ℹ fail 6
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 82.020698

✖ failing tests:

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:34:1
✖ support.yaml is gone (0.935947ms)
  AssertionError [ERR_ASSERTION]: support.yaml binds every ServiceAccount in kapra to read Secrets in every namespace: delete it from the cluster, then git rm it
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:35:10)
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

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:38:1
✖ deployer.yaml: Role deployer with only what a deploy needs, bound to kapra-deployer (1.787607ms)
  AssertionError [ERR_ASSERTION]: the pipeline holds edit, which reads Secrets and writes network policies: bind kapra-deployer to a Role deployer instead
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:41:10)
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

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:72:1
✖ apps.yaml: each app has its own ServiceAccount with no token, and meets restricted (1.504939ms)
  AssertionError [ERR_ASSERTION]: apps.yaml: no ServiceAccount daftar-api; the app runs as default, with a token it never uses
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:76:12)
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
    operator: '==',
    diff: 'simple'
  }

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:98:1
✖ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (0.560419ms)
  AssertionError [ERR_ASSERTION]: namespaces.yaml: kapra only warns about restricted; enforce it (apply after apps.yaml)
  + actual - expected
  
  + 'baseline'
  - 'restricted'
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:100:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'baseline',
    expected: 'restricted',
    operator: 'strictEqual',
    diff: 'simple'
  }

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:111:1
✖ policies/: default deny, DNS for every Pod, web to api, and api to Postgres with both selectors in one entry (0.515671ms)
  AssertionError [ERR_ASSERTION]: policies/allow-dns.yaml: the DNS allow selects only the api Pods
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:115:10)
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

test at challenges/lab-23-2-lock-down-a-namespace/test.mjs:162:1
✖ facts: every right, token, level, probe and policy meets its goal (1.358327ms)
  AssertionError [ERR_ASSERTION]: l23.2.default_list_secrets_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.default_list_pods_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_patch_deployments is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_delete_networkpolicies is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_create_rolebindings is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_patch_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.deployer_patch_deployments_default is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.wide_bindings_to_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.token_volumes is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.kapra_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.kapra_data_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.plain_pod_admitted is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_items_status is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.api_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.web_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.intruder_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.intruder_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.intruder_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.outsider_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.outsider_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.policies_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.policies_match_files is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  l23.2.blocked_error is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
  + actual - expected
  
  + [
  +   'l23.2.default_list_secrets_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.default_list_pods_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_patch_deployments is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_delete_networkpolicies is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_create_rolebindings is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_patch_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.deployer_patch_deployments_default is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.wide_bindings_to_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.token_volumes is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.kapra_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.kapra_data_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.plain_pod_admitted is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_items_status is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.api_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.web_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.intruder_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.intruder_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.intruder_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.outsider_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.outsider_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.policies_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.policies_match_files is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record',
  +   'l23.2.blocked_error is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record'
  + ]
  - []
  
      at TestContext.<anonymous> (file:///home/runner/work/_temp/ref/challenges/lab-23-2-lock-down-a-namespace/test.mjs:172:10)
      at Test.runInAsyncScope (node:async_hooks:227:14)
      at Test.run (node:internal/test_runner/test:1402:25)
      at Test.processPendingSubtests (node:internal/test_runner/test:974:18)
      at Test.postRun (node:internal/test_runner/test:1542:19)
      at Test.run (node:internal/test_runner/test:1467:12)
      at async Test.processPendingSubtests (node:internal/test_runner/test:974:7) {
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: [ 'l23.2.default_list_secrets_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.default_list_pods_all_ns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_patch_deployments is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_list_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_get_secrets is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_delete_networkpolicies is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_create_rolebindings is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_patch_pods is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.deployer_patch_deployments_default is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.wide_bindings_to_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_service_account is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_automount is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.token_volumes is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.kapra_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.kapra_data_enforce is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.plain_pod_admitted is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_ready is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_items_status is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.api_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.web_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.intruder_dns is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.intruder_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.intruder_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.outsider_to_api is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.outsider_to_postgres is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.policies_kapra is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.policies_match_files is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record', 'l23.2.blocked_error is missing: node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record' ],
    expected: [],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
(exit 1)

# Look at the starting state
$ kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default
yes

$ kubectl get clusterrolebindings -o wide | grep kapra
kapra-support                                                           ClusterRole/kapra-support                                                           11s                                    system:serviceaccounts:kapra                      

$ kubectl get rolebinding kapra-deployer -n kapra -o wide
NAME             ROLE               AGE   USERS   GROUPS   SERVICEACCOUNTS
kapra-deployer   ClusterRole/edit   11s                    kapra/kapra-deployer

$ kubectl get serviceaccounts -n kapra
NAME             AGE
default          11s
kapra-deployer   11s

$ kubectl get namespace kapra --show-labels
NAME    STATUS   AGE   LABELS
kapra   Active   11s   kc.lab=23-2,kubernetes.io/metadata.name=kapra,pod-security.kubernetes.io/audit=restricted,pod-security.kubernetes.io/enforce=baseline,pod-security.kubernetes.io/warn=restricted

$ node challenges/lab-23-2-lock-down-a-namespace/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080
context kind-kc-c23: ok
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080
try 1: connected
allowed


==================================================================
Lock it down
==================================================================

# The file that gives the wide right: support.yaml. Remove it from the cluster and from Git
$ cat challenges/lab-23-2-lock-down-a-namespace/support.yaml
# Added for a support ticket in March. Is it still needed?
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: kapra-support
  labels:
    kc.lab: "23-2"
rules:
  - apiGroups: [""]
    resources: ["secrets", "pods", "pods/log"]
    verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: kapra-support
  labels:
    kc.lab: "23-2"
subjects:
  - kind: Group
    name: system:serviceaccounts:kapra
    apiGroup: rbac.authorization.k8s.io
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: kapra-support

$ kubectl --context kind-kc-c23 delete -f challenges/lab-23-2-lock-down-a-namespace/support.yaml
clusterrole.rbac.authorization.k8s.io "kapra-support" deleted
clusterrolebinding.rbac.authorization.k8s.io "kapra-support" deleted

$ git rm challenges/lab-23-2-lock-down-a-namespace/support.yaml
rm 'challenges/lab-23-2-lock-down-a-namespace/support.yaml'

# Fix the other files (the reference fix), apply them again
$ cp -R challenges/lab-23-2-lock-down-a-namespace/reference/. challenges/lab-23-2-lock-down-a-namespace/ && rm -rf challenges/lab-23-2-lock-down-a-namespace/reference   (the reference fix, laid over its parent)

$ git status --short -- challenges/lab-23-2-lock-down-a-namespace
 M challenges/lab-23-2-lock-down-a-namespace/apps.yaml
 M challenges/lab-23-2-lock-down-a-namespace/deployer.yaml
 M challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
 M challenges/lab-23-2-lock-down-a-namespace/policies/allow-api-to-db.yaml
 M challenges/lab-23-2-lock-down-a-namespace/policies/allow-dns.yaml
 M challenges/lab-23-2-lock-down-a-namespace/policies/allow-web-to-api.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/DELETED
 D challenges/lab-23-2-lock-down-a-namespace/reference/apps.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/deployer.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/namespaces.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-api-to-db.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-dns.yaml
 D challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-web-to-api.yaml
D  challenges/lab-23-2-lock-down-a-namespace/support.yaml

$ git diff -- challenges/lab-23-2-lock-down-a-namespace/deployer.yaml challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml challenges/lab-23-2-lock-down-a-namespace/policies
diff --git a/challenges/lab-23-2-lock-down-a-namespace/deployer.yaml b/challenges/lab-23-2-lock-down-a-namespace/deployer.yaml
index 8702f0f..0121e1c 100644
--- a/challenges/lab-23-2-lock-down-a-namespace/deployer.yaml
+++ b/challenges/lab-23-2-lock-down-a-namespace/deployer.yaml
@@ -1,25 +1,37 @@
-# The pipeline's identity: it deploys daftar-api and daftar-web into kapra.
+# Reference answer for lab 23.2: the pipeline gets a Role with only what a deploy needs.
 apiVersion: v1
 kind: ServiceAccount
 metadata:
   name: kapra-deployer
   namespace: kapra
-  labels:
-    kc.lab: "23-2"
+  labels: { kc.lab: "23-2" }
 automountServiceAccountToken: false
 ---
 apiVersion: rbac.authorization.k8s.io/v1
+kind: Role
+metadata:
+  name: deployer
+  namespace: kapra
+  labels: { kc.lab: "23-2" }
+rules:
+  - apiGroups: ["apps"]
+    resources: ["deployments"]
+    verbs: ["get", "list", "watch", "patch", "update"]
+  - apiGroups: [""]
+    resources: ["pods"]
+    verbs: ["get", "list", "watch"]
+---
+apiVersion: rbac.authorization.k8s.io/v1
 kind: RoleBinding
 metadata:
   name: kapra-deployer
   namespace: kapra
-  labels:
-    kc.lab: "23-2"
+  labels: { kc.lab: "23-2" }
 subjects:
   - kind: ServiceAccount
     name: kapra-deployer
     namespace: kapra
 roleRef:
   apiGroup: rbac.authorization.k8s.io
-  kind: ClusterRole
-  name: edit
+  kind: Role
+  name: deployer
diff --git a/challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml b/challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
index b59caab..17da657 100644
--- a/challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
+++ b/challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
@@ -1,11 +1,11 @@
-# The two namespaces of Kapra. kapra runs daftar-api and daftar-web; kapra-data runs Postgres.
+# Reference answer for lab 23.2: kapra enforces restricted; kapra-data stays at baseline.
 apiVersion: v1
 kind: Namespace
 metadata:
   name: kapra
   labels:
     kc.lab: "23-2"
-    pod-security.kubernetes.io/enforce: baseline
+    pod-security.kubernetes.io/enforce: restricted
     pod-security.kubernetes.io/warn: restricted
     pod-security.kubernetes.io/audit: restricted
 ---
diff --git a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-api-to-db.yaml b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-api-to-db.yaml
index 86d49e5..e89b49d 100644
--- a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-api-to-db.yaml
+++ b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-api-to-db.yaml
@@ -1,5 +1,4 @@
-# The api may send to Postgres in kapra-data on 5432.
-# Applied with -n kapra: kubectl apply -n kapra -f challenges/lab-23-2-lock-down-a-namespace/policies/
+# Reference answer for lab 23.2. Applied with -n kapra.
 apiVersion: networking.k8s.io/v1
 kind: NetworkPolicy
 metadata:
@@ -17,7 +16,7 @@ spec:
         - namespaceSelector:
             matchLabels:
               kubernetes.io/metadata.name: kapra-data
-        - podSelector:
+          podSelector:
             matchLabels:
               app: postgres
       ports:
diff --git a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-dns.yaml b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-dns.yaml
index 680b4e1..69e303a 100644
--- a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-dns.yaml
+++ b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-dns.yaml
@@ -1,5 +1,4 @@
-# Name lookups to the cluster DNS.
-# Applied with -n kapra: kubectl apply -n kapra -f challenges/lab-23-2-lock-down-a-namespace/policies/
+# Reference answer for lab 23.2. Applied with -n kapra.
 apiVersion: networking.k8s.io/v1
 kind: NetworkPolicy
 metadata:
@@ -7,9 +6,7 @@ metadata:
   labels:
     kc.lab: "23-2"
 spec:
-  podSelector:
-    matchLabels:
-      app: daftar-api
+  podSelector: {}
   policyTypes:
     - Egress
   egress:
diff --git a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-web-to-api.yaml b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-web-to-api.yaml
index e171359..efe335e 100644
--- a/challenges/lab-23-2-lock-down-a-namespace/policies/allow-web-to-api.yaml
+++ b/challenges/lab-23-2-lock-down-a-namespace/policies/allow-web-to-api.yaml
@@ -1,5 +1,4 @@
-# The web page may call the api on 8080.
-# Applied with -n kapra: kubectl apply -n kapra -f challenges/lab-23-2-lock-down-a-namespace/policies/
+# Reference answer for lab 23.2. Applied with -n kapra.
 apiVersion: networking.k8s.io/v1
 kind: NetworkPolicy
 metadata:
@@ -16,7 +15,7 @@ spec:
     - from:
         - podSelector:
             matchLabels:
-              app: web
+              app: daftar-web
       ports:
         - protocol: TCP
           port: 8080

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-2-lock-down-a-namespace/deployer.yaml -f challenges/lab-23-2-lock-down-a-namespace/apps.yaml
serviceaccount/kapra-deployer unchanged
role.rbac.authorization.k8s.io/deployer created
serviceaccount/daftar-api created
serviceaccount/daftar-web created
deployment.apps/daftar-api configured
deployment.apps/daftar-web configured
service/daftar-api unchanged
The RoleBinding "kapra-deployer" is invalid: roleRef: Invalid value: {"APIGroup":"rbac.authorization.k8s.io","Kind":"Role","Name":"deployer"}: field is immutable
(exit 1)

# The README's table: cannot change roleRef. Delete the RoleBinding, then apply the file again
$ kubectl --context kind-kc-c23 delete rolebinding kapra-deployer -n kapra
rolebinding.rbac.authorization.k8s.io "kapra-deployer" deleted from kapra namespace

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-2-lock-down-a-namespace/deployer.yaml -f challenges/lab-23-2-lock-down-a-namespace/apps.yaml
serviceaccount/kapra-deployer unchanged
role.rbac.authorization.k8s.io/deployer unchanged
rolebinding.rbac.authorization.k8s.io/kapra-deployer created
serviceaccount/daftar-api unchanged
serviceaccount/daftar-web unchanged
deployment.apps/daftar-api unchanged
deployment.apps/daftar-web unchanged
service/daftar-api unchanged

$ kubectl --context kind-kc-c23 apply -f challenges/lab-23-2-lock-down-a-namespace/namespaces.yaml
Warning: existing pods in namespace "kapra" violate the new PodSecurity enforce level "restricted:latest"
Warning: daftar-api-6cfc5cc649-72hkq (and 2 other pods): allowPrivilegeEscalation != false, unrestricted capabilities, runAsNonRoot != true, seccompProfile
namespace/kapra configured
namespace/kapra-data unchanged

$ kubectl --context kind-kc-c23 apply -n kapra -f challenges/lab-23-2-lock-down-a-namespace/policies/
networkpolicy.networking.k8s.io/allow-api-to-db created
networkpolicy.networking.k8s.io/allow-dns created
networkpolicy.networking.k8s.io/allow-web-egress created
networkpolicy.networking.k8s.io/allow-web-to-api created
networkpolicy.networking.k8s.io/default-deny created

$ kubectl rollout status deployment/daftar-api -n kapra --timeout=240s
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 out of 2 new replicas have been updated...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
Waiting for deployment "daftar-api" rollout to finish: 1 old replicas are pending termination...
deployment "daftar-api" successfully rolled out

$ kubectl rollout status deployment/daftar-web -n kapra --timeout=240s
deployment "daftar-web" successfully rolled out

$ kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer
yes

$ kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:kapra-deployer
no
(exit 1)

$ kubectl --context kind-kc-c23 run plain --image=daftar-api:1.0.0 -n kapra --dry-run=server
Error from server (Forbidden): pods "plain" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "plain" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "plain" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "plain" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "plain" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
(exit 1)

$ node challenges/lab-23-2-lock-down-a-namespace/probe.mjs --from kapra/daftar-web --http daftar-api.kapra.svc.cluster.local:8080/items
context kind-kc-c23: ok
probe kapra/daftar-web -> http://daftar-api.kapra.svc.cluster.local:8080/items
try 1: HTTP 200
allowed: HTTP 200

$ node challenges/lab-23-2-lock-down-a-namespace/probe.mjs --from kapra/intruder --to postgres.kapra-data.svc.cluster.local:5432
context kind-kc-c23: ok
probe kapra/intruder -> postgres.kapra-data.svc.cluster.local:5432
try 1: no answer in 3 s
try 2: no answer in 3 s
try 3: no answer in 3 s
blocked: no connection
(exit 2)


==================================================================
Record the run and check it
==================================================================

$ node challenges/lab-23-2-lock-down-a-namespace/run.mjs --record
context kind-kc-c23: ok
can-i list secrets --all-namespaces as kapra:default: no   (ok)
can-i list pods --all-namespaces as kapra:default: no   (ok)
can-i get secrets -n kapra as kapra:daftar-api: no   (ok)
can-i list pods -n kapra as kapra:daftar-api: no   (ok)
can-i patch deployments.apps -n kapra as kapra:kapra-deployer: yes   (ok)
can-i list pods -n kapra as kapra:kapra-deployer: yes   (ok)
can-i get secrets -n kapra as kapra:kapra-deployer: no   (ok)
can-i delete networkpolicies -n kapra as kapra:kapra-deployer: no   (ok)
can-i create rolebindings -n kapra as kapra:kapra-deployer: no   (ok)
can-i patch pods -n kapra as kapra:kapra-deployer: no   (ok)
can-i patch deployments.apps -n default as kapra:kapra-deployer: no   (ok)
ClusterRoleBindings naming kapra: 0   (ok)
daftar-api: ServiceAccount daftar-api, automount false, ready 2
daftar-web: ServiceAccount daftar-web, automount false, ready 1
ready Pods with a token volume: 0   (ok)
namespace kapra: enforce restricted
namespace kapra-data: enforce baseline
a plain Pod (dry run): refused   (ok)
restarted daftar-api, so it opens its connections under the current policies
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local: allowed
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local:8080/items: allowed: HTTP 200
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432: allowed
probe kapra/daftar-web -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local: allowed
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080: blocked: no connection
probe kapra/intruder -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
probe default/outsider -> daftar-api.kapra.svc.cluster.local:8080: blocked: no connection
probe default/outsider -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
first blocked connection, last try: no answer in 3 s
NetworkPolicies in kapra: 5; the same as policies/: true
facts written: node toolkit/facts.js l23.2
results.md written

$ node toolkit/facts.js l23.2
l23.2.api_automount                      = false
l23.2.api_get_secrets                    = false
l23.2.api_list_pods                      = false
l23.2.api_ready                          = 2
l23.2.api_service_account                = "daftar-api"
l23.2.api_to_postgres                    = "allowed"
l23.2.blocked_error                      = "no answer in 3 s"
l23.2.default_list_pods_all_ns           = false
l23.2.default_list_secrets_all_ns        = false
l23.2.deployer_create_rolebindings       = false
l23.2.deployer_delete_networkpolicies    = false
l23.2.deployer_get_secrets               = false
l23.2.deployer_list_pods                 = true
l23.2.deployer_patch_deployments         = true
l23.2.deployer_patch_deployments_default = false
l23.2.deployer_patch_pods                = false
l23.2.intruder_dns                       = "allowed"
l23.2.intruder_to_api                    = "blocked"
l23.2.intruder_to_postgres               = "blocked"
l23.2.kapra_data_enforce                 = "baseline"
l23.2.kapra_enforce                      = "restricted"
l23.2.outsider_to_api                    = "blocked"
l23.2.outsider_to_postgres               = "blocked"
l23.2.plain_pod_admitted                 = false
l23.2.policies_kapra                     = 5
l23.2.policies_match_files               = true
l23.2.token_volumes                      = 0
l23.2.web_automount                      = false
l23.2.web_dns                            = "allowed"
l23.2.web_items_status                   = 200
l23.2.web_ready                          = 1
l23.2.web_service_account                = "daftar-web"
l23.2.web_to_postgres                    = "blocked"
l23.2.wide_bindings_to_kapra             = 0

$ cat challenges/lab-23-2-lock-down-a-namespace/results.md
# Lab 23.2 results

Written by run.mjs --record on 2026-12-14T12:13:51.531Z: your own run, not the reference run.

```text
context kind-kc-c23: ok
can-i list secrets --all-namespaces as kapra:default: no   (ok)
can-i list pods --all-namespaces as kapra:default: no   (ok)
can-i get secrets -n kapra as kapra:daftar-api: no   (ok)
can-i list pods -n kapra as kapra:daftar-api: no   (ok)
can-i patch deployments.apps -n kapra as kapra:kapra-deployer: yes   (ok)
can-i list pods -n kapra as kapra:kapra-deployer: yes   (ok)
can-i get secrets -n kapra as kapra:kapra-deployer: no   (ok)
can-i delete networkpolicies -n kapra as kapra:kapra-deployer: no   (ok)
can-i create rolebindings -n kapra as kapra:kapra-deployer: no   (ok)
can-i patch pods -n kapra as kapra:kapra-deployer: no   (ok)
can-i patch deployments.apps -n default as kapra:kapra-deployer: no   (ok)
ClusterRoleBindings naming kapra: 0   (ok)
daftar-api: ServiceAccount daftar-api, automount false, ready 2
daftar-web: ServiceAccount daftar-web, automount false, ready 1
ready Pods with a token volume: 0   (ok)
namespace kapra: enforce restricted
namespace kapra-data: enforce baseline
a plain Pod (dry run): refused   (ok)
restarted daftar-api, so it opens its connections under the current policies
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local: allowed
probe kapra/daftar-web -> daftar-api.kapra.svc.cluster.local:8080/items: allowed: HTTP 200
probe kapra/daftar-api -> postgres.kapra-data.svc.cluster.local:5432: allowed
probe kapra/daftar-web -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local: allowed
probe kapra/intruder -> daftar-api.kapra.svc.cluster.local:8080: blocked: no connection
probe kapra/intruder -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
probe default/outsider -> daftar-api.kapra.svc.cluster.local:8080: blocked: no connection
probe default/outsider -> postgres.kapra-data.svc.cluster.local:5432: blocked: no connection
first blocked connection, last try: no answer in 3 s
NetworkPolicies in kapra: 5; the same as policies/: true
facts written: node toolkit/facts.js l23.2
```

$ node --test challenges/lab-23-2-lock-down-a-namespace/test.mjs
✔ support.yaml is gone (0.762265ms)
✔ deployer.yaml: Role deployer with only what a deploy needs, bound to kapra-deployer (3.39087ms)
✔ apps.yaml: each app has its own ServiceAccount with no token, and meets restricted (1.121149ms)
✔ namespaces.yaml: kapra enforces restricted, kapra-data stays at baseline (0.280905ms)
✔ policies/: default deny, DNS for every Pod, web to api, and api to Postgres with both selectors in one entry (1.572562ms)
✔ facts: every right, token, level, probe and policy meets its goal (0.304271ms)
ℹ tests 6
ℹ suites 0
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 83.191874

$ git add challenges/lab-23-2-lock-down-a-namespace facts.json

$ git commit -m "Lab 23.2: lock down a namespace"
[main 77ebc0a] Lab 23.2: lock down a namespace
 16 files changed, 150 insertions(+), 333 deletions(-)
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/DELETED
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/apps.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/deployer.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/namespaces.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-api-to-db.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-dns.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/reference/policies/allow-web-to-api.yaml
 delete mode 100644 challenges/lab-23-2-lock-down-a-namespace/support.yaml
 create mode 100644 facts.json
```
