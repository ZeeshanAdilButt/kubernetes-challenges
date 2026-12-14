# Lab 24.4: GitOps with a policy

The payments team wants to ship the way the shop does, through Git. A Git path is only safe when the cluster follows Git and nothing else, when a bad change is stopped at the door, and when no password sits in the repository in clear. This lab makes the shop's path safe and proves it with one bad change. Chapter 24.4 is the full text.

## The task

The shop runs from your repository through an Argo CD Application that cannot point at your repository yet and does not undo hand edits. A Kyverno policy for requests and limits only audits, and it would match every Namespace if it denied. The shop's overlay also holds a database password as a plain Secret.

Fix the path, then prove it with one bad change. Add a debug Deployment with no limits through Git, watch the sync fail on the policy, and fix it in Git. Done when:

- The Application `kapra-shop` is Synced and Healthy at your latest commit on `main`, from your own repository, with self-heal on.
- A hand scale of the shop's Deployment goes back to Git's number by itself. The script measures how fast.
- The policy `require-requests-limits` is in Deny for the Namespace `kapra-shop` only. Argo CD's own Pods still restart.
- `daftar-debug` runs in `kapra-shop` with CPU and memory requests and limits, applied by Argo CD, after one failed sync that you wrote down.
- The Secret `daftar-db` comes from a SealedSecret in Git, and no tracked file holds a plain Secret.
- Your `findings.md` answers its five questions, including the CRDs each tool added.

Reread if you need to: Argo CD's Applications, prune and self-heal (20.3), Sealed Secrets (20.4), a Kyverno ValidatingPolicy and its scope (20.5), challenge 20, where every command is written out (20.8), and CRDs (16.2). Read `kubectl get crds` before and after each tool you install, as chapter 16.7 asked.

## What it uses

