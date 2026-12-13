# Challenge 16 part 2: a reconcile function

An operator runs one decision every few seconds, forever. If that decision creates a Job on every call, owns Jobs by name or turns `retries: 0` into 2, the operator copies the database again and again, or deletes Jobs that are not its own. You can find all of that without a cluster, in a second, because the decision is one pure function.

## The idea

`reconcileBackup(backup, jobs)` gets a Backup and every Job in its namespace as plain objects and returns a plan: `{ create, delete, status }`. It is level-based: the same inputs give the same plan, and fed the Job it planned, it plans nothing more. It owns Jobs by the Backup's uid, names the wanted Job `<name>-g<generation>`, deletes owned Jobs of older generations, reads the phase from the Job's conditions and does nothing for a Backup with a `deletionTimestamp`.

`reconcile.mjs` is a starter that is wrong on purpose: it creates a Job on every call, sets no owner reference, turns `retries: 0` into 2 with `||`, never deletes an old Job, always says `Pending` and ignores `deletionTimestamp`. Replace its body with your function from chapter 16.4, helpers and all, and keep the word `export` in front of `function reconcileBackup`: the operator of part 3 imports it.

## Steps

Set `P2=challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function` first.

| Step | Command | What you should see |
|---|---|---|
| Run the test on the starter | `node --test $P2/test.mjs` | seven of eight tests fail; the first on the missing owner reference |
| Paste your function from chapter 16.4 | edit `$P2/reconcile.mjs`, keep `export` | |
| Run the test again | `node --test $P2/test.mjs` | eight pass, with no cluster |
| Show the plan for a real Backup | `node $P2/run.mjs` | `plan: create nightly-g1 ...`, `fed back: create nothing, delete nothing, status Running` |
| See the facts | `node toolkit/facts.js c16.p2` | |
| Commit | `git add $P2/reconcile.mjs $P2/results.md facts.json` then `git commit -m "Challenge 16 part 2: a reconcile function"` | |

The eight tests: the six of chapter 16.4 (same inputs, same messages), then **it settles** (the planned Job fed back gives empty `create` and `delete` and the phase `Running`) and **only the stray owned Job goes** (with `nightly-g1` and a left-over `nightly-g0` both owned, only `nightly-g0` is deleted and nothing is created).

`run.mjs` needs part 1's CRD (it stops with `apply part 1's crd.yaml first`). It applies part 1's `samples/nightly.yaml`, reads the Backup back with its real uid and the Jobs in `c16`, and prints the plan. It creates, deletes and patches nothing for the plan, and deletes `nightly` when it ends. The facts: `c16.p2.dry_plan_create` (`["nightly-g1"]`), `dry_plan_delete` (`[]`), `dry_plan_phase` (`Pending`), `owner_uid_matches` (true) and `second_plan_empty` (true).

## What it pulls

Nothing. The test runs on Node alone; `run.mjs` uses the cluster from part 1.

## Docker Desktop, WSL2 and Codespaces

| Where | What is different |
|---|---|
| Every setup | The same: the test needs only Node 24, and `run.mjs` only kubectl. |
| PowerShell on Windows | Write `$P2 = "challenges/challenge-16-crds-and-operators/part-2-a-reconcile-function"` and use `$P2` the same way. |
