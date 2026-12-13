# Part 2: secrets you can commit

GitOps puts everything in Git, and a password in Git is a password everyone with read access has, forever. In this part you take the plain dev password out of Git and replace it with a sealed one that only your cluster can open, and you encrypt prod's with SOPS and an age key that stays in your home folder.

## The idea

- A **SealedSecret** is a Secret encrypted to the Sealed Secrets controller's public key. Only the controller in your cluster can open it, and only under the name and Namespace it was sealed for. Argo CD applies the SealedSecret; the controller makes the Secret.
- **SOPS** encrypts the values of a file (here everything under `data` and `stringData`) to one or more age keys and leaves the rest, such as the name, readable. Argo CD does not decrypt SOPS without a plugin, which its docs caution against, so you apply prod's by hand here (Flux would decrypt it natively).

The starter has two faults:

1. `../gitops/overlays/dev/db-secret.yaml` is a plain Secret in Git, and Argo CD has applied it.
2. `.sops.yaml` names the recipient `age1-REPLACE-ME`.

Take the plain file out of Git and wait until Argo CD's prune has deleted the old Secret before you seal: then the controller never meets a Secret of the same name that it does not own. The old password stays in your Git history forever, so treat it as leaked: the sealed Secret gets a new one, `dev-only-not-real-2`. Both passwords are made up for this throwaway cluster.

## Steps

Run from the root of your repository on `kc-c20`, after part 1. Steps 21 to 24 run inside the part folder (step 20 goes there, step 25 comes back), because SOPS looks for `.sops.yaml` in the folder you are in and the ones above it.

| # | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/test.mjs` | fails, naming `gitops/overlays/dev/db-secret.yaml` |
| 2 | `kubectl --context kind-kc-c20 apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml` | the controller in `kube-system` |
| 3 | `kubectl rollout status deployment/sealed-secrets-controller -n kube-system --timeout=180s` | `successfully rolled out` |
| 4 | `git rm challenges/challenge-20-platform-patterns/gitops/overlays/dev/db-secret.yaml` | |
| 5 | remove `- db-secret.yaml` from `resources` in `gitops/overlays/dev/kustomization.yaml` | |
| 6 | `git add challenges/challenge-20-platform-patterns/gitops/overlays/dev` | |
| 7 | `git commit -m "Challenge 20 part 2: no plain Secret in Git"` | |
| 8 | `git push` | |
| 9 | `kubectl --context kind-kc-c20 annotate application daftar-dev -n argocd argocd.argoproj.io/refresh=normal --overwrite` | |
| 10 | `kubectl get secret daftar-db -n daftar-dev` | an error with `NotFound`: prune deleted it (run it again after a few seconds if it still exists) |
| 11 | `kubectl --context kind-kc-c20 create secret generic daftar-db -n daftar-dev --from-literal=DB_PASSWORD=dev-only-not-real-2 --dry-run=client -o yaml \| kubeseal --format yaml > challenges/challenge-20-platform-patterns/gitops/overlays/dev/sealed-db.yaml` | no output; the file holds a `SealedSecret` |
| 12 | add `- sealed-db.yaml` to `resources` in `gitops/overlays/dev/kustomization.yaml` | |
| 13 | `git add challenges/challenge-20-platform-patterns/gitops/overlays/dev` | |
| 14 | `git commit -m "Challenge 20 part 2: a sealed Secret for dev"` | |
| 15 | `git push` | |
| 16 | `kubectl --context kind-kc-c20 annotate application daftar-dev -n argocd argocd.argoproj.io/refresh=normal --overwrite` | |
| 17 | `kubectl get sealedsecrets,secrets -n daftar-dev` | `sealedsecret.bitnami.com/daftar-db` and `secret/daftar-db` |
| 18 | `age-keygen -o ~/kc-c20-age.txt` | `Public key: age1...`; put that public key in `.sops.yaml` where it says `age1-REPLACE-ME` |
| 19 | `export SOPS_AGE_KEY_FILE=~/kc-c20-age.txt` | |
| 20 | `cd challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit` | |
| 21 | `kubectl --context kind-kc-c20 create secret generic daftar-db -n daftar-prod --from-literal=DB_PASSWORD=prod-only-not-real-2 --dry-run=client -o yaml > prod-db.yaml` | |
| 22 | `sops encrypt prod-db.yaml > prod-db.enc.yaml` | open it: the name is plain, the value is `ENC[...]` |
| 23 | `rm prod-db.yaml` | (`.gitignore` keeps it out of Git anyway) |
| 24 | `sops decrypt prod-db.enc.yaml \| kubectl --context kind-kc-c20 apply -f -` | `secret/daftar-db created` |
| 25 | `cd ../../..` | back at the repository root |
| 26 | `node challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/run.mjs` | one line per step, `facts written: c20.p2` |
| 27 | `node toolkit/facts.js c20.p2` | your ten facts |
| 28 | `node --test challenges/challenge-20-platform-patterns/part-2-secrets-you-can-commit/test.mjs` | passes |

