# Challenge 20: a GitOps platform on kind

Each chapter of module 20 described one piece of a platform: a layout in Git, a controller that applies it, secrets you can commit, a rule at the door, and charts you can trust. Here they run together on your laptop, on one cluster, in four parts. After part 1 you change the apps only by pushing to your own GitHub repository; Argo CD does the rest.

| Part | Folder | About |
|---|---|---|
| 1 | `part-1-argo-cd-and-two-environments/` | Argo CD v3.6.1, dev and prod from your repository, a prod fix through Git, self-heal against a hand edit (35 minutes) |
| 2 | `part-2-secrets-you-can-commit/` | the plain dev password out of Git, a SealedSecret in, prod's encrypted with SOPS and age (30 minutes) |
| 3 | `part-3-a-policy-for-requests-and-limits/` | a Kyverno policy for requests and limits, scoped to the app Namespaces, that Argo CD's sync runs into (30 minutes) |
| 4 | `part-4-review-and-fix-a-chart/` | review and fix the warehouse team's chart: lint, schema, labels, helm-unittest, changelog, OCI push (35 minutes) |

Do the parts in order, on one cluster.

## The shared files

```
gitops/
  base/            deployment.yaml, service.yaml, kustomization.yaml (daftar-api, correct)
  overlays/dev/    kustomization.yaml (1 replica), db-secret.yaml (a plain Secret: part 2's fault)
  overlays/prod/   kustomization.yaml (2 replicas, image tag 1.0.1: part 1's fault)
  apps/            daftar-dev.yaml, daftar-prod.yaml (the Argo CD Applications: part 1's faults)
tools/registry.mjs the local registry kc-registry on 127.0.0.1:5001 (part 4)
lib.mjs            helpers the parts' scripts and tests share (no cluster); lib.test.mjs tests them
```

Every daftar object carries the label `kc.challenge: "20"`, and every daftar container sets requests and limits. You can build each overlay with no cluster: `kubectl kustomize challenges/challenge-20-platform-patterns/gitops/overlays/dev`.

## Before you start

You need the setup of challenge 0, Helm v4.3.2 from challenge 9 and chart-testing v3.15.0 from challenge 13, with `node toolkit/check-setup.mjs` printing no `FAIL` line. Your `kubernetes-challenges` repository must be on GitHub and pushed, because Argo CD reads it from there. A public repository needs nothing more; a private one needs a read-only token in a Secret in `argocd`, which part 1's README shows with placeholders. Never commit a real token.

This challenge adds four pinned tools. In a Codespace the dev container has them.

| Tool | Version | Where to get it |
|---|---|---|
| `kubeseal` | 0.41.2 | `https://github.com/bitnami/sealed-secrets/releases/tag/v0.41.2` (`kubeseal-0.41.2-<os>-<arch>.tar.gz`), or `brew install kubeseal` |
| `sops` | 3.13.3 | `https://github.com/getsops/sops/releases/tag/v3.13.3` (`sops-v3.13.3.linux.amd64`, `sops-v3.13.3.darwin.arm64`, `sops-v3.13.3.amd64.exe` renamed `sops.exe`) |
| `age`, `age-keygen` | 1.3.2 | `https://github.com/FiloSottile/age/releases/tag/v1.3.2` (`age-v1.3.2-<os>-<arch>.tar.gz`, `.zip` on Windows), `brew install age`, or `winget install --id FiloSottile.age` |
| helm-unittest | 1.2.1 | a Helm plugin, installed in part 4 |

```bash
kubeseal --version
sops --version
age --version
```

Make the cluster and load the image:

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
node toolkit/cluster.mjs create kc-c20
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c20
```

The context line must print `kind-kc-c20`. If it prints anything else, stop and run `kubectl config use-context kind-kc-c20`. Every script calls the context guard first and runs only against `kind-kc-c20`. Argo CD, kubeseal, Helm and ct use the same kubeconfig as kubectl, so check the context before you run them by hand. `kc-c20` has one node.

## What it pulls and what it costs

The node pulls the Argo CD, Sealed Secrets and Kyverno images the first time each starts; part 4 pulls `registry:3.1.2` on your machine. Each part's README lists its images. Sizes are measured in the reference run. The three platform tools install from their projects' own pinned manifests, and some of their Pods set no requests or limits (Argo CD's and the Sealed Secrets controller's); that is why part 3's policy is scoped to the app Namespaces, and why part 3's script reads the node's memory, so you see the cost.

## Clean up

Run all four tests once more, commit, then delete the cluster and the registry:

```bash
node --test challenges/challenge-20-platform-patterns/part-1-argo-cd-and-two-environments/test.mjs
node --test challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/test.mjs
node --test challenges/challenge-20-platform-patterns/part-3-a-policy-for-requests-and-limits/test.mjs
node --test challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart/test.mjs
git add challenges/challenge-20-platform-patterns facts.json
git commit -m "Challenge 20: a GitOps platform on kind"
git push
node toolkit/cluster.mjs delete kc-c20
docker rm -f kc-registry
```

Never use `docker system prune`. The scripts delete only the three Namespaces they create themselves (`kc-c20-scope`, `kc-c20-audit`, `kc-c20-outside`). Keep `~/kc-c20-age.txt` until the gate in chapter 20.10 is done, then delete it: without it nobody can open `prod-db.enc.yaml` again, which is fine for a fake password. Remove the image with `docker rmi daftar-api:1.0.0` if no later challenge needs it.

## Docker Desktop, WSL2 and Codespaces

| Path | What is different |
|---|---|
| All | Argo CD clones your repository from inside the kind node, so the node needs internet access. Nothing here needs cloud-provider-kind or `sudo`. |
| Docker Desktop | `kc-registry` listens on `127.0.0.1:5001` on your machine. A company proxy or VPN can stop the node from reaching GitHub. |
| WSL2 Docker Engine | Run git, kubectl, Helm and the scripts inside WSL2, with the Linux downloads. |
| Windows PowerShell | `$env:SOPS_AGE_KEY_FILE="$HOME\kc-c20-age.txt"` instead of `export`, and `$P4="challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart"`. |
| Codespace | The dev container has kubeseal, sops, age, Helm, ct and the helm-unittest plugin. Open the Argo CD UI with `kubectl port-forward svc/argocd-server -n argocd 8080:443` and the forwarded port 8080 in the Ports tab. |
