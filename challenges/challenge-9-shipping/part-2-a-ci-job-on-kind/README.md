# Challenge 9, part 2: a CI job on kind

A pipeline that is green for the wrong reason is worse than a red one: it tells the team a release works when nobody checked. The workflow here looks right. It builds, lints, renders, installs and tests the chart on a kind cluster, and yet its install step passes at once while nothing can start. You fix it, and you run the very same steps on your laptop, so the evidence does not depend on GitHub.

## The idea

A test job in CI makes a throwaway kind cluster, builds the image, loads it into the kind node (a node has its own image store, so an image in the runner's Docker is not in it), installs the chart with `--wait` and a timeout, and runs `helm test`. Each action it uses is pinned to a full commit SHA, because a tag such as `@v7` can be moved and a SHA cannot. The token is cut to `contents: read`, and the job uses no secret and no cluster credentials.

`challenge-9.yml` in this folder is the starter workflow, with three faults:

- the four actions are pinned to moving tags;
- no step loads the built image into the kind node;
- the install has no `--wait` and no `--timeout`.

The workflow is kept in this folder so that it does not run on every push before you reach this challenge. You copy it to `.github/workflows/`, where GitHub looks for workflows, and fix the copy.

`ci-local.mjs` reads `.github/workflows/challenge-9.yml` (job `chart-on-kind`) and runs it against `kc-c9`. Each `uses:` step becomes a check on your laptop: your working copy, Node.js 24, Helm 4 and a running `kc-c9`. Then it removes the Namespace `daftar-ci`, like a fresh runner, and runs every `run:` line in order from the repository root, timing each, and stops at the first failure. There is one list of steps, in one file, so if the local run passes and the GitHub run fails, the difference is in the setup actions or the runner. `ci-local.mjs` cannot run GitHub expressions (`${{ ... }}`); keep the run lines plain.

## What you need

Part 1 done (the chart lints and its seven template tests pass), Helm 4, and the cluster `kc-c9`. The context guard stops every script unless the context is `kind-kc-c9`. The part pulls nothing new: the build makes `daftar-api:1.0.0-ci` from `apps/daftar-api`, on the same base image as `daftar-api:1.0.0`. Sizes are measured in the reference run.

## Steps

Run every command from the root of your `kubernetes-challenges` repository.

| Step | Command | What you should see |
|---|---|---|
| 1 | `mkdir -p .github/workflows` | |
| 2 | `cp challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/challenge-9.yml .github/workflows/challenge-9.yml` | |
| 3 | `node --test challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs` | fails on the three faults, and the facts are missing |
| 4 | `node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs` | four `skip` lines, `clean start: namespace daftar-ci removed`, steps 1 to 4 `ok`, step 5 `Smoke test` `FAIL` after 120 s |
| 5 | `kubectl -n daftar-ci get pods` | `ImagePullBackOff` for the api Pods and the test Pod |
| 6 | `kubectl -n daftar-ci describe pod -l app.kubernetes.io/name=daftar-api` | events: the image `daftar-api:1.0.0-ci` could not be pulled |
| 7 | edit `.github/workflows/challenge-9.yml` | after the build, a step `name: Load it into the kind node` with `run: kind load docker-image daftar-api:1.0.0-ci --name kc-c9`; `--wait --timeout 180s` at the end of the install line |
| 8 | `git ls-remote https://github.com/actions/checkout refs/tags/v7.0.1` | a 40-character SHA, then the tag |
| 9 | `git ls-remote https://github.com/actions/setup-node refs/tags/v7.1.0` | |
| 10 | `git ls-remote https://github.com/azure/setup-helm refs/tags/v5.1.0` | |
| 11 | `git ls-remote https://github.com/helm/kind-action refs/tags/v1.15.2` | |
| 12 | pin the four actions | for example `uses: helm/kind-action@ea822c7bf1874f08e5a491df991c228edffc3376 # v1.15.2` |
| 13 | `node challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/ci-local.mjs` | six steps, each `ok`; the install step is now the slow one; `facts written: c9.p2` |
| 14 | `node toolkit/facts.js c9.p2` | your numbers |
| 15 | `node --test challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/test.mjs` | passes |

On 2026-11-15 the four SHAs were `3d3c42e5aac5ba805825da76410c181273ba90b1` (checkout v7.0.1), `949feb2413d6458794dcd2491c4babbbce0c15c1` (setup-node v7.1.0), `2f5e7bc67f1f9972ab16657bb795f36d8f04de0e` (setup-helm v5.1.0) and `ea822c7bf1874f08e5a491df991c228edffc3376` (kind-action v1.15.2). A newer release is fine, as long as you pin its SHA.

`ci-local.mjs` prints `step <i>/<n>  <name>`, the step's own output, then `step <i>/<n>  <name>  ok in <s> s` or `FAIL in <s> s`. It writes `results.md` with its own lines and, when a step failed, that step's last 30 output lines, and these facts: `c9.p2.run_steps_count`, `c9.p2.steps_passed`, `c9.p2.failed_step`, `c9.p2.total_s`, `c9.p2.step_s`, `c9.p2.uses_count`, `c9.p2.uses_pinned_count`, `c9.p2.kind_load_present` and `c9.p2.helm_test_phase`. It exits 1 when a step failed. Before every step it checks again that the context is still `kind-kc-c9`.

## Your own run on GitHub (optional)

The tests read the local run. A run on GitHub is your own, and `ci-run.json` is where you record it; it is not tested.

```bash
git checkout -b challenge-9
git add .github/workflows/challenge-9.yml challenges/challenge-9-shipping
git commit -m "Challenge 9: chart and CI job on kind"
git push -u origin challenge-9
```

Open a pull request on GitHub, then the Actions tab, and wait for the job `chart-on-kind`. If GitHub offers a button to enable workflows for the repository, use it. Write the run's address and its conclusion into `ci-run.json`, then commit and push.

> **Docker Desktop, WSL2 and Codespaces.** No load balancer, no sudo: the smoke test runs inside the cluster. In PowerShell, steps 1 and 2 are `New-Item -ItemType Directory -Force .github/workflows` and `Copy-Item challenges/challenge-9-shipping/part-2-a-ci-job-on-kind/challenge-9.yml .github/workflows/challenge-9.yml`, and `ci-local.mjs` runs each line with your system shell. With Docker Engine inside WSL2, run everything in the WSL2 terminal. In a Codespace, Helm v4.3.2 is already installed, and a push from the codespace starts the workflow. If Git on Windows turns the workflow into CRLF, the scripts and the test still read it.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c9` |
| `no .github/workflows/challenge-9.yml: copy the workflow first` | run steps 1 and 2 from the repository root |
| the test names an action that is not pinned | look up its SHA with `git ls-remote` as in steps 8 to 11 and use all 40 characters |
| `local check for ... failed` | the setup the action stands for is missing on your laptop: Node.js 24, Helm 4, or the cluster (`node toolkit/cluster.mjs create kc-c9`) |
| `ci-local cannot run GitHub expressions` | write the run line as a plain command |
| the GitHub run fails but `ci-local.mjs` passes | read the failing step's log; if a setup action failed, check its pin and inputs |

At the end of the challenge, `node toolkit/cluster.mjs delete kc-c9` deletes this cluster and nothing else. The images `daftar-api:1.0.0` and `daftar-api:1.0.0-ci` stay on your laptop.
