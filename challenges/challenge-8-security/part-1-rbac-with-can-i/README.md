# Challenge 8 part 1: RBAC with can-i

In chapter 9.1, one pasted ClusterRoleBinding let every Pod in `kapra` that names no ServiceAccount read the Secrets of every Namespace. Nobody noticed, because nothing breaks when a Pod has too much access. In this part you remove that shortcut, give the api an identity with no token, and fix the pipeline's Role, and you prove each answer by asking the API server, not by reading YAML.

About 35 minutes. Cluster `kc-c8` (one node), context `kind-kc-c8`. Every script calls the context guard first and stops on any other context.

## The idea

- An identity is a ServiceAccount: `system:serviceaccount:<namespace>:<name>`. A Pod that names none runs as `default` of its Namespace.
- A Role holds rules (API groups, resources, verbs); a RoleBinding gives a Role to subjects in one Namespace; a ClusterRoleBinding gives a ClusterRole everywhere. Rules only add up: there is no deny.
- Every resource belongs to an API group, and a rule matches only the groups it lists. `kubectl api-resources` shows the group of each resource.
- `kubectl auth can-i <verb> <resource> --as=system:serviceaccount:kapra:<name>` asks the API server what it would decide. You are the administrator of your own throwaway cluster, so you may ask as anyone. You never use a token, and nothing here prints one.

## Files

| File | What it is | You change it? |
|---|---|---|
| `inherited.yaml` | the shortcut from chapter 9.1: ClusterRole `kapra-read-all` and ClusterRoleBinding `kapra-default-read-all` | delete it, from the cluster and from Git |
| `serviceaccounts.yaml` | ServiceAccounts `daftar-api` and `kapra-deployer` in `kapra` | yes: no token for `daftar-api` |
| `deployer-rbac.yaml` | chapter 9.2's Role `deployer` and RoleBinding `deployer` | yes: one fault in two rules |
| `prediction.json` | your three guesses for the fixed files | yes, then commit before the run |
| `run.mjs` | asks seven `can-i` questions, reads the api's ServiceAccount, counts wide bindings (it ignores the ones Kubernetes ships, named `system:...`), compares your guesses | no |
| `test.mjs` | checks your files and the facts | no |

## Before you start

Do the setup at the top of the chapter once for the whole challenge: `node toolkit/cluster.mjs create kc-c8`, build and load `daftar-api:1.0.0`, then `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/namespaces.yaml`. This part pulls nothing.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs` | fails: `inherited.yaml` is still here, the api's ServiceAccount still mounts a token, a rule names the wrong API group, no guesses |
| 2 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml` | the ClusterRole and ClusterRoleBinding are created |
| 3 | `kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default` | `yes` |
| 4 | `kubectl auth can-i get secrets -n kapra-data --as=system:serviceaccount:kapra:default` | `yes` |
| 5 | `kubectl get clusterrolebinding kapra-default-read-all -o wide` | one row: `ClusterRole/kapra-read-all` and `kapra/default` |
| 6 | `kubectl --context kind-kc-c8 delete -f challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml` | both objects deleted |
| 7 | `git rm challenges/challenge-8-security/part-1-rbac-with-can-i/inherited.yaml` | the file is gone from Git too, so nobody applies it again |
| 8 | `kubectl auth can-i list secrets --all-namespaces --as=system:serviceaccount:kapra:default` | `no` |
| 9 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/serviceaccounts.yaml` | two ServiceAccounts created |
| 10 | `kubectl get serviceaccount daftar-api -n kapra -o jsonpath='{.automountServiceAccountToken}'` | nothing: the field is unset, so the token is mounted |
| 11 | edit `serviceaccounts.yaml`: make the api's ServiceAccount stop mounting a token into its Pods (chapter 9.2), then apply it again | |
| 12 | `kubectl get serviceaccount daftar-api -n kapra -o jsonpath='{.automountServiceAccountToken}'` | `false` |
| 13 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml` | Role and RoleBinding created |
| 14 | `kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer` | `no`: the rule does not match the group that Deployments live in |
| 15 | edit `deployer-rbac.yaml`: fix the rules that do not match where Deployments and ReplicaSets live. Do not apply yet. | |
| 16 | edit `prediction.json`: `true` or `false` for each of the three questions, for the fixed file | |
| 17 | `git add challenges/challenge-8-security/part-1-rbac-with-can-i/prediction.json` | |
| 18 | `git commit -m "Challenge 8 part 1: my can-i guesses"` | |
| 19 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-1-rbac-with-can-i/deployer-rbac.yaml` | `role.rbac.authorization.k8s.io/deployer configured` |
| 20 | `kubectl auth can-i patch deployments.apps -n kapra --as=system:serviceaccount:kapra:kapra-deployer` | `yes` |
| 21 | `kubectl auth can-i patch deployments.apps -n default --as=system:serviceaccount:kapra:kapra-deployer` | `no`: a RoleBinding grants in its own Namespace only |
| 22 | `kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:kapra-deployer` | `no` |
| 23 | `kubectl auth can-i get secrets -n kapra --as=system:serviceaccount:kapra:daftar-api` | `no` |
| 24 | `kubectl get rolebinding deployer -n kapra -o wide` | `Role/deployer` and `kapra/kapra-deployer` |
| 25 | `node challenges/challenge-8-security/part-1-rbac-with-can-i/run.mjs --record` | one `can-i ... goal ...` line per question, then `facts written: c8.p1` |
| 26 | `node toolkit/facts.js c8.p1` | your ten facts |
| 27 | `node --test challenges/challenge-8-security/part-1-rbac-with-can-i/test.mjs` | passes |

The wide-binding count skips every ClusterRoleBinding whose name starts with `system:`. Kubernetes creates those itself and manages them (the RBAC documentation says the `system:` prefix marks resources managed directly by the control plane). A kind cluster on Kubernetes 1.37 has two that name the group `system:serviceaccounts`: `system:cluster-trust-bundle-discovery` and `system:service-account-issuer-discovery`. Do not delete them.

`run.mjs` stops with `write true or false for each guess in prediction.json and commit it first` if a guess is missing or not committed. A binding's `roleRef` cannot be changed: if `kubectl apply` refuses the RoleBinding, run `kubectl --context kind-kc-c8 delete rolebinding deployer -n kapra` and apply again.

## The facts

`c8.p1.default_list_secrets_all_ns`, `c8.p1.default_get_secrets_kapra_data`, `c8.p1.api_get_secrets_kapra`, `c8.p1.api_automount_token`, `c8.p1.deployer_patch_deployments_kapra`, `c8.p1.deployer_patch_deployments_default`, `c8.p1.deployer_get_secrets_kapra`, `c8.p1.deployer_create_pods_kapra` (booleans), `c8.p1.wide_bindings_to_kapra` (goal 0) and `c8.p1.predictions_right` (0 to 3, no goal).

## Docker Desktop, WSL2 and Codespaces

> Nothing differs here: `can-i` and `kubectl get` talk only to the API server, so no published port, no `sudo` and no cloud-provider-kind are needed. With Docker Engine inside WSL2, run every command in the WSL2 terminal.

## What to commit

The deletion of `inherited.yaml`, your `serviceaccounts.yaml`, `deployer-rbac.yaml` and `prediction.json`, `results.md` and `facts.json`. Keep the cluster for part 2.
