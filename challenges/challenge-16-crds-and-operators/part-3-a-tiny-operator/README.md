# Challenge 16 part 3: a tiny operator

A CRD stores a request and a function decides what it needs; nothing happens until a program runs that decision against the cluster, again and again. Here you run that program, then try to break it: delete what it made, change the spec, stop it and start it again. If the loop reads the level, not the events, it catches up after any gap.

## The idea

`operator.mjs` (given, complete, about 70 lines; read it first) calls the context guard, then every `POLL_MS` milliseconds (2000) lists the Backups and Jobs in `c16`, asks your `reconcileBackup` from part 2 for a plan and carries it out with `kubectl create`, `kubectl delete --wait=false` and `kubectl patch --subresource=status`. It writes the status only when every change of that turn worked, so `observedGeneration` never claims work that failed, and it adds the course's label and requests and limits to each Job. It lists on a timer instead of holding a watch: on one namespace that is a few requests a minute, and the same level-based loop as chapter 13.4 with a slower trigger. A real operator watches, keeps an informer cache and runs in the cluster as a Deployment with its own Role.

The operator runs on your laptop with your kubeconfig and only ever acts in `c16`. Stop it with Ctrl+C.

## Steps

Set `P3=challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator` and, in terminal B, `P1` as in part 1.

| Step | Where | Command | What you should see |
|---|---|---|---|
| Run the test | B | `node --test $P3/test.mjs` | fails: the guess is null, no facts |
| Write your guess | B | edit `$P3/prediction.json`, for example `{ "down_guess": "stays deleted, back within one turn of the restart" }` | |
| Commit the guess | B | `git add $P3/prediction.json` then `git commit -m "Challenge 16 part 3: my guess"` | |
| Start the operator | A | `node challenges/challenge-16-crds-and-operators/part-3-a-tiny-operator/operator.mjs` | `watching Backups in c16 every 2000 ms` |
| Ask for a backup | B | `kubectl --context kind-kc-c16 apply -n c16 -f $P1/samples/nightly.yaml` | A: `created Job nightly-g1`, `status Pending, generation 1` |
| Watch it | B | `kubectl get backups -n c16` | PHASE `Pending` or `Running` |
| Its Job | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `nightly-g1` |
| Again, about 5 s later | B | `kubectl get backups -n c16` | PHASE `Succeeded` |
| Delete its Job | B | `kubectl --context kind-kc-c16 delete job nightly-g1 -n c16` | A: `created Job nightly-g1` within one turn |
| Look | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `nightly-g1` is back |
| Change the spec | B | `kubectl --context kind-kc-c16 patch backup nightly -n c16 --type=merge -p '{"spec":{"retries":3}}'` | A: `created Job nightly-g2`, `deleted Job nightly-g1`, `generation 2` |
| Look | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `nightly-g2` |
| Look | B | `kubectl get backups -n c16` | JOB `nightly-g2` |
| Stop the operator | A | Ctrl+C | `operator: stopped` |
| Delete the new Job | B | `kubectl --context kind-kc-c16 delete job nightly-g2 -n c16` | |
| Look | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `No resources found in c16 namespace.`, for as long as you wait |
| Start the operator again | A | the same command as above | first turn: `created Job nightly-g2` |
| Look | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `nightly-g2` is back |
| Stop the operator | A | Ctrl+C | |
| Delete the Backup, no operator | B | `kubectl --context kind-kc-c16 delete backup nightly -n c16` | |
| Look | B | `kubectl get jobs -n c16 -l kapra.example/backup=nightly` | `No resources found in c16 namespace.`: the garbage collector followed the owner reference |
| Record it (operator stopped in A) | B | `node $P3/run.mjs` | the summary, the facts and `results.md` |
| See the facts | B | `node toolkit/facts.js c16.p3` | |
| Test again | B | `node --test $P3/test.mjs` | passes |
| Commit | B | `git add $P3/results.md facts.json` then `git commit -m "Challenge 16 part 3: a tiny operator"` | |

`run.mjs` refuses to start with `run.mjs: write your guess in prediction.json first` or `run.mjs: commit prediction.json first`, and with `apply part 1's crd.yaml first` when the CRD is missing. It deletes any Backup in `c16`, starts `operator.mjs` itself (POLL_MS=2000) and always stops it at the end. It times the first Job, waits for `Succeeded`, deletes `nightly-g1` and times its return, patches `retries` to 3, stops the operator, deletes `nightly-g2` and adds a Backup `weekly`, waits 10 s, starts the operator again and times the catch-up, stops it, deletes `weekly`, and last deletes the CRD `backups.kapra.example` (only after checking its label `kc.challenge: "16"`) and applies part 1's `crd.yaml` again. Times are seconds from the action (the apply, the delete, the patch, the restart) to what it waited for, polled every 200 ms.

The facts: `c16.p3.first_job_s`, `owner_kind_name`, `phase_final`, `observed_generation`, `recreate_s`, `new_generation_job`, `old_job_deleted`, `backoff_limit_g2`, `no_recreate_while_down`, `catch_up_s`, `caught_up_after_restart`, `gc_without_operator`, `jobs_after_crd_delete` and `backups_after_crd_reapply`.

## If it does not work

| You see | Do this |
|---|---|
| `create nightly-g1 failed: ... AlreadyExists` on every turn | Your function creates a Job it already owns: run the part 2 test. |
| `status write failed` | The CRD has no status subresource: fix part 1's `crd.yaml` and apply it. |
| The Job's Pod in `ErrImageNeverPull` or `ImagePullBackOff` | `kind load docker-image daftar-api:1.0.0 --name kc-c16`, then delete the Job; the operator makes it again. |
| Jobs appear twice as fast, or the log lines repeat | Two operators are running. Stop the one in terminal A before `run.mjs`. |
| `error: the server doesn't have a resource type "backups"` | The CRD was deleted, for example by the end of `run.mjs`. Apply part 1's `crd.yaml` again. |

## What it pulls

Nothing new. The Jobs run `daftar-api:1.0.0` (built and loaded before part 1) with `sh -c`, print two lines and sleep 5 seconds: a stand-in for `pg_dump`. Sizes are measured in the reference run.

## Docker Desktop, WSL2 and Codespaces

| Where | What is different |
|---|---|
| Every setup | The operator is a Node script that calls kubectl, so it works the same everywhere. No load balancer, no `sudo`. |
| PowerShell on Windows | Write `$P3 = "..."` and `$P1 = "..."`. Run the `kubectl patch ... -p '{...}'` line in Git Bash or WSL2, or skip it: `run.mjs` makes the same patch. |
| Docker Engine in WSL2 | Run both terminals inside WSL2. |
| Codespaces | Split the terminal for A and B. Stop the codespace when you finish. |
| Ctrl+C | Stops the operator in every terminal. If a terminal does not pass it on, close that terminal; the operator only acts while it runs. |

## When you are done with challenge 16

Run the three tests, then delete the cluster: `node toolkit/cluster.mjs delete kc-c16`. It deletes only `kc-c16`; never run `docker system prune`. Then `git add challenges/challenge-16-crds-and-operators facts.json`, `git commit -m "Challenge 16: a CRD and a tiny operator"` and `git push`.
