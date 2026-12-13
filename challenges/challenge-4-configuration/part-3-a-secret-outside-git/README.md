# Challenge 4, part 3: a Secret that stays out of Git

A password in Git stays in Git: deleting the file later does not remove it from history, and nothing warns you. This part loads the database password from a file that Git ignores, and a test scans your whole repository, history included, for that value.

## The idea

A Secret's `data` is base64, which is an encoding, not encryption: a committed Secret manifest is as good as plain text. Instead, each overlay gets a `secretGenerator` named `daftar-db` that reads `envs: [db.env]`, a file Git ignores. Like the ConfigMaps of part 2, the generated Secret gets a hash suffix, and Kustomize renames the `secretKeyRef` in the base Deployment to match.

The order matters: add the ignore rule before Git ever sees the file, because a `.gitignore` line does not affect a file Git already tracks.

The folder has two faults:

- the part's `.gitignore` has a comment and no rule;
- the prod overlay lists a committed `secret.yaml` with a base64 value. The value is a fake, `REPLACE-ME-fake-prod-password`, and it stays in the template's history on purpose, as the example of what history keeps. The scan looks only for your values.

What you change:

| File | What it must do |
|---|---|
| `.gitignore` | The line `db.env`. |
| `overlays/dev/db.env`, `overlays/prod/db.env` | Copied from the `.example` files; one line `DB_PASSWORD=` and a fake of your own, at least 8 characters, saved with LF line endings. Never committed. |
| `overlays/dev/kustomization.yaml`, `overlays/prod/kustomization.yaml` | `generatorOptions` with the label `app: daftar-api`, and a `secretGenerator` named `daftar-db` with `envs: [db.env]`. Prod drops `secret.yaml` from `resources`. |
| `overlays/prod/secret.yaml` | Delete it with `git rm`. |

Never put a real password in any file of this repository, ignored or not.

## Steps

Keep the cluster from part 1. Run every command from the root of your repository.

```bash
node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs
cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env.example challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env
cp challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env.example challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/db.env
git status --short challenges/challenge-4-configuration/part-3-a-secret-outside-git
```

Put your own fake in each `db.env`. `git status` shows both files as `??`: Git sees them and would add them with the next `git add`. Add `db.env` to the part's `.gitignore`, then:

```bash
git check-ignore -v challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev/db.env
git status --short challenges/challenge-4-configuration/part-3-a-secret-outside-git
```

The first prints the `.gitignore` file, the line number and the pattern that matched, then the path. The second no longer lists the two files. Now write both generators, then:

```bash
git rm challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/prod/secret.yaml
kubectl kustomize challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev
kubectl --context kind-kc-c4 apply -k challenges/challenge-4-configuration/part-3-a-secret-outside-git/overlays/dev
kubectl -n c4-p3-dev get secrets -l app=daftar-api
kubectl -n c4-p3-dev get secrets -l app=daftar-api -o jsonpath='{.items[0].data.DB_PASSWORD}' | base64 --decode
node challenges/challenge-4-configuration/part-3-a-secret-outside-git/run.mjs
node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs
```

The build shows your value in base64: do not paste that output anywhere. Only dev is applied; prod is built and not applied, which keeps the cluster small.

`run.mjs` stops if a `db.env` is missing, applies dev, asks the Pod through `GET /config` whether `DB_PASSWORD` is set (the route never returns the value), checks the Secret names, builds prod, checks the ignore rule, and scans every tracked text file and `git log --all -p` for both values and their base64. It prints counts only, never a value.

## Facts

| Name | Goal |
|---|---|
| `c4.p3.dev_secret_hashed` | `true` |
| `c4.p3.dev_db_password_set` | `true` |
| `c4.p3.prod_build_has_secret` | `true` |
| `c4.p3.secret_files_ignored` | `true` |
| `c4.p3.committed_secret_hits` | 0 |
| `c4.p3.secret_manifests_tracked` | 0 |

The test runs its own scan rather than trusting the facts: both `db.env` files exist with one line, LF endings, a value of 8 characters or more that is not the example; both are ignored and untracked; 0 hits in tracked files and in history; no tracked YAML file under `challenges/challenge-4-configuration/` has `kind: Secret`; both overlays build a hashed `daftar-db` Secret that the Deployment refers to. If the scan ever finds your value in history, change the value in `db.env` and run again, as you would at work. For a fake value there is no need to rewrite history.

## Save your proof and commit

```bash
node --test challenges/challenge-4-configuration/part-1-configmap-env-and-files/test.mjs
node --test challenges/challenge-4-configuration/part-2-two-overlays/test.mjs
node --test challenges/challenge-4-configuration/part-3-a-secret-outside-git/test.mjs
git status --short
git add challenges/challenge-4-configuration facts.json
git commit -m "Challenge 4: dev and prod from one base"
git push
node toolkit/cluster.mjs delete kc-c4
```

`git status --short` must not list a `db.env`. `facts.json` holds counts and seconds, never a value.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| PowerShell | `base64` is not a PowerShell command: use Git Bash for that one line, or the Node one-liner from chapter 5.3. `cp` works as written. |
| Windows editors | The test refuses a `db.env` with Windows line endings. Set your editor to LF for that file and save again. |
| WSL2 | Run every command inside WSL2, in the folder of your repository, so Git, kubectl and kind see the same files. |
| Codespace | `db.env` exists only in that codespace. If you delete the codespace, make the files again from the examples. |
| Docker Desktop | The scripts use `kubectl port-forward`, which works through `localhost` on every setup. |
