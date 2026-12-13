# Lab 21.3: one app, two environments

Kapra's dev and prod run from two folders that someone copied weeks ago. They no longer agree, and the prod copy holds a password in Git. This is how most teams end up with two environments, and this lab is the way out: one description of the app, two small overlays, settings that roll the Pods when they change, and a password that never reaches Git. Chapter 21.3 is the full text.

## The task

`daftar-api` runs in dev from the folder `dev/` and in prod from the folder `prod/`. Both were copied from the same files. Since then, someone updated the image in dev and forgot prod, so prod still runs `daftar-api:0.9.0`. The prod copy also holds `secret.yaml`, a Secret manifest that was committed, so its value is in Git history.

Replace the two copies with one description of the app. The contract is in `CONTRACT.md`. The base holds the Deployment and the Service once, with no namespace, and generates the ConfigMap `daftar-config` with `LOG_LEVEL=info` and a `config.json`. You write `base/`, `overlays/dev/`, `overlays/prod/` and a `.gitignore` in this folder.

You are done when:

- each environment runs from its overlay, with the replicas, log level and page size of the contract, and `kubectl diff -k` on each overlay prints nothing;
- both Deployments read `daftar-config` and `daftar-db` by names with a hash suffix, and no overlay holds a copy of the Deployment;
- Git ignores both `db.env` files, tracks no Secret manifest, and the folders `dev/` and `prod/` are gone;
- the prod password is not the committed one, and changing `pageSize` to 40 in the prod overlay rolled the prod Pods by itself.

The ideas come from chapters 5.2 (ConfigMaps as variables and files), 5.3 (what a Secret protects and what history keeps), 5.4 (bases, overlays and generators), and 3.3 and 3.4 (labels and the Deployment selector). Challenge 4 (chapter 5.5) built the same pieces from a prepared base; here you build the base yourself.

## What it uses

- Cluster `kc-c21`, one node, context `kind-kc-c21`. Every lab of module 21 deletes and creates it again. Every script runs the context guard first and stops on any other context.
- Images `daftar-api:1.0.0` and `daftar-api:0.9.0`, both built from `apps/daftar-api` and loaded into the cluster. `0.9.0` is the same program with an older name, so the drifted prod copy can start.
- Host tools: kubectl (its built-in `kubectl kustomize`) and Git. No load balancer and no cloud-provider-kind in this lab.

## Commands

| Step | Command |
|---|---|
| Is an old cluster there? | `kind get clusters` |
| Delete it (only if the list shows `kc-c21`) | `node toolkit/cluster.mjs delete kc-c21` |
| Create a clean cluster | `node toolkit/cluster.mjs create kc-c21` |
| Check the context | `kubectl config current-context` (must print `kind-kc-c21`) |
| Build the images | `docker build -t daftar-api:0.9.0 apps/daftar-api` and `docker build -t daftar-api:1.0.0 apps/daftar-api` |
| Load them | `kind load docker-image daftar-api:0.9.0 --name kc-c21` and `kind load docker-image daftar-api:1.0.0 --name kc-c21` |
| Start the clock, apply the copies | `node challenges/lab-21-3-two-environments/start.mjs` |
| Work in the lab folder | `cd challenges/lab-21-3-two-environments` |
| Compare the copies (hint 1) | `diff -r dev prod \| grep -E '^[<>]'` |
| Read each build before you apply it | `kubectl kustomize overlays/dev` and `kubectl kustomize overlays/prod` |
| Apply the overlays | `kubectl --context kind-kc-c21 apply -k overlays/dev` and `kubectl --context kind-kc-c21 apply -k overlays/prod` |
| Is each `db.env` ignored? | `git check-ignore -v overlays/dev/db.env overlays/prod/db.env` |
| Remove the copies | `git rm -r dev prod` |
| After the change to `pageSize` 40 | `kubectl diff -k overlays/prod`, then apply the overlay |
| Watch the prod Pods roll | `kubectl -n daftar-prod rollout status deployment/daftar-api` |
| Back to the root, and check | `cd ../..` and `node --test challenges/lab-21-3-two-environments/test.mjs` |
| No `db.env` in the list? | `git status --short` |
| Commit | `git add challenges/lab-21-3-two-environments facts.json`, `git commit -m "Lab 21.3: one base, two overlays"`, `git push` |

