# Challenge 13 part 1: helpers and a required value

Why you care: a selector written by hand in two places drifts, an `include` at the wrong depth breaks the YAML, a default of `localhost` hides a missing database host until production, and a number where Kubernetes wants a string is refused at apply time. The chart has all four faults. You fix them with the tools of chapter 14.2.

The idea: a **named template** in `_helpers.tpl` keeps shared text, such as the selector labels, in one place, and `include ... | nindent N` puts it at depth N on a new line. `required` stops a render when a value is empty. `quote` makes a value a string. And `helm lint` renders in a mode that does not stop on `required`, so only a real render or an install catches the empty host.

About 30 minutes. Your guess first: will `helm lint` fail when `postgres.enabled` is false and `db.host` is empty, once the chart uses `required`? Write `true` or `false` in `prediction.json` and commit it.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs` | Fails. |
| 2 | Edit `prediction.json`. | |
| 3 | `git add challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/prediction.json` | |
| 4 | `git commit -m "Challenge 13 part 1: my guess"` | |
| 5 | `helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api` | `[ERROR]` for `templates/deployment.yaml`: a YAML parse error. |
| 6 | Fix the metadata labels line: `{{- include "daftar-api.labels" . \| nindent 4 }}`. | |
| 7 | `helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api --strict` | Passes. |
| 8 | `node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs` | Tests 1, 4 and 6 fail, and name the fix. |
| 9 | Add `daftar-api.selectorLabels` (name and instance only) and include it in `daftar-api.labels`; use it for `matchLabels` (`nindent 6`) and the Service `selector` (`nindent 4`), the full labels for the Pod template (`nindent 8`); `required "db.host is required when postgres.enabled is false" .Values.db.host` in `daftar-api.dbHost`; `quote` for `WARMUP_MS`. | |
| 10 | `helm lint challenges/challenge-13-helm-in-depth/charts/daftar-api --set postgres.enabled=false` | Passes: lint does not stop on `required`. |
| 11 | `helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar --set postgres.enabled=false` | Fails with your message. |
| 12 | `helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/prod.yaml --show-only templates/deployment.yaml` | replicas 3, `DB_URL` on `kapra-db.prod.internal`, limits 256Mi, requests still 128Mi. |
| 13 | `node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/template.test.mjs` | All seven pass. |
| 14 | `node challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/run.mjs` | Lints, records the two exit codes, installs with a wait, counts 2 ready endpoints, runs `helm test`. |
| 15 | `node toolkit/facts.js c13.p1` | |
| 16 | `node --test challenges/challenge-13-helm-in-depth/part-1-helpers-and-required-values/test.mjs` | Passes. |

Commit `_helpers.tpl`, `deployment.yaml`, `service.yaml`, `results.md` and `facts.json`.

`run.mjs` also applies `secret.yaml` to the Namespace `daftar` before the install, because the api reads its password from the Secret `kapra-db-auth` and a Pod with a missing Secret never starts. The test Pods carry the chart's labels but not the selector labels, so the Service never sends traffic to a test.

## Facts

`c13.p1.lint_without_db_host_exit_code` (0), `c13.p1.template_without_db_host_exit_code` (not 0), `c13.p1.required_message_seen` (true), `c13.p1.install_ok` (true), `c13.p1.install_s`, `c13.p1.revision`, `c13.p1.service_ready_endpoints` (2), `c13.p1.helm_test_phase` (`Succeeded`), `c13.p1.prediction_lint_catches_missing_db_host`.

## If it does not work

| You see | Do this |
|---|---|
| `context guard: stopped` | `kubectl config use-context kind-kc-c13`. |
| `this challenge needs Helm 4` | Install Helm v4.3.2 (chapter 10.6). |
| `helm lint fails: fix the chart first`, or a YAML parse error on `deployment.yaml` | Find the include with `indent`; use `{{- include ... \| nindent N }}`. |
| `helm template failed: fix helm lint first` | The same: the first render must parse before the other tests can look at it. |
| A template test says the Service selects `app: daftar-api` | Use the selector helper in the Service and in `matchLabels`. |
