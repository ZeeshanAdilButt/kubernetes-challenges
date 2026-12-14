# Capstone part 2: ship it

Why you care: part 1 ran Kapra from your laptop, from a folder nobody else can release the same way twice. A team ships one versioned chart, tested on a throwaway cluster before it reaches the real one, released by an image digest nobody can move, without dropping a request.

The idea: your own Helm chart in `kapra/chart/`, accepting the values contract below; a local registry `kc-registry` (`registry:3.1.2` on `127.0.0.1:5001`) that gives you digests; `values/kc-c14.yaml` with those digests; and `.github/workflows/kapra.yml`, which lints, creates a kind cluster, installs with `--wait` and runs `helm test`.

About 2.5 hours.

## The values contract

| Key | Meaning | Default in `values.yaml` |
|---|---|---|
| `web.image` | full image reference | `daftar-web:1.0.0` |
| `web.version` | `VERSION` of web | `1.0.0` |
| `web.replicas` | replicas of web | `2` |
| `api.image` | full image reference | `daftar-api:1.0.0` |
| `api.version` | `VERSION` of the api | `1.0.0` |
| `postgres.image` | full image reference | `postgres:18.6-alpine` |
| `db.host` | the host the api connects to | `postgres` |
| `db.secretName` | the Secret that holds the password | `kapra-db` |

You may add keys. The chart renders every contract object except the Namespace and the Secret. It needs: a `checksum/...` annotation on each Pod template whose ConfigMap lives in the chart; the migration Job as a hook with `helm.sh/hook: post-install,post-upgrade`, because a Job's template cannot change in place; a chart test under `templates/tests/` with `helm.sh/hook: test` that gets `http://daftar-web/` and exits 0 only on 200, restricted-compliant, with requests and limits.

## Traps

