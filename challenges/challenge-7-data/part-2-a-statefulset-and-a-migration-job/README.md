# Challenge 7, part 2: a StatefulSet and a migration Job

A database needs a name and storage that come back after its Pod goes, and a schema change that a pipeline can run on every deploy without breaking the second time. In this part you run Postgres as a StatefulSet, make a migration Job fail on its second run, fix the SQL so it is safe to run twice, and find the one folder on one node that holds your data.

## The idea

A StatefulSet gives each Pod a fixed name, `postgres-0`, and a claim of its own from `volumeClaimTemplates`, `data-postgres-0`. Delete the Pod and the new one has the same name and the same claim; scale to zero and the claim stays `Bound` (the retention policy defaults to `Retain`). An `emptyDir` instead is deleted with the Pod. A Job runs a Pod until it succeeds and retries up to `backoffLimit`: with `backoffLimit: 2` and SQL that fails every time, three Pods fail and the Job stops with `BackoffLimitExceeded`. SQL can be written so that a second run changes nothing: the PostgreSQL pages for `CREATE TABLE` and `INSERT` list the clauses that do it.

## The files

| File | What it is | You edit it |
|---|---|---|
| `secret.yaml` | Secret `postgres-auth` with the same fake password as part 1 | no |
| `service.yaml` | headless Service `postgres` (`clusterIP: None`) | no |
| `statefulset.yaml` | StatefulSet `postgres`, `serviceName: postgres`, one replica | yes: the data does not sit on a claim of its own |
| `migration-sql.yaml` | ConfigMap `migration-sql` with `001-create-products.sql` | yes: it runs once only |
| `migrate-job.yaml` | Job `migrate`: waits for `postgres-0.postgres`, runs the file with `psql -v ON_ERROR_STOP=1` | no |
| `control/migration-sql-control.yaml` | the starter SQL on its own table `products_control`, for `run.mjs` only | no |
| `rows.mjs` | the helper from part 1 (same file) | no |
| `run.mjs` | the measured run; writes the `c7.p2` facts, and `results.md` with `--record` | no |
| `test.mjs` | checks your files and your facts | no |

> **The fake password.** As in part 1, `secret.yaml` holds `fake-password-kind-only` for a throwaway cluster. Never reuse it.

## Before you start: remove part 1's database

Part 2 uses the same cluster `kc-c7`. Before the last two commands, write a guess: will the volume and its folder still be there?

| Step | Command | What you should see |
|---|---|---|
| 0.1 | `kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/no-claim.yaml --ignore-not-found` | nothing, or the control deleted |
| 0.2 | `kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/postgres.yaml` | `deployment.apps "postgres" deleted` |
| 0.3 | `kubectl --context kind-kc-c7 delete -f challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/pvc.yaml` | `persistentvolumeclaim "postgres-data" deleted` |
| 0.4 | `kubectl get pv` | after a few seconds, `No resources found` |
| 0.5 | `docker exec kc-c7-control-plane ls /var/local-path-provisioner` | an empty list: the reclaim policy was `Delete` |

