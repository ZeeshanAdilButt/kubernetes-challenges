# Challenge 9, part 1: a chart

A chart that lints is not a chart that works. This one passes `helm lint` once one brace is fixed, and it still marks Pods ready before they are, ignores its own resources and cannot deploy by digest. In an interview, "how do you test a chart?" is answered by what you do here: lint it, render it in tests, install it with a wait, run its test Pod, and watch Helm roll back a bad upgrade by itself.

## The idea

A chart is a folder: `Chart.yaml`, default `values.yaml` and `templates/`. Helm fills each gap in a template from the values. `helm lint` checks the chart's shape; it cannot tell that a probe checks the wrong path, because the YAML is valid. `helm template` renders the chart on your laptop with no cluster, so a test can read what the chart really makes. A release is one install with a numbered history: every install, upgrade and rollback adds a revision, and nothing is erased. In Helm 4, `--wait` watches the objects until they are ready, and `--rollback-on-failure` (the new name for `--atomic`) rolls a failed upgrade back to the last good revision.

The chart in `chart/daftar-api/` has four faults in its templates, and `template.test.mjs` is missing its seventh test, which you write. `Chart.yaml`, `values.yaml` and `templates/tests/test-ready.yaml` are correct.

## What you need

Helm 4 (the course pins v4.3.2; any v4 passes the scripts), on top of the challenge 0 setup. The cluster is `kc-c9`, one node. Every script calls the toolkit's context guard first and stops unless the context is `kind-kc-c9`; Helm uses the same kubeconfig and context. The part pulls nothing new: the chart's Pods and its test Pod use `daftar-api:1.0.0`, which you build and load. Sizes are measured in the reference run.

## Steps

Run every command from the root of your `kubernetes-challenges` repository.

| Step | Command | What you should see |
|---|---|---|
| 1 | `helm version` | a version that starts with `v4` |
| 2 | `node toolkit/cluster.mjs create kc-c9` | one `is Ready` line and `done in <n> s` |
| 3 | `kubectl config current-context` | `kind-kc-c9` |
| 4 | `docker build -t daftar-api:1.0.0 apps/daftar-api` | the image is built |
| 5 | `kind load docker-image daftar-api:1.0.0 --name kc-c9` | the image is loaded into `kc-c9-control-plane` |
| 6 | `node --test challenges/challenge-9-shipping/part-1-a-chart/test.mjs` | fails: your guess is missing, lint fails, every render fails, the facts are missing |
| 7 | edit `prediction.json` | `{ "lint_catches_probe_fault": true }` or `false`: will `helm lint` catch a readiness probe that checks the wrong path? |
| 8 | `git add challenges/challenge-9-shipping/part-1-a-chart/prediction.json` | |
| 9 | `git commit -m "Challenge 9 part 1: my guess"` | your guess is committed before you lint |
| 10 | `helm lint challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api` | `[ERROR] templates/: parse error at (daftar-api/templates/service.yaml:11)` |
| 11 | fix `templates/service.yaml` | the gap on line 11 needs both closing braces |
| 12 | `helm lint challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --strict` | `1 chart(s) linted, 0 chart(s) failed` |
| 13 | `helm template daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --show-only templates/deployment.yaml` | the readiness probe checks `/health`, and there is no `resources:` block |
| 14 | `node --test challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs` | tests 1, 2, 4, 5 and 7 fail |
| 15 | fix `templates/deployment.yaml` and `templates/_helpers.tpl`, write test 7 | see "The fixes" below |
| 16 | `node --test challenges/challenge-9-shipping/part-1-a-chart/template.test.mjs` | all seven pass |
| 17 | `helm --kube-context kind-kc-c9 upgrade --install daftar-api challenges/challenge-9-shipping/part-1-a-chart/chart/daftar-api --namespace daftar --create-namespace --wait --timeout 180s` | `STATUS: deployed`, `REVISION: 1` |
| 18 | `helm history daftar-api -n daftar` | one line, `Install complete` |
| 19 | `helm test daftar-api -n daftar --logs --kube-context kind-kc-c9` | `TEST SUITE: daftar-api-test-ready`, `Phase: Succeeded`, and the log line `ready 200` |
| 20 | `node challenges/challenge-9-shipping/part-1-a-chart/run.mjs` | the lines below, then `facts written: c9.p1` |
| 21 | `node toolkit/facts.js c9.p1` | your numbers |
| 22 | `node --test challenges/challenge-9-shipping/part-1-a-chart/test.mjs` | passes |

