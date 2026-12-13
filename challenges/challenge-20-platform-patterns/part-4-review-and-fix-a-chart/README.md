# Part 4: review and fix a chart

The warehouse team wants to ship their stock service with a chart they wrote last year. `helm lint` almost passes it, and it would still land in the wrong Namespace, break its own next upgrade and be refused by part 3's policy. In this part you review it the way a platform team does, fix it, prove the fixes with unit tests that need no cluster, and ship it through a registry by version.

## The idea

A review that only runs `helm lint` misses most of what matters. The chart's six faults, and what finds each:

| Fault | Where | What finds it |
|---|---|---|
| `appVersion: 1.0`, unquoted: a number to YAML | `Chart.yaml` | `helm lint --strict`: `appVersion should be of type string but it's of type float64` (the only fault lint catches) |
| `namespace: warehouse` in every template | `templates/` | a render with `-n daftar-chart`, and the given unit test "leaves the Namespace to Helm" |
| only `app: stock` as a label, and `version` in the Deployment selector | `templates/` | a render, and the given unit tests on the labels and the selector |
| `image.tag: latest` and `resources: {}` | `values.yaml` | part 3's policy, which refuses the install into `daftar-chart` |
| no `values.schema.json` | the chart folder | `helm lint --set replicaCount=0` passes without it |
| `version: 0.1.0` with changed templates, no changelog | `Chart.yaml`, `CHANGELOG.md` | review; `ct lint` would refuse it in a pull request |

Fix it the chapter 20.6 way: delete every `namespace:` line; add `stock-api.selectorLabels` (`app.kubernetes.io/name`, `app.kubernetes.io/instance`) and `stock-api.labels` (those plus `app.kubernetes.io/version`, `app.kubernetes.io/managed-by` and `helm.sh/chart`) to `templates/_helpers.tpl` and use them; pin `image.tag: "1.0.0"`, set requests `cpu: 50m, memory: 64Mi` and limits `cpu: 200m, memory: 128Mi`, and write a comment on each value that starts with its name; add the chapter 20.6 `values.schema.json`; write `tests/values_test.yaml` with two `failedTemplate` tests (`replicaCount: 0` and `image.tag: latest`); set `version: 0.2.0`, `appVersion: "1.0.0"` and an `artifacthub.io/changes` annotation with at least one `added` and one `fixed` entry; add a `## 0.2.0` section to `CHANGELOG.md`. Write each finding in `review.md` under its heading as you go.

## Steps

Run from the root of your repository on `kc-c20`, after part 3 (its policy must be in the cluster).

