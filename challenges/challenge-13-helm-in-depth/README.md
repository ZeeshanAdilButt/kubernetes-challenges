# Challenge 13: a chart you can trust, and an upgrade you roll back

Why you care: in chapter 14.1 an upgrade went green and the shop broke. A chart is only trustworthy when its labels cannot drift, a missing value stops the render, its dependencies are locked, its migration runs at the right moment, its tests prove the database answers, and you can read a broken release and roll it back. This challenge builds that chart in four parts, on one release.

The four parts share one chart, `charts/daftar-api/`, which you improve part by part, and one subchart, `charts/postgres/`, which is given and correct.

| Part | Folder | About |
|---|---|---|
| 1 | `part-1-helpers-and-required-values/` | named templates, `nindent`, `required`, quoted env values (30 min) |
| 2 | `part-2-a-dependency-and-an-oci-registry/` | a dependency from a local OCI registry, the lock, install by digest (35 min) |
| 3 | `part-3-a-hook-and-a-test/` | a migration hook, an items test, chart-testing (35 min) |
| 4 | `part-4-a-broken-upgrade-rolled-back/` | a failed render, a bad release, a stuck release, rollbacks (30 min) |

Cluster `kc-c13` (one node), context `kind-kc-c13`. Every script calls `guard(13)` first. The release is `daftar-api` in the Namespace `daftar`. Every object the charts make carries `kc.challenge: "13"` and every container sets requests and limits.

## Tools and downloads

Helm v4.3.2 (chapter 10.6) and chart-testing `ct` v3.15.0: download `chart-testing_3.15.0_<os>_<arch>.tar.gz` (or the `.zip` on Windows) from `https://github.com/helm/chart-testing/releases/tag/v3.15.0` and put `ct` on your PATH, or `brew install chart-testing` and check the version. The images: `registry:3.1.2` for `kc-registry`, pulled once on your machine, and `postgres:18.6-alpine`, which the node pulls when Postgres first starts. Sizes are added after the reference run.

## Files shared by the parts

| Path | What |
|---|---|
| `secret.yaml` | the Secret `kapra-db-auth` with a fake password; the charts only name it, so it is in no release record |
| `charts/daftar-api/` | the chart you fix (parts 1 and 2) and extend (part 3) |
| `charts/postgres/` | the subchart: a StatefulSet with a claim, its Service (given) |
| `values/dev.yaml`, `values/prod.yaml` | dev is installed; prod is only rendered (kc-c13 has no external database) |
| `tools/registry.mjs` | starts `kc-registry` on `127.0.0.1:5001` and wires it into kc-c13 (idempotent) |
| `tools/decode-release.mjs` | decodes a Helm release Secret: `node challenges/challenge-13-helm-in-depth/tools/decode-release.mjs daftar-api -n daftar` |
| `lib.mjs` | what the tests and scripts share (render helpers) |
| `.gitignore` | keeps `dist/` and `charts/daftar-api/charts/*.tgz` out of Git |

## Setup

```bash
cd kubernetes-challenges
git pull
node toolkit/check-setup.mjs
helm version
ct version
node toolkit/cluster.mjs create kc-c13
kubectl config current-context
docker build -t daftar-api:1.0.0 apps/daftar-api
kind load docker-image daftar-api:1.0.0 --name kc-c13
```

## The safety rule

Every command runs against `kc-c13`. Helm and ct use the same kubeconfig and context as kubectl, so check the context before you run them by hand. The only other thing on your laptop is `kc-registry`, listening on `127.0.0.1:5001` only. The only Namespace a script deletes is `daftar-ct`, which part 3's script made. Never `docker system prune`, never `kubectl delete` across all namespaces.

## Save and clean up

```bash
node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs
node --test challenges/challenge-13-helm-in-depth/part-2-a-dependency-and-an-oci-registry/test.mjs
node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs
node --test challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/test.mjs
git add challenges/challenge-13-helm-in-depth facts.json
git commit -m "Challenge 13: a chart you can trust, and an upgrade rolled back"
git push
node toolkit/cluster.mjs delete kc-c13
docker rm -f kc-registry
```

The tests read your files and `facts.json`; the template tests need only Helm, so they still pass after the cluster is gone.

## What is different on Docker Desktop, WSL2 and Codespaces

- **The registry address.** `kc-registry` listens on `127.0.0.1:5001` on the machine that runs Docker. With Docker Desktop, Helm on macOS or Windows reaches it there. With Docker Engine inside WSL2, run Helm and ct inside WSL2 too.
- **Installing ct.** macOS: Homebrew or the darwin archive. Windows with Docker Desktop: the windows zip, with `ct.exe` on your PATH. Inside WSL2: the linux archive. In a Codespace, the dev container has ct v3.15.0 and Helm v4.3.2.
- **The copy command in PowerShell** is `Copy-Item -Recurse -Force challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/templates/* challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/`.
- **The diff.** kubectl calls a `diff` program. If PowerShell has none, run the diff line from Git Bash or inside WSL2.
- **No sudo, no load balancer.** Every check runs inside the cluster as a Helm test Pod.