`run.mjs` prints, in order: `context guard: ok (kind-kc-c9)`, `helm <version>`, `install, wait: deployed, revision 1`, `helm test: Succeeded`, the live Deployment, `bad upgrade (readiness /never-ready, rollback on failure, 60 s): failed, exit <code>`, `upgrade replicaCount=3: deployed, revision 4`, `rollback to 1: deployed, revision 5, replicas 2`, and one line per revision. A correct chart gives five revisions: the install, the failed upgrade, the automatic `Rollback to 1`, the scale to three, and your `Rollback to 1`. The bad upgrade takes a little over its 60 s timeout, because Helm waits that long before it gives up. The api has no route at `/never-ready` (it answers 404), so no new Pod ever becomes ready.

## The fixes

- `templates/service.yaml`: close the gap `{{ .Release.Name }}` on the selector line.
- `templates/deployment.yaml`: the readiness probe reads `.Values.probes.readiness.path`, and below `livenessProbe`, at the container's depth:

  ```yaml
            resources:
              {{- toYaml .Values.resources | nindent 12 }}
  ```

- `templates/_helpers.tpl`: render `repository@digest` when `image.digest` is set, and `repository:tag` otherwise. An empty string counts as false in a Helm `if`.
- `template.test.mjs`, the last test: render with `--set service.port=8081 --show-only templates/service.yaml` and assert `port: 8081` and `targetPort: 8080`.

## Facts

`c9.p1.helm_version`, `c9.p1.lint_ok`, `c9.p1.install_ok`, `c9.p1.install_s`, `c9.p1.helm_test_phase`, `c9.p1.live_image`, `c9.p1.live_readiness_path`, `c9.p1.live_memory_limit`, `c9.p1.bad_upgrade_exit_code`, `c9.p1.bad_upgrade_s`, `c9.p1.scaled_replicas`, `c9.p1.rollback_ok`, `c9.p1.replicas_after_rollback`, `c9.p1.history`, `c9.p1.revisions_count`, `c9.p1.deployed_revision`, `c9.p1.prediction_lint_catches_probe_fault`.

The release stays installed after `run.mjs`, so you can look at it. Deleting the cluster at the end of the challenge removes it.

> **Docker Desktop, WSL2 and Codespaces.** Nothing here needs a load balancer, cloud-provider-kind or a port-forward: the smoke test runs inside the cluster as a Helm test Pod. With Docker Engine inside WSL2, install the Linux Helm binary inside WSL2 and run every command there. In a Codespace, the dev container already has Helm v4.3.2.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c9`; if the context does not exist, create the cluster again |
| `this challenge needs Helm 4` | `helm version` printed v3: install Helm v4.3.2 and open a new terminal |
| `helm lint fails: fix the chart first` | open the file and line the `[ERROR]` names |
| `helm template failed: fix helm lint first` in every template test | the parse error blocks all renders: fix lint first |
| `the install did not become ready in 180 s` | `kubectl -n daftar get pods`; on `ImagePullBackOff`, `kind load docker-image daftar-api:1.0.0 --name kc-c9` |
| `the bad upgrade passed: does your readiness probe read .Values.probes.readiness.path?` | it does not, so `/never-ready` changed nothing: fix the template and run `run.mjs` again |

Commit the four files you changed (`service.yaml`, `deployment.yaml`, `_helpers.tpl`, `template.test.mjs`), `results.md` and `facts.json`.
