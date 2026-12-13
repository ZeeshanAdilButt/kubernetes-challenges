# Part 1: Argo CD and two environments

Somebody fixes prod by hand at night, and a week later nobody knows why prod and Git disagree. In this part Git becomes the only way to change dev and prod: Argo CD reads your repository and applies it, and with self-heal it also undoes a hand edit. You measure how long a hand edit in prod survives.

## The idea

An Argo CD **Application** names a path in Git (`gitops/overlays/dev` or `gitops/overlays/prod`) and a Namespace. Argo CD reports two things about it: **sync status** (does the cluster match Git?) and **health status** (does it work?). `prune` deletes what left Git; `selfHeal` undoes a change made in the cluster. Synced and Healthy together is the only state that means done.

The starter has three faults:

1. Both Applications in `../gitops/apps/` point at `YOUR-NAME`, a repository that does not exist.
2. The prod overlay `../gitops/overlays/prod/kustomization.yaml` pins `newTag: "1.0.1"`, an image your node does not have: prod is Synced but stays Progressing with `ImagePullBackOff`.
3. The prod Application has no `selfHeal`, so a hand `kubectl scale` stays.

You fix all three in Git. Dev stays without `selfHeal` on purpose, so the script can compare the two.

## Your repository must be on GitHub

Argo CD clones your `kubernetes-challenges` repository from inside the kind node, so it must be on GitHub and pushed, and the node needs internet access. A public repository needs no credentials. A private one needs a read-only token (a fine-grained token with Contents: Read-only on this one repository) in a Secret in `argocd` with the label `argocd.argoproj.io/secret-type: repository`. Create it from the command line, after you install Argo CD, and never write it to a file in this repository:

```bash
kubectl --context kind-kc-c20 create secret generic kubernetes-challenges-repo -n argocd \
  --from-literal=type=git \
  --from-literal=url=https://github.com/<your-github-name>/kubernetes-challenges.git \
  --from-literal=username=<your-github-name> \
  --from-literal=password=<your-read-only-token>
kubectl --context kind-kc-c20 label secret kubernetes-challenges-repo -n argocd argocd.argoproj.io/secret-type=repository
```

The values in angle brackets are placeholders. Never commit a real token: `facts.json` and your commits are meant to be pushed. The token lives only in this throwaway cluster and goes when you delete it.

## Steps

Run every command from the root of your `kubernetes-challenges` repository, on the cluster `kc-c20` (context `kind-kc-c20`), after the setup in the challenge README.

| # | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs` | fails: `put your repository in repoURL` |
| 2 | `git remote get-url origin` | your repository; write it as `https://github.com/<you>/kubernetes-challenges.git` in both `repoURL` lines |
| 3 | `git add challenges/challenge-20-platform-patterns/gitops/apps` | |
| 4 | `git commit -m "Challenge 20 part 1: point the Applications at my repository"` | |
| 5 | `git push` | Argo CD reads GitHub, not your disk |
| 6 | `kubectl --context kind-kc-c20 create namespace argocd` | |
| 7 | `kubectl --context kind-kc-c20 apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.1/manifests/install.yaml` | many `serverside-applied` lines |
| 8 | `kubectl wait --for=condition=Available deployment --all -n argocd --timeout=300s` | every Deployment `condition met` |
| 9 | `kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/gitops/apps/` | two Applications created |
| 10 | `kubectl get applications -n argocd -w` | both `Synced`; dev `Healthy`, prod `Progressing` (Ctrl+C after a minute) |
| 11 | `kubectl get pods -n daftar-prod` | `ImagePullBackOff` |
| 12 | `kubectl describe pods -n daftar-prod \| grep -m 3 -i "image"` | `daftar-api:1.0.1` |
| 13 | edit `gitops/overlays/prod/kustomization.yaml`: `newTag: "1.0.0"` | |
| 14 | `kubectl kustomize challenges/challenge-20-platform-patterns/gitops/overlays/prod \| grep image:` | `image: daftar-api:1.0.0` |
| 15 | `git add challenges/challenge-20-platform-patterns/gitops/overlays/prod` | |
| 16 | `git commit -m "Challenge 20 part 1: prod runs the image we have"` | |
| 17 | `git push` | |
| 18 | `kubectl --context kind-kc-c20 annotate application daftar-prod -n argocd argocd.argoproj.io/refresh=normal --overwrite` | Argo CD looks now instead of within about three minutes |
| 19 | `kubectl get applications -n argocd` | prod `Synced` and `Healthy` |
| 20 | write `true` or `false` for `prod_manual_scale_stays` in `prediction.json` | your guess: with no self-heal, does a hand scale of prod stay? |
| 21 | `git add challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/prediction.json` | |
| 22 | `git commit -m "Challenge 20 part 1: my guess"` | |
| 23 | `kubectl --context kind-kc-c20 scale deployment daftar-api -n daftar-prod --replicas=4` | |
| 24 | `kubectl get applications -n argocd` | prod `OutOfSync` |
| 25 | `kubectl get deployment daftar-api -n daftar-prod` | `4/4`: the drift is reported, not undone |
| 26 | add `selfHeal: true` under `automated` in `gitops/apps/daftar-prod.yaml` | |
| 27 | `kubectl --context kind-kc-c20 apply -f challenges/challenge-20-platform-patterns/gitops/apps/daftar-prod.yaml` | |
| 28 | `kubectl --context kind-kc-c20 scale deployment daftar-api -n daftar-prod --replicas=5` | |
| 29 | `kubectl get deployment daftar-api -n daftar-prod -w` | back to `2/2` (Ctrl+C) |
| 30 | `node challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/run.mjs` | one line per step, `facts written: c20.p1` |
| 31 | `node toolkit/facts.js c20.p1` | your twelve facts |
| 32 | `node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs` | passes |