- Cluster `kc-c24`, one node, context `kind-kc-c24`; every lab of module 24 deletes and creates it again. Every script runs the context guard first.
- Image `daftar-api:1.0.0`, built and loaded. Argo CD v3.6.1, Kyverno v1.20.0 and Sealed Secrets v0.41.2 (controller and `kubeseal` 0.41.2), the versions of challenge 20, which you install.
- **Your repository on GitHub, pushed**, because Argo CD reads it from there. A private repository needs the read-only repository Secret from challenge 20, in `argocd` with the label `argocd.argoproj.io/secret-type: repository`; its token is yours, typed in place of `<your read-only token>`, and never goes into a file here.
- `gitops/` (the shop's base, its overlay and the Application), `policy/require-requests-limits.yaml`, `starter/debug.yaml` (you copy it into the overlay), `findings.md`. The password values are fake and exist only on this cluster. `.gitignore` lists `.lab-start.json`, `*.key` and `*age*.txt`.

## Commands

```bash
cd kubernetes-challenges
git pull
node toolkit/cluster.mjs delete kc-c24
node toolkit/cluster.mjs create kc-c24
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c24
L=challenges/lab-24-4-gitops-with-a-policy
node $L/setup.mjs
node --test $L/test.mjs
```

`setup.mjs` installs nothing: it prints how many CRDs the cluster has and notes the time you started. Install the three tools and read the CRDs before and after each one:

```bash
kubectl get crds
kubectl --context kind-kc-c24 create namespace argocd
kubectl --context kind-kc-c24 apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.1/manifests/install.yaml
kubectl wait --for=condition=Available deployment --all -n argocd --timeout=300s
kubectl get crds
kubectl --context kind-kc-c24 create -f https://github.com/kyverno/kyverno/releases/download/v1.20.0/install.yaml
kubectl wait --for=condition=Available deployment --all -n kyverno --timeout=300s
kubectl get crds
kubectl --context kind-kc-c24 apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml
kubectl rollout status deployment/sealed-secrets-controller -n kube-system --timeout=180s
kubectl get crds
```

Then do the task. Every change to the app goes through a commit and a push. Only the policy and the Application itself are applied with kubectl, because they belong to the platform. The tools you will need, in general form:

```bash
kubectl --context kind-kc-c24 apply -f $L/gitops/apps/kapra-shop.yaml
kubectl get applications -n argocd
kubectl --context kind-kc-c24 annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite
kubectl get application kapra-shop -n argocd -o jsonpath='{.status.operationState.message}'
kubectl --context kind-kc-c24 apply -f $L/policy/require-requests-limits.yaml
kubectl --context kind-kc-c24 create secret generic daftar-db -n kapra-shop --from-literal=DB_PASSWORD=lab-only-not-real-2 --dry-run=client -o yaml | kubeseal --format yaml > $L/gitops/overlays/shop/sealed-db.yaml
```

Order matters twice. Remove the plain Secret from Git and let the sync prune it before you push the sealed one, so the Sealed Secrets controller never meets a Secret of the same name that it does not own. And push `debug.yaml` once without resources, so you see the refusal, before you push the fix. When everything is green, let the script check it:

```bash
node $L/run.mjs
node toolkit/facts.js l24.4
node --test $L/test.mjs
git add $L facts.json
git commit -m "Lab 24.4: GitOps with a policy"
git push
node toolkit/cluster.mjs delete kc-c24
```

`run.mjs` scales the shop by hand three times and measures how long self-heal takes to undo it, tries a Pod without limits inside and outside the shop's Namespace (server dry runs; it makes and deletes a namespace `l24-outside`), restarts Argo CD's repo server to prove the policy leaves it alone, and scans the lab's files for a plain Secret. It writes twenty facts, among them `l24.4.revision_is_origin_main`, `drift_revert_s`, `nolimits_refused_in_shop`, `argocd_restart_ok`, `secret_from_sealed` and `minutes`. To check only your files: `KC_STATIC_ONLY=1 node --test $L/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing is published: Argo CD reads GitHub from inside the cluster. Install `kubeseal` 0.41.2 on your laptop. |
| Linux, or Docker Engine in WSL2 | The same. In WSL2, install `kubeseal` and run every command inside WSL2. |
| GitHub Codespace | The dev container has `kubeseal` 0.41.2. The three tools need memory; close other Codespaces. |

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` from a script | Run `kubectl config use-context kind-kc-c24`, then the script again. |
| The Application shows `Unknown` and a repository error | Check `repoURL` against `git remote get-url origin`. A private repository needs the token Secret from challenge 20. |
| Argo CD still shows an old revision | Either the commit is not pushed, or the poll has not run. Push, then annotate with `refresh=normal`. |
| The sync failed once and never tries again | Argo CD retries the failed operation a few times and then waits. Push the fix as a new commit. If the Application then stays `OutOfSync`, read the next row. |
| You pushed the fix, and the Application stays `OutOfSync` for minutes | Argo CD keeps retrying the failed operation (`Retrying operation. Attempt #5` in `kubectl describe application`), and that retry can hold the new commit back. In the reference run the Application stayed `OutOfSync` for more than 10 minutes after the fix and moved on at once after one more small commit and a refresh. Push the fix, refresh (`kubectl annotate application kapra-shop -n argocd argocd.argoproj.io/refresh=normal --overwrite`), wait about 5 minutes, and if it still shows `OutOfSync`, push one more small commit (for example a line in `findings.md`) and refresh again. Nothing is wrong in your files. |
| Argo CD's Pods are refused after the policy | The policy has no `namespaceSelector`, so it reaches `argocd` too. Scope it to `kapra-shop`. |
| `daftar-db` stays the old Secret after you seal | The plain Secret was not pruned first. Check that `db-secret.yaml` left Git and the sync ran. |
| `fill in every ____ in findings.md` | Replace every blank with a sentence in your own words, then run the test again. |

## Cleanup

`node toolkit/cluster.mjs delete kc-c24` deletes the cluster, the three tools and the Sealed Secrets key with it; the SealedSecret in Git then opens nowhere, which is the point. Never `docker system prune`.
