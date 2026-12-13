# Challenge 13 part 4: break an upgrade, read it, roll it back

Why you care: this is Bilal's day from chapter 14.1. A release can fail before it stores anything, succeed and still break the shop, or get stuck half done because a CI runner was shut down. You meet all three on your own release, read what Helm said and what the cluster said, and roll back.

The idea (chapters 14.3 and 14.4): a render error stops before Helm writes a revision. `helm upgrade` without `--wait` reports `deployed` as soon as it has sent the objects; the kubelet's probes decide what happens next. `helm template ... | kubectl diff --server-side` shows a change before you make it. A revision left `pending-upgrade` blocks every later upgrade until a rollback writes a newer revision.

About 30 minutes. Two values files from two bad days: `managed-db.yaml` turns off the in-chart database and forgets the host; `release-1.0.1.yaml` is version 1.0.1 with the liveness path `/healthz`. Your guess before the second: if this upgrade had `--wait`, would Helm catch the liveness typo? Write `true` or `false` in `prediction.json` and commit it.

## Steps

`P4=challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back` (the table writes the full paths)

| Step | Command | What you should see |
|---|---|---|
| 1 | `helm history daftar-api -n daftar` | |
| 2 | `helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/managed-db.yaml` | `UPGRADE FAILED: execution error at` and your required message. |
| 3 | `helm history daftar-api -n daftar` | No new line. |
| 4 | `helm template daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/release-1.0.1.yaml --no-hooks \| kubectl diff -n daftar --server-side --force-conflicts -f -` | `VERSION` changes and `/health` becomes `/healthz`; exit 1. |
| 5 | Edit `prediction.json` and commit it. | |
| 6 | `helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml -f challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/release-1.0.1.yaml` | `STATUS: deployed` at once. |
| 7 | `kubectl get pods -n daftar -w` | Ready, then RESTARTS climbs, then `CrashLoopBackOff`. Ctrl+C after about 90 s. |
| 8 | `helm status daftar-api -n daftar` | |
| 9 | `helm history daftar-api -n daftar` | `Upgrade complete`: what Helm did. |
| 10 | `kubectl events -n daftar --types Warning` | `Unhealthy`, `Liveness probe failed: HTTP probe failed with statuscode: 404`, `BackOff`: what the cluster did. |
| 11 | `kubectl get secrets -n daftar -l owner=helm,name=daftar-api -L status,version` | One Secret per revision. |
| 12 | `helm get values daftar-api -n daftar --revision <bad revision>` | `/healthz`. |
| 13 | `helm --kube-context kind-kc-c13 rollback daftar-api <last good revision> -n daftar --wait --timeout 180s` | |
| 14 | `kubectl get pods -n daftar` | |
| 15 | `node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/stuck.mjs` | `stopped helm with SIGKILL while revision <n> was pending-upgrade` |
| 16 | `helm --kube-context kind-kc-c13 upgrade daftar-api challenges/challenge-13-helm-in-depth/charts/daftar-api -n daftar -f challenges/challenge-13-helm-in-depth/values/dev.yaml` | `another operation (install/upgrade/rollback) is in progress` |
| 17 | `helm history daftar-api -n daftar` | The newest revision `pending-upgrade`. |
| 18 | `kubectl get secrets -n daftar -l owner=helm,name=daftar-api -L status,version` | |
| 19 | `helm --kube-context kind-kc-c13 rollback daftar-api <last deployed revision> -n daftar --wait --timeout 180s` | A newer revision; upgrades work again. Do not delete the Secret: the record is the point. |
| 20 | Write `diagnosis.md`. | Four sections, from your own commands, naming revisions by number. |
| 21 | `node challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/run.mjs` | Repeats the part cleanly and measures it, including the bad release once with `--wait --timeout 120s`. |
| 22 | `node toolkit/facts.js c13.p4` | Read `wait_upgrade_exit_code` slowly. |
| 23 | `node --test challenges/challenge-13-helm-in-depth/part-4-a-broken-upgrade-rolled-back/test.mjs` | Passes. |

Commit `diagnosis.md`, `prediction.json`, `results.md` and `facts.json`.

## Facts

`c13.p4.baseline_revision`, `c13.p4.required_upgrade_exit_code` (not 0), `c13.p4.required_message_seen`, `c13.p4.revisions_added_by_required_failure` (0), `c13.p4.diff_exit_code` (1), `c13.p4.diff_shows_healthz`, `c13.p4.dry_run_added_revision` (false), `c13.p4.nowait_status` (`deployed`), `c13.p4.nowait_s`, `c13.p4.bad_revision`, `c13.p4.max_restarts`, `c13.p4.crashloop_seen`, `c13.p4.liveness_event_seen`, `c13.p4.rollback_revision`, `c13.p4.ready_after_rollback` (2), `c13.p4.wait_upgrade_exit_code` (measured, not judged), `c13.p4.stuck_status` (`pending-upgrade`), `c13.p4.blocked_error_seen`, `c13.p4.recovered_by_rollback`, `c13.p4.final_status` (`deployed`), `c13.p4.history`, `c13.p4.pending_left_in_history`, `c13.p4.release_secret_count`, `c13.p4.prediction_wait_catches_liveness_typo`.

## If it does not work

| You see | Do this |
|---|---|
| `the release is not deployed: finish part 3 first, or roll back` | `helm history`, then roll back to the last deployed revision. |
| `another operation (install/upgrade/rollback) is in progress` when you did not run stuck.mjs | Check no other terminal runs Helm, then roll back to the last deployed revision. |
| `helm finished before it could be stopped: run stuck.mjs again` | Run it again; on a slow laptop the upgrade can fail before the script sees the pending revision. |
| `finish diagnosis.md from your own commands` | Fill every section; mention `helm rollback`, `pending-upgrade` and the liveness probe. |
