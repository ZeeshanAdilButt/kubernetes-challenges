# Part 3: a policy for requests and limits

One container without a memory limit can fill a node and take its neighbours down with it. A review can miss it; a rule at the cluster's door cannot. In this part a Kyverno policy refuses any Pod in the app Namespaces that does not set CPU and memory requests and limits, and a teammate's Deployment runs into it on its way through Argo CD.

## The idea

A Kyverno **ValidatingPolicy** is an admission rule written in CEL. With `validationActions: [Audit]` it only reports (in a PolicyReport); with `[Deny]` it refuses. A policy must say which Namespaces it covers: one without a `namespaceSelector` reaches every Namespace its webhook rules match, including `argocd`, whose Pods set no requests or limits. (Kyverno's own webhook already skips `kube-system` and `kyverno`.) With `autogen`, the same rule also refuses Deployments, StatefulSets, Jobs and CronJobs before their Pods exist.

The starter `require-requests-limits.yaml` is the chapter 20.5 policy with two faults:

1. `validationActions` is `[Audit]`.
2. It has no `namespaceSelector`.

Fix both: `Deny`, and the `namespaceSelector` from chapter 20.5 with `kubernetes.io/metadata.name` `In` `[daftar-dev, daftar-prod, daftar-chart]`. Then the teammate's `debug.yaml` (a Deployment `daftar-debug` with no resources) goes into the dev overlay through Git, the sync fails with Kyverno's message, and you fix it with a second commit: Argo CD does not retry a commit whose sync failed.

## Steps

Run from the root of your repository on `kc-c20`, after part 2.

| # | Command | What you should see |
|---|---|---|
| 1 | `kubectl --context kind-kc-c20 create -f https://github.com/kyverno/kyverno/releases/download/v1.20.0/install.yaml` | many `created` lines (`create`, not `apply`: some CRDs are too big for a client-side apply) |
| 2 | `kubectl wait --for=condition=Available deployment --all -n kyverno --timeout=300s` | every Deployment `condition met` |
| 3 | write `true` or `false` for `audit_refuses_nolimits_pod` in `prediction.json` | your guess: will the starter policy refuse `nolimits-pod.yaml`? |
| 4 | `git add challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/prediction.json` | |
| 5 | `git commit -m "Challenge 20 part 3: my guess"` | |
| 6 | `kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/require-requests-limits.yaml` | `validatingpolicy... created` |
| 7 | `kubectl --context kind-kc-c20 apply -n daftar-dev -f challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/nolimits-pod.yaml` | `pod/nolimits created`: Audit admits it |
| 8 | `kubectl get policyreports -n daftar-dev` | a report with a `FAIL` for the Pod (it can take a few seconds) |
| 9 | `kubectl --context kind-kc-c20 delete pod nolimits -n daftar-dev` | |
| 10 | fix `require-requests-limits.yaml`: `Deny` and the `namespaceSelector` | |
| 11 | `kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/require-requests-limits.yaml` | `configured` |
| 12 | `kubectl --context kind-kc-c20 apply -n daftar-dev -f challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/nolimits-pod.yaml` | `denied the request: Policy require-requests-limits failed: Every container needs CPU and memory requests and limits.` |
| 13 | `cp challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/debug.yaml challenges/challenge-20-platform-patterns/gitops/overlays/dev/` | |
| 14 | add `- debug.yaml` to `resources` in `gitops/overlays/dev/kustomization.yaml` | |
| 15 | `git add challenges/challenge-20-platform-patterns/gitops/overlays/dev` | |
| 16 | `git commit -m "Challenge 20 part 3: add the debug Deployment"` | |
| 17 | `git push` | |
| 18 | `kubectl --context kind-kc-c20 annotate application daftar-dev -n argocd argocd.argoproj.io/refresh=normal --overwrite` | |
| 19 | `kubectl get application daftar-dev -n argocd -o jsonpath='{.status.operationState.phase}{"\n"}{.status.operationState.message}{"\n"}'` | `Running` while Argo CD retries (or `Failed` once it gives up), and a message with Kyverno's refusal |
| 20 | add requests `cpu: 50m, memory: 64Mi` and limits `cpu: 200m, memory: 128Mi` to the container in `gitops/overlays/dev/debug.yaml` | the sizes the base uses |
| 21 | `git add challenges/challenge-20-platform-patterns/gitops/overlays/dev/debug.yaml` | |
| 22 | `git commit -m "Challenge 20 part 3: the debug Deployment sets requests and limits"` | |
| 23 | `git push` | |
| 24 | `kubectl --context kind-kc-c20 annotate application daftar-dev -n argocd argocd.argoproj.io/refresh=normal --overwrite` | dev `Synced` and `Healthy`, `daftar-debug` running |
| 25 | `node challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/run.mjs` | one line per step, `facts written: c20.p3` |
| 26 | `node toolkit/facts.js c20.p3` | your eleven facts |
| 27 | `node --test challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/test.mjs` | passes |

Then commit the policy, `results.md` and `facts.json`.

## What run.mjs does

Context guard first. It reads the Kyverno image and the live policy's `validationActions` (it stops unless they are `Deny`), and checks that `prediction.json` holds a guess and is committed. The Audit experiment: it creates `kc-c20-audit`, applies a copy of your policy named `require-requests-limits-audit` with `[Audit]` and scoped to `kc-c20-audit`, applies `nolimits-pod.yaml` there (it should be admitted), then deletes the copy and the Namespace. Deny: `nolimits-pod.yaml` in `daftar-dev` should be refused with `Policy require-requests-limits failed`, and a Pod with requests and limits should be admitted (it is deleted again). Scope: in a Namespace of its own, `kc-c20-outside`, `nolimits-pod.yaml` should be admitted, and `kubectl rollout restart deployment/argocd-repo-server -n argocd` should roll out within 180 s. Then it waits up to 240 s for `daftar-dev` to be `Synced` and `Healthy` with `daftar-debug` ready, and reads the node's memory with `docker stats --no-stream`. It deletes only what it made.

Facts: `c20.p3.kyverno_version`, `c20.p3.policy_actions`, `c20.p3.audit_admitted`, `c20.p3.deny_refused`, `c20.p3.refusal_message_seen`, `c20.p3.with_limits_admitted`, `c20.p3.outside_scope_admitted`, `c20.p3.argocd_restart_ok`, `c20.p3.dev_synced_with_debug`, `c20.p3.node_mem_mb` (MiB, as `docker stats` reports it), `c20.p3.prediction_audit_refuses`. It also writes `results.md`. Write down `node_mem_mb`: it is what three platform tools and two environments cost your laptop.

## Docker Desktop, WSL2 and Codespaces

| Path | What is different |
|---|---|
| Docker Desktop | `docker stats` reports the node's memory inside Docker Desktop's Linux machine; that is the memory Docker Desktop gives all containers together. |
| WSL2 Docker Engine | Run `docker stats` inside WSL2, where Docker runs. |
| Codespace | The 2-core Codespace has less memory than most laptops. If Kyverno's Pods stay `Pending`, read `docker stats --no-stream kc-c20-control-plane` and close what else runs. |

## What this part pulls

The node pulls the Kyverno images `reg.kyverno.io/kyverno/*:v1.20.0`. Sizes are measured in the reference run. Kyverno runs in its own Namespace `kyverno`; the policy here never reaches it, nor `argocd` or `kube-system`.