1. The registry has to be reachable from the nodes: inside a node `localhost` is the node itself; `tools/registry.mjs` gives the nodes a route. 2. A plain Job template cannot be upgraded: its template is immutable. 3. Helm 4 does not wait unless you ask: `--wait` and a timeout, in your release command and your workflow. 4. A ConfigMap change does not roll Pods without a checksum annotation. 5. CI has no local registry: the job builds and loads the images by tag, which is why `values/ci.yaml` names tags and `values/kc-c14.yaml` digests; say in your defence what that means CI does not prove.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-14-capstone/part-2-ship-it/test.mjs` | Fails. |
| 2 | `node challenges/challenge-14-capstone/tools/registry.mjs` | `registry: localhost:5001 ready for kc-c14 (3 nodes)` |
| 3 | `node challenges/challenge-14-capstone/tools/push.mjs daftar-api:1.0.0` | One line: `localhost:5001/daftar-api@sha256:...` |
| 4 | `node challenges/challenge-14-capstone/tools/push.mjs daftar-web:1.0.0` | |
| 5 | Write the chart and `values/kc-c14.yaml`. | |
| 6 | `helm lint --strict challenges/challenge-14-capstone/kapra/chart -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml` | |
| 7 | `helm template kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml` | Read it. |
| 8 | `kubectl --context kind-kc-c14 delete namespace kapra` | Removes part 1's objects, the Secret and the claim (the data); the migration seeds the same rows again. On a real shop the move is planned so the claim stays. |
| 9 | `kubectl --context kind-kc-c14 apply -f challenges/challenge-14-capstone/kapra/manifests/namespace.yaml` | |
| 10 | `kubectl --context kind-kc-c14 -n kapra create secret generic kapra-db --from-env-file=challenges/challenge-14-capstone/kapra/manifests/db.env` | |
| 11 | `helm --kube-context kind-kc-c14 upgrade --install kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml --wait --timeout 5m` | |
| 12 | `helm test kapra -n kapra` | Succeeded. |
| 13 | `docker build --label org.opencontainers.image.version=1.1.0 -t daftar-api:1.1.0 apps/daftar-api` | |
| 14 | `docker build --label org.opencontainers.image.version=1.1.0 -t daftar-web:1.1.0 apps/daftar-web` | |
| 15 | `node challenges/challenge-14-capstone/tools/push.mjs daftar-api:1.1.0` | |
| 16 | `node challenges/challenge-14-capstone/tools/push.mjs daftar-web:1.1.0` | |
| 17 | Edit `values/kc-c14.yaml`: the new digests, `web.version` and `api.version` `1.1.0`. | |
| 18 | `git add challenges/challenge-14-capstone/kapra/values/kc-c14.yaml` | |
| 19 | `git commit -m "Release 1.1.0 by digest"` | |
| 20 | Terminal A: `node challenges/challenge-14-capstone/part-2-ship-it/run.mjs` | `load running against ...` |
| 21 | Terminal B: `helm --kube-context kind-kc-c14 upgrade --install kapra challenges/challenge-14-capstone/kapra/chart -n kapra -f challenges/challenge-14-capstone/kapra/values/kc-c14.yaml --wait --timeout 5m` | |
| 22 | `helm history kapra -n kapra` | |
| 23 | `node toolkit/facts.js c14.p2` | |
| 24 | Write `.github/workflows/kapra.yml` and `values/ci.yaml`. | |
| 25 | `node challenges/challenge-14-capstone/part-2-ship-it/ci-local.mjs` | One line per check, `ok` or `MISSING`. |
| 26 | `node --test challenges/challenge-14-capstone/part-2-ship-it/test.mjs` | Passes. |
| 27 | Push, open the Actions tab, copy the link of the green run for `DEFENCE.md`. | |
| 28 | `git status --short` | No `db.env`. |
| 29 | `git add challenges/challenge-14-capstone .github/workflows/kapra.yml facts.json` | |
| 30 | `git commit -m "Capstone part 2: a chart, a pipeline and a deploy by digest"` | |
| 31 | `git push` | |

## What run.mjs and ci-local.mjs do

`run.mjs` checks that `kapra` is deployed, starts the load through `kapra-gateway` (4 workers, one `GET /` every 200 ms each, about 20 a second, a new connection per request, 3 s timeout; refused, reset, timed out or 5xx counts as failed), waits up to 10 minutes for both Pod templates to change and both rollouts to complete, keeps the load 5 s more, waits until Helm marks the new revision `deployed` (up to 120 s), then runs `helm test` and checks every web and api container runs by digest. `ci-local.mjs` runs the cluster-free steps of the workflow (lint and render with both values files) and checks `kapra.yml` as text: `pull_request` and `push` to `main`, every `uses:` pinned to a 40-character SHA, a kind cluster, both images built and loaded, `helm lint`, the Gateway API CRDs installed and waited for before the chart, an install with `--wait`, `helm test`, no `:latest`.

```text
context guard: ok (kind-kc-c14)
release kapra: deployed, revision <r>, web <v>, api <v>
load running against http://<host>:<port>, 20 requests a second. Release the new version now from a second terminal.
template changed: web and api
requests <total>   failed <n>   (refused <a>, reset <b>, timeout <c>, 5xx <d>)
versions seen: <v1> <x>, <v2> <y>
rollout took <s> s
helm test: passed   images by digest: yes
```

## The test

Static, no Helm: `Chart.yaml` and the values contract, the templates (a hook Job, a chart test, a checksum annotation), `values/kc-c14.yaml` by digest, `values/ci.yaml`, and the workflow checks above. Static, Helm needed (no cluster): `helm lint --strict` with both values files; `helm template` with `kc-c14.yaml` passes the same object checks as part 1; no rendered Secret and no password of `db.env`; both images render as `localhost:5001/<name>@sha256:<64 hex>`; `--set api.version=9.9.9`, `--set db.host=elsewhere` and `--set db.secretName=other` change what they should; checksum annotations; the hook and the test. Live: `c14.p2.failed_requests` 0, `versions_seen_count` 2 or more, `images_by_digest`, `helm_test_passed`, `helm_revision` 2 or more, `ci_local_ok`. The test cannot see GitHub: the link of the green run is checked as text in part 4.

## If it does not work

| You see | Do this |
|---|---|
| A push says the connection was refused | `node challenges/challenge-14-capstone/tools/registry.mjs` again; it is safe to run twice. |
| `ErrImagePull` for a `localhost:5001` image | A node has no route to the registry: run `tools/registry.mjs` again, then delete the failing Pod. |
| `helm upgrade` says a field of the Job is immutable | Trap 2. |
| An object already exists and is not part of the release | A part 1 object is still there: delete the namespace and start at step 8. |
| `helm upgrade` returns at once, Pods not ready | `--wait` is missing (trap 3). |
| `helm history kapra -n kapra` shows the last revision as `pending-upgrade` | Helm saved a stale copy of the release. Do not run `helm test` while `helm upgrade` is still running. Wait for `helm upgrade` to return, then check `helm history` again. If it still says `pending-upgrade`, delete that revision's Secret (`kubectl -n kapra delete secret sh.helm.release.v1.kapra.v<N>`), then run the same `helm upgrade` again. |
| `helm test` fails | `kubectl logs -n kapra <test Pod>`; most often a network allow is missing for it. |
| `c14.p2.failed_requests` is not 0 | Look at when the failures came, then at web's and the api's readiness and preStop (challenge 5). |