Then commit the Application (`gitops/apps/daftar-prod.yaml`), `results.md` and `facts.json`.

## What run.mjs does

It runs the context guard first, then reads the `argocd-server` image (it stops with `install Argo CD v3.6.1 first` when Argo CD is missing), compares both `repoURL` values with `git remote get-url origin` in its `https` form (it stops with `repoURL does not match your origin`), checks that `prediction.json` holds a guess and is committed, refreshes both Applications and waits up to 240 s for both to be `Synced` and `Healthy`. Then it scales dev to 3, waits 30 s and reads the replicas and the sync status (dev has no self-heal, so the drift should stay), and scales dev back to 1. Then three times: it scales prod to 5 and polls every 0.5 s until Argo CD has set it back to 2, and keeps the median as `c20.p1.prod_revert_s`. If the three times grow from run to run, that is Argo CD backing off repeated self-heals of one Application.

Facts: `c20.p1.argocd_version`, `c20.p1.apps_synced`, `c20.p1.apps_healthy`, `c20.p1.repo_matches_origin`, `c20.p1.git_revision`, `c20.p1.prod_image_tag`, `c20.p1.prod_ready_replicas`, `c20.p1.dev_drift_left`, `c20.p1.dev_sync_status_after_drift`, `c20.p1.prod_drift_reverted`, `c20.p1.prod_revert_s`, `c20.p1.prediction_prod_manual_scale_stays`. It also writes `results.md`.

## Docker Desktop, WSL2 and Codespaces

| Path | What is different |
|---|---|
| Docker Desktop | The kind node reaches GitHub through Docker Desktop's network; a company proxy or VPN can block it. An Application with `ComparisonError` and a timeout means the node cannot reach GitHub. |
| WSL2 Docker Engine | Run git, kubectl and the scripts inside WSL2, where the cluster runs. |
| Codespace | Your repository is already on GitHub. Open the Argo CD UI with `kubectl port-forward svc/argocd-server -n argocd 8080:443` and the forwarded port 8080 in the Ports tab. |

## What this part pulls

The kind node pulls the Argo CD images the first time each Pod starts: `quay.io/argoproj/argocd:v3.6.1`, `ghcr.io/dexidp/dex:v2.46.0` and `public.ecr.aws/docker/library/redis:8.10.1-alpine`. `daftar-api:1.0.0` is built on your machine and loaded with `kind load`. Sizes are measured in the reference run.

Argo CD's install manifest sets no requests or limits on its Pods. That is the project's manifest, kept as it ships; part 3's policy is scoped to the app Namespaces so it never touches it.

## If it does not work

| You see | Do this |
|---|---|
| `ComparisonError` with `repository not found` or `authentication required` | Compare `repoURL` with `git remote get-url origin` in `https` form; a private repository needs the token Secret above. |
| The Application still shows the old revision | Argo CD polls about every three minutes. Run the `refresh=normal` annotation, then look again. |
| `metadata.annotations: Too long` during the install | You left out `--server-side`. Run step 7 exactly as written. |