| # | Command | What you should see |
|---|---|---|
| 1 | `helm plugin install https://github.com/helm-unittest/helm-unittest.git --version v1.2.1 --verify=false` | `Installed plugin: unittest` (Helm 4 needs `--verify=false` for a Git install) |
| 2 | `helm plugin list` | `unittest` `1.2.1` |
| 3 | `P4=challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart` | |
| 4 | `helm lint $P4/chart/stock-api --strict` | `[ERROR] Chart.yaml: appVersion should be of type string but it's of type float64` |
| 5 | `helm template stock $P4/chart/stock-api -n daftar-chart \| grep -n "namespace:\|app:\|image:"` | `namespace: warehouse`, `app: stock`, `daftar-api:latest` |
| 6 | `helm unittest $P4/chart/stock-api` | three given tests fail |
| 7 | fix `appVersion`, the `namespace:` lines and the label helpers | |
| 8 | `helm unittest $P4/chart/stock-api` | the three given tests pass |
| 9 | `helm --kube-context kind-kc-c20 upgrade --install stock $P4/chart/stock-api -n daftar-chart --create-namespace` | fails: `Policy require-requests-limits failed` (part 3's policy covers `daftar-chart`) |
| 10 | fix `values.yaml`, add `values.schema.json` and `tests/values_test.yaml` | |
| 11 | `helm unittest $P4/chart/stock-api` | all five tests pass |
| 12 | `helm lint $P4/chart/stock-api --strict` | `0 chart(s) failed` |
| 13 | `helm lint $P4/chart/stock-api --set replicaCount=0` | fails on `minimum: got 0, want 1` |
| 14 | set `version: 0.2.0` and the `artifacthub.io/changes` annotation, add `## 0.2.0` to `CHANGELOG.md` | |
| 15 | `ct lint --config $P4/ct.yaml` | `All charts linted successfully` |
| 16 | `helm package $P4/chart/stock-api -d $P4/dist` | `stock-api-0.2.0.tgz` in `dist/` (which `.gitignore` keeps out of Git) |
| 17 | `node challenges/challenge-20-platform-patterns/tools/registry.mjs` | `registry: localhost:5001 ready for kc-c20 (1 node)` |
| 18 | `helm push $P4/dist/stock-api-0.2.0.tgz oci://localhost:5001/charts --plain-http` | `Pushed: localhost:5001/charts/stock-api:0.2.0` and a `Digest:` line |
| 19 | `helm --kube-context kind-kc-c20 upgrade --install stock oci://localhost:5001/charts/stock-api --version 0.2.0 -n daftar-chart --create-namespace --plain-http --wait --timeout 180s` | `STATUS: deployed` (it replaces the failed release of step 9) |
| 20 | `kubectl get all -n daftar-chart -l app.kubernetes.io/instance=stock` | 2 Pods, a Deployment, a ReplicaSet and a Service, all in `daftar-chart` |
| 21 | finish `review.md` | |
| 22 | `node $P4/run.mjs` | one line per step, `facts written: c20.p4` |
| 23 | `node toolkit/facts.js c20.p4` | your fourteen facts |
| 24 | `node --test $P4/test.mjs` | passes |

Then commit the chart, `review.md`, `results.md` and `facts.json`. `ct.yaml` turns the version check off, because it compares with a target branch and you commit on `main`; in a team, a pull request gets that check for free.

## What run.mjs does

Context guard first. It checks Helm 4 and the unittest plugin, runs `helm lint --strict`, `helm unittest` (it counts the passed tests) and `ct lint --config ct.yaml`, renders the chart with `-n kc-c20-render` and checks that no object sets a `namespace` and every object carries the four recommended `app.kubernetes.io` labels and `helm.sh/chart`, and renders with `--set replicaCount=0` and `--set image.tag=latest`, which the schema must refuse. It reads `Chart.yaml` and `CHANGELOG.md`, packages into `dist/`, checks the registry (it stops with `registry not running: node challenges/challenge-20-platform-patterns/tools/registry.mjs`), pushes 0.2.0 and records the digest, then times `helm upgrade --install` from `oci://localhost:5001/charts/stock-api --version 0.2.0` with `--wait --timeout 180s` and reads the ready replicas and the Namespace of every object with `app.kubernetes.io/instance=stock`.

Facts: `c20.p4.lint_ok`, `c20.p4.unittest_tests_passed`, `c20.p4.ct_lint_ok`, `c20.p4.chart_version`, `c20.p4.app_version`, `c20.p4.changelog_has_version`, `c20.p4.objects_in_release_namespace`, `c20.p4.recommended_labels`, `c20.p4.zero_replicas_refused`, `c20.p4.latest_tag_refused`, `c20.p4.chart_digest`, `c20.p4.install_ok`, `c20.p4.install_s`, `c20.p4.ready_replicas`. It also writes `results.md`.

`test.mjs` needs only Helm and the plugin, so it still passes after you delete the cluster: the cluster's numbers come from `facts.json`.

## Docker Desktop, WSL2 and Codespaces

| Path | What is different |
|---|---|
| Docker Desktop | `kc-registry` listens on `127.0.0.1:5001` on your machine; the kind node reaches it as `kc-registry:5000` through the `hosts.toml` that `registry.mjs` writes. |
| WSL2 Docker Engine | Run Helm inside WSL2 too, where Docker publishes `127.0.0.1:5001`. |
| Windows PowerShell | Set the variable with `$P4="challenges/challenge-20-platform-patterns/part-4-review-and-fix-a-chart"`. |
| Codespace | The dev container has Helm v4.3.2, ct v3.15.0 and the helm-unittest plugin; step 1 then says it is already installed. |

## What this part pulls

`registry:3.1.2` on your machine (the registry container `kc-registry`), and the helm-unittest plugin v1.2.1 from GitHub. The chart runs `daftar-api:1.0.0`, already loaded into the node. Sizes are measured in the reference run. Remove the registry at the end with `docker rm -f kc-registry`.

## If it does not work

| You see | Do this |
|---|---|
| `helm push` fails with an HTTPS or TLS error | Add `--plain-http`. The local registry has no certificate. |
| `registry not running` | Run `node challenges/challenge-20-platform-patterns/tools/registry.mjs`. If port 5001 is taken, stop what uses it. |
| `another operation (install/upgrade/rollback) is in progress` | The failed install of step 9 is still pending; run `helm --kube-context kind-kc-c20 rollback stock -n daftar-chart` or `helm --kube-context kind-kc-c20 uninstall stock -n daftar-chart`, then step 19 again. |
