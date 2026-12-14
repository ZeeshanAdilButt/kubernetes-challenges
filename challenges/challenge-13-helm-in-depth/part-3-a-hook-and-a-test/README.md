# Challenge 13 part 3: a migration hook and a real test

Why you care: the schema has to exist before the new api Pods use it, and on a fresh install the database has to exist before the migration runs. A Helm **hook** runs a Job at the right moment; a chart **test** that calls `/items` proves the api reaches the database and the table, not just that a Pod is up. chart-testing (`ct`) runs lint and a fresh install with the tests, the way CI does.

The idea (chapter 14.6): `helm.sh/hook` names the moments (`post-install` runs after the release's objects exist, `pre-upgrade` before an upgrade changes them); `helm.sh/hook-weight` orders hooks of the same moment, lower first; `helm.sh/hook-delete-policy` says when Helm deletes the hook object. A test is a Pod with `helm.sh/hook: test` that passes when it exits 0.

About 35 minutes. Your guess first: on a first install, would a `pre-install` migration find the database? Write `true` or `false` in `prediction.json` and commit it.

## Files

- `templates/migrate-sql.yaml`: the ConfigMap `{{ .Release.Name }}-migrate-sql` with `migrate.sql`, which creates `products (sku, name, price)` with `IF NOT EXISTS` and adds three rows with `ON CONFLICT (sku) DO NOTHING` (challenge 7's table). Fault: its weight.
- `templates/migrate-job.yaml`: the Job `{{ .Release.Name }}-migrate`, which waits for `pg_isready` and runs the SQL with `psql -v ON_ERROR_STOP=1`. Fault: its hook moment.
- `templates/tests/test-items.yaml`: one comment line. You write the test.
- `ct.yaml`: chart-testing's config (given). It turns off the checks that need other tools or accounts, passes `--plain-http` to the dependency build, and installs as `daftar-ct` in `daftar-ct`. It also names the label ct uses to find the release's Pods (`release-label`): chart-testing v3.15.0 refuses a namespace without it.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `cp -R challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/templates/. challenges/challenge-13-helm-in-depth/charts/daftar-api/templates/` | The three templates in the chart. |
| 2 | `node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs` | Fails: the hook moment, the weight, the items test. |
| 3 | Edit `prediction.json`. | |
| 4 | `git add challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/prediction.json` | |
| 5 | `git commit -m "Challenge 13 part 3: my guess"` | |
| 6 | Fix the chart's copies: both hooks `post-install,pre-upgrade`; the ConfigMap's weight `"-5"`; write `test-items.yaml` from `test-ready.yaml`: name `{{ .Release.Name }}-test-items`, call `/items`, print `items` and the length of the array, exit 0 only on a 200 with an array that is not empty. | |
| 7 | `helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml --show-only templates/migrate-job.yaml` | |
| 8 | `helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml --wait --timeout 300s` | The ConfigMap, then the Job, then the Deployment. |
| 9 | `kubectl get jobs,configmaps -n daftar` | No migrate Job (`hook-succeeded`), the SQL ConfigMap still there. |
| 10 | `helm test daftar-api -n daftar --logs --kube-context kind-kc-c13` | Both tests `Succeeded`; the items test logs `items 3`. |
| 11 | `node challenges/challenge-13-helm-in-depth/tools/decode-release.mjs daftar-api -n daftar` | The newest release record, with each hook and how it last ran. |
| 12 | `ct lint --config challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/ct.yaml` | From the repository root. |
| 13 | `node challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/run.mjs` | Repeats the upgrade and tests, reads the hooks, runs `ct lint` and `ct install` in `daftar-ct`, deletes `daftar-ct`. |
| 14 | `node toolkit/facts.js c13.p3` | Write down `ct_install_s`. |
| 15 | `node --test challenges/challenge-13-helm-in-depth/part-3-a-hook-and-a-test/test.mjs` | Passes. |

Commit the three templates, `results.md` and `facts.json`.

## Facts

`c13.p3.ct_version`, `c13.p3.upgrade_ok`, `c13.p3.upgrade_s`, `c13.p3.hooks` (each `Succeeded`), `c13.p3.migrate_job_left` (false), `c13.p3.sql_configmap_left` (true), `c13.p3.helm_test_phases` (both `Succeeded`), `c13.p3.items_count` (1 or more), `c13.p3.ct_lint_ok`, `c13.p3.ct_install_ok`, `c13.p3.ct_install_s`, `c13.p3.prediction_pre_install_migration_finds_db`.

## If it does not work

| You see | Do this |
|---|---|
| `this part needs ct (chart-testing) v3; see chapter 14.8` | Install ct v3.15.0 and open a new terminal. |
| `pre-install runs before the release creates Postgres` | Use `post-install,pre-upgrade` on both hooks. |
| The upgrade waits, then fails with `pre-upgrade hooks failed` | `kubectl logs job/daftar-api-migrate -n daftar`. Only waiting: check the host. SQL error: check the ConfigMap. |
| The items test prints `items 0` | The migration did not insert rows: read the Job's log, then upgrade again. |