`start.mjs` writes the time you started (`l21.3.started_at`) to `facts.json`; `start.mjs --again` starts the clock again. While `dev/` and `prod/` exist, it applies both namespaces and both copies, creates the dev Secret `daftar-db` by command with a made-up value (as the copies expect) and waits for both rollouts. Once the copies are gone, it applies nothing.

Make Git ignore `db.env` in this folder before you write either `db.env` file. Each `db.env` holds one line, `DB_PASSWORD=<a made-up value>`, of 8 or more characters; the prod value must be a new one. `git status --short --untracked-files=all | grep db.env` shows whether Git would add them.

The test checks your files first (the base, both overlays, `.gitignore`, both `db.env`), then builds both overlays with `kubectl kustomize`, then checks Git: both `db.env` ignored and untracked, no tracked Secret manifest, `dev/` and `prod/` gone, and 0 hits for your two new values and their base64 in the tracked files and in `git log --all -p`. It does not look for the old prod value, which is in history by design. Then it reads the cluster: `kubectl diff -k` on each overlay, the replicas and the hashed names in both Pod templates, `GET /config` of one Pod per environment through a port-forward (it reports `dbPasswordSet`, never the value), and the prod ReplicaSets, which show that the change rolled the Pods. When every check passes, it writes `l21.3.minutes` (on the first full pass only), `l21.3.dev_log_level`, `l21.3.prod_log_level`, `l21.3.prod_page_size`, `l21.3.prod_ready_replicas`, `l21.3.committed_secret_hits`, `l21.3.prod_password_changed` and `l21.3.passed`. `node toolkit/facts.js l21.3` shows them. `node challenges/lab-21-3-two-environments/run.mjs` reads the replicas and `GET /config` again at any time, without the checks.

To check only your files, with no cluster, no kubectl and no Git history: `KC_STATIC_ONLY=1 node --test challenges/lab-21-3-two-environments/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | Nothing in the commands. On Windows, save `db.env` with LF line endings: a carriage return becomes part of the password, and the test refuses it. |
| Linux, or Docker Engine in WSL2 | The same commands. In WSL2, run every command and keep the repository inside WSL2. |
| GitHub Codespace | The same commands. The Codespace's kubectl has `kubectl kustomize` built in. |

## If it does not work

| You see | Do this |
|---|---|
| `no matches for Id Deployment` from the prod patch | The base still names a namespace. Delete the `namespace:` lines in the base files. |
| `field is immutable` when you apply an overlay | The selector in the base differs from the copies. Keep `matchLabels: {app: daftar-api}`. |
| Prod Pods wait in `CreateContainerConfigError` | The Secret the Pods name is missing there. Check the `secretGenerator` and `db.env` of the prod overlay. |
| The build shows `name: daftar-config` with no hash | The base still lists a plain ConfigMap file. Replace it with a `configMapGenerator`. |
| `git status` lists a `db.env` | The ignore line is missing, or the file was added first. Run `git rm --cached` on it and choose a new value. |
| `pageSize` is 40 in the cluster but no Pod rolled | You edited the live ConfigMap. Change the file in `overlays/prod` and apply the overlay. |

## Cleanup

Keep the cluster for now: the next lab deletes it anyway. To remove it yourself: `node toolkit/cluster.mjs delete kc-c21`. It deletes that cluster and its context only. The images stay on your machine; `docker image rm daftar-api:0.9.0` removes the old name.

Every password in this lab is a made-up value for a throwaway kind cluster. Never put a real password in a file here, and never commit a `db.env`.