On a fresh cluster (`node toolkit/cluster.mjs create kc-c7`), skip this block.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs` | fails: the data is deleted with the Pod, the SQL breaks on a second run, and the facts are missing |
| 2 | edit `statefulset.yaml` | give every Pod a claim of its own, as chapter 8.3 shows: named `data`, `ReadWriteOnce`, 1Gi. Fix it before you apply: claim templates cannot be changed later |
| 3 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/secret.yaml -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/service.yaml -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/statefulset.yaml` | three objects created |
| 4 | `kubectl rollout status statefulset/postgres` | `partitioned roll out complete: 1 new pods have been updated...` |
| 5 | `kubectl get pods -l app=postgres` | `postgres-0   1/1   Running` |
| 6 | `kubectl get pvc` | `data-postgres-0   Bound` |
| 7 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml` | `configmap/migration-sql created` |
| 8 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml` | `job.batch/migrate created` |
| 9 | `kubectl wait --for=condition=Complete job/migrate --timeout=180s` | `condition met` |
| 10 | `node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products` | `products: 3 rows` |
| 11 | `kubectl --context kind-kc-c7 delete job migrate` | a finished Job does not run again, so delete it |
| 12 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml` | the second run, as a pipeline would on the next deploy. Guess first: how many Pods before it gives up? |
| 13 | `kubectl wait --for=condition=Failed job/migrate --timeout=180s` | `condition met` |
| 14 | `kubectl describe job migrate` | `Pods Statuses:  0 Active (0 Ready) / 0 Succeeded / 3 Failed`, Warning `BackoffLimitExceeded` |
| 15 | `kubectl logs job/migrate` | `ERROR:  relation "products" already exists` |
| 16 | edit `migration-sql.yaml` | make both statements safe to run a second time: an existing table and existing rows must not cause an error |
| 17 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migration-sql.yaml` | `configmap/migration-sql configured` |
| 18 | `kubectl --context kind-kc-c7 delete job migrate` | deleted |
| 19 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml` | created |
| 20 | `kubectl wait --for=condition=Complete job/migrate --timeout=180s` | `condition met` |
| 21 | `kubectl --context kind-kc-c7 delete job migrate` | deleted |
| 22 | `kubectl --context kind-kc-c7 apply -f challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/migrate-job.yaml` | created |
| 23 | `kubectl wait --for=condition=Complete job/migrate --timeout=180s` | `condition met`: the second run changed nothing |
| 24 | `node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products` | `products: 3 rows` |
| 25 | `kubectl --context kind-kc-c7 delete pod postgres-0` | deleted |
| 26 | `kubectl get pods -l app=postgres` | `postgres-0` again, with a younger age |
| 27 | `node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products` | `products: 3 rows` |
| 28 | `kubectl --context kind-kc-c7 scale statefulset postgres --replicas=0` | `statefulset.apps/postgres scaled` |
| 29 | `kubectl get pods -l app=postgres` | `No resources found` |
| 30 | `kubectl get pvc` | `data-postgres-0` still `Bound` |
| 31 | `kubectl --context kind-kc-c7 scale statefulset postgres --replicas=1` | scaled |
| 32 | `kubectl rollout status statefulset/postgres` | complete |
| 33 | `node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/rows.mjs postgres count --table products` | `products: 3 rows` |
| 34 | `kubectl get pv` | one volume, claim `default/data-postgres-0`, reclaim `Delete` |
| 35 | `kubectl get pv -o jsonpath='{.items[0].spec.nodeAffinity.required.nodeSelectorTerms[0].matchExpressions[0].values[0]}'` | `kc-c7-control-plane` |
| 36 | `kubectl get pv -o jsonpath='{.items[0].spec.hostPath.path}'` | `/var/local-path-provisioner/<pv-name>_default_data-postgres-0` |
| 37 | `docker exec kc-c7-control-plane ls /var/local-path-provisioner` | that one folder |
| 38 | `docker exec kc-c7-control-plane du -sh /var/local-path-provisioner` | the size of your database on disk |
| 39 | `docker inspect kc-c7-control-plane --format '{{range .Mounts}}{{.Destination}} {{.Type}}{{println}}{{end}}'` | `/var volume`, among the mounts |
| 40 | `node challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/run.mjs --record` | the control and yours, `facts written: c7.p2` |
| 41 | `node toolkit/facts.js c7.p2` | your nineteen `c7.p2` facts |
| 42 | `node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs` | passes |

Write one sentence in your notes with your own numbers: "If `kc-c7-control-plane` were lost, I would lose this many MB in this folder, with these rows, and no other node could run the Pod."

## What run.mjs measures

It checks the context and that `postgres` has a ready replica with `data-postgres-0` `Bound`. As a control it runs the starter SQL, on its own table `products_control`, twice as Jobs `migrate-control-1` and `migrate-control-2` (expected `Complete`, then `Failed` with `BackoffLimitExceeded` and 3 failed Pods). Then it runs your live ConfigMap `migration-sql` twice as `migrate-check-1` and `migrate-check-2` and counts `products` after each. It deletes `postgres-0` and checks the new Pod has the same name and a new UID, scales to zero and checks the claim, scales back and counts, and reads the volume's node, folder, size (`du -sm` in the node) and reclaim policy, and the type of the node container's `/var` mount.

| Fact | Goal or expected |
|---|---|
| `c7.p2.pod_name`, `c7.p2.claim_name` | `postgres-0`, `data-postgres-0` |
| `c7.p2.control_run1_status`, `c7.p2.control_run2_status` | `Complete`, `Failed` |
| `c7.p2.control_run2_reason`, `c7.p2.control_run2_failed_pods` | `BackoffLimitExceeded`, 3 |
| `c7.p2.yours_run1_status`, `c7.p2.yours_run2_status` | `Complete`, `Complete` |
| `c7.p2.yours_rows_after_run1`, `c7.p2.yours_rows_after_run2` | equal, 1 or more |
| `c7.p2.rows_after_pod_delete`, `c7.p2.rows_after_scale_back` | equal to run 2 |
| `c7.p2.same_name_after_delete`, `c7.p2.claim_kept_at_zero` | `true`, `true` |
| `c7.p2.volume_node`, `c7.p2.volume_path`, `c7.p2.volume_dir_mb` | `kc-c7-control-plane`, the folder, your size in MB |
| `c7.p2.node_var_mount_type`, `c7.p2.reclaim_policy` | `volume`, `Delete` |

> **Docker Desktop, WSL2 and Codespaces.** `/var/local-path-provisioner` is inside the node container, in a Docker volume that belongs to that container. On Docker Desktop it is in Docker's virtual machine, not in your Mac or Windows files; with Docker Engine in WSL2 it is inside the WSL2 machine; in a Codespace it is inside the codespace. `docker exec` reaches it the same way on all three. Deleting the cluster deletes the data on every path, and so does resetting Docker Desktop or deleting the codespace. The Job reaches Postgres inside the cluster, so no published port is needed.

## Commit and clean up

```bash
node --test challenges/challenge-7-data/part-1-a-claim-that-outlives-a-pod/test.mjs
node --test challenges/challenge-7-data/part-2-a-statefulset-and-a-migration-job/test.mjs
git add challenges/challenge-7-data facts.json
git commit -m "Challenge 7: a Postgres that survives its Pod, my numbers"
git push
node toolkit/cluster.mjs delete kc-c7
```

The tests read your files and `facts.json`, so they still pass after the cluster is gone. The last command deletes `kc-c7` and nothing else.
