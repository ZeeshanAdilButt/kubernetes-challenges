# Challenge 18 part 1: scan the course images

A known hole in an image you ship is your problem, whether or not you wrote the code (chapter 18.1). When someone asks "are we affected, and what did we decide?", you want a scan made with a scanner you can name exactly, a decision for every serious finding, and proof of what your cluster really runs.

## The idea

- **A pinned scanner.** `TRIVY` in `../lib.mjs` names Trivy v0.76.2 by its digest, so the scan is repeatable: the same bytes every time. The vulnerability database lives in the Docker volume `c18-trivy-cache` and is downloaded once.
- **The table.** Trivy lists each HIGH and CRITICAL finding with its package, installed version and fixed version. `run.mjs` writes them to `scans/summary.json`.
- **Fix now, plan or accept.** Fix now when a fix exists and the package runs in your service; plan when a fix exists but the risk is low; accept when there is no fix or the code never runs. Every accepted finding goes into `.trivyignore` with a `#` comment line above it that says why, and an `exp:YYYY-MM-DD` date no more than 90 days after the scan.
- **`imageID`.** The Pod spec says what was asked for (`daftar-api:1.0.0`); the container status says what the node runs. Copy that value into `triage.md`.

## Steps

Run from the root of your `kubernetes-challenges` repository, after the setup of the chapter (cluster `kc-c18`, both images built, `daftar-api:1.0.0` loaded, `namespaces.yaml` applied).

| Step | Command | What you should see |
|---|---|---|
| 1 | `P1=challenges/challenge-18-security-in-depth/part-1-scan-the-course-images` | nothing |
| 2 | `node --test $P1/test.mjs` | fails: blanks in `triage.md`, the placeholder in `.trivyignore`, no facts |
| 3 | `kubectl --context kind-kc-c18 apply -f $P1/app.yaml` | `deployment.apps/daftar-api created` |
| 4 | `mkdir -p $P1/images` | nothing |
| 5 | `docker save daftar-api:1.0.0 -o $P1/images/daftar-api.tar` | nothing |
| 6 | `docker save daftar-web:1.0.0 -o $P1/images/daftar-web.tar` | nothing |
| 7 | `TRIVY=ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb` | nothing |
| 8 | `docker run --rm -v "$PWD/$P1/images:/work" -v c18-trivy-cache:/root/.cache $TRIVY image --input /work/daftar-api.tar --severity HIGH,CRITICAL` | the database download (first time), the base found, a `Total:` line and a table if there are findings |
| 9 | `docker run --rm -v "$PWD/$P1/images:/work" -v c18-trivy-cache:/root/.cache $TRIVY image --input /work/daftar-api.tar --severity CRITICAL --ignore-unfixed --exit-code 1` | the gate's scan |
| 10 | `echo $?` | `1` if a critical finding has a fix, else `0` |
| 11 | `kubectl get pods -n c18 -l app=daftar-api -o 'custom-columns=POD:.metadata.name,ASKED:.spec.containers[0].image,GOT:.status.containerStatuses[0].imageID'` | `ASKED` `daftar-api:1.0.0`, `GOT` the image ID the node reports |
| 12 | `node $P1/run.mjs` | the scanner line, one line per image (critical, high, fixable, end of life), the gate's exit code and the Pod line |
| 13 | edit `triage.md` and `.trivyignore` | one row per finding with a decision and a reason, or `No HIGH or CRITICAL findings.`; delete the placeholder line; copy `GOT` into `Running imageID:` |
| 14 | `node toolkit/facts.js c18.p1` | the `c18.p1` facts |
| 15 | `node --test $P1/test.mjs` | passes |
| 16 | `git add $P1/triage.md $P1/.trivyignore $P1/scans/summary.json facts.json` | nothing |
| 17 | `git commit -m "Challenge 18 part 1: scan and triage the course images"` | one commit |

The facts: `c18.p1.trivy_ref`, `c18.p1.daftar_api_critical`, `_high`, `_fixable` and `_eosl`, the same four for `daftar_web`, `c18.p1.gate_exit_code`, `c18.p1.image_asked` and `c18.p1.image_id`. Your counts are yours alone: they depend on the database on the day you scan.

`images/` is in `.gitignore`, so the tar files are never committed. Cleanup at the end of the challenge removes the cache with `docker volume rm c18-trivy-cache`.

## What this part pulls

The pinned Trivy image, once, and Trivy's vulnerability database into the volume `c18-trivy-cache` (keep about 2 GB free). Sizes are measured in the reference run.

> **Docker Desktop, WSL2 and Codespaces**
> - **PowerShell on Windows:** `$TRIVY = "ghcr.io/aquasecurity/trivy:0.76.2@sha256:8f6bb947dbc528902e11f2f5be52f7b519f6a39d5d148f41166f2040499768fb"`, `$P1 = "challenges/challenge-18-security-in-depth/part-1-scan-the-course-images"`, use `${PWD}` in the volume paths, and `echo $LASTEXITCODE` in place of `echo $?`.
> - **Docker Engine in WSL2:** run everything inside WSL2, so the volume paths are Linux paths.
> - **Codespaces:** the database download counts against the codespace's disk. Stop the codespace when you finish.