Then commit `.sops.yaml`, `prod-db.enc.yaml`, `results.md` and `facts.json`. Never commit `~/kc-c20-age.txt` or any file with a line that starts `AGE-SECRET-KEY-`: that is the private key. The part's `.gitignore` keeps `prod-db.yaml` and `*age*.txt` out of Git; the key file lives outside the repository anyway.

## What run.mjs does

Context guard first. Then it reads the controller image and `kubeseal --version`, waits up to 120 s for `daftar-db` in `daftar-dev` and checks that a `SealedSecret` owns it, and scans every file `git ls-files` lists: no YAML document of `kind: Secret` in this challenge (a SOPS file keeps `kind: Secret` in clear and is not counted), and no age private key anywhere in the repository. It stops and names the file if it finds either. The experiment: it creates `kc-c20-scope`, applies a copy of `sealed-db.yaml` with only `metadata.namespace` changed, waits 20 s, records whether a Secret appeared there (it should not: the seal holds the name and Namespace), and deletes `kc-c20-scope`. Then SOPS: the name is readable, every value starts with `ENC[`, the age recipient is the one in `.sops.yaml`, and `sops decrypt` works with `SOPS_AGE_KEY_FILE` (it stops with `set SOPS_AGE_KEY_FILE in this terminal` otherwise). It compares key names only and never prints a value. Last, `daftar-db` must exist in `daftar-prod`.

Facts: `c20.p2.sealed_secrets_version`, `c20.p2.kubeseal_version`, `c20.p2.plain_secrets_in_git`, `c20.p2.dev_secret_from_sealed`, `c20.p2.copied_namespace_unsealed`, `c20.p2.sops_version`, `c20.p2.sops_values_encrypted`, `c20.p2.sops_metadata_readable`, `c20.p2.age_key_in_git`, `c20.p2.prod_secret_present`. It also writes `results.md`.

## Docker Desktop, WSL2 and Codespaces

| Path | What is different |
|---|---|
| Windows PowerShell | Use `age-keygen -o $HOME\kc-c20-age.txt` and `$env:SOPS_AGE_KEY_FILE="$HOME\kc-c20-age.txt"` instead of `export`. kubeseal ships as `kubeseal-0.41.2-windows-amd64.tar.gz`, SOPS as `sops-v3.13.3.amd64.exe` (rename it `sops.exe`), age as `age-v1.3.2-windows-amd64.zip` or `winget install --id FiloSottile.age`. |
| WSL2 Docker Engine | Run everything inside WSL2 with the Linux files: `kubeseal-0.41.2-linux-amd64.tar.gz`, `sops-v3.13.3.linux.amd64`, `age-v1.3.2-linux-amd64.tar.gz`. |
| macOS | `brew install kubeseal age`; SOPS from `sops-v3.13.3.darwin.arm64` (Apple silicon) on its release page. |
| Codespace | The dev container has kubeseal, sops and age. Set `SOPS_AGE_KEY_FILE` again in every new terminal. |

## What this part pulls

The node pulls `docker.io/bitnami/sealed-secrets-controller:0.41.2`. Sizes are measured in the reference run. The controller's manifest sets no requests or limits; it is the project's manifest, kept as it ships, and it runs in `kube-system`, which no policy of this challenge touches.

## About the reference files

The reference `sealed-db.yaml` opens only on the reference cluster, because a SealedSecret is encrypted to one controller's key, and the reference `prod-db.enc.yaml` opens only with the reference age key, which is not in any repository. Yours are made by your cluster and your key.
