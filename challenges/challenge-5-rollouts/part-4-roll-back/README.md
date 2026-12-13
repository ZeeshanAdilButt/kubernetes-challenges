# Challenge 5 part 4: roll back a bad version

Some day a release will never become ready. What matters then is that customers keep getting answers, that the cluster tells you within a minute, and that you know the one command that brings the good version back. In this part you release a version that never gets ready, watch the cluster report it, and roll it back while the load runs. The goal is zero failed requests through the whole bad day.

## The idea

With a readiness probe and `maxUnavailable: 0`, a new Pod that never becomes ready never replaces an old one: the three old Pods keep serving. But by default the Deployment waits 600 seconds before it reports a stuck rollout. `progressDeadlineSeconds: 60` makes it set the condition `Progressing=False` with reason `ProgressDeadlineExceeded` after one minute, and `kubectl rollout status` then exits with an error. Kubernetes does nothing else about it: the undo is yours, and it is a rollout too, with the same probe and preStop, so it should not drop a request either.

The Deployment carries the annotation `kubernetes.io/change-cause: "1.0.0 good"`, which `kubectl rollout history` shows next to each revision.

## Steps

This part needs two terminals besides cloud-provider-kind.

| Step | Where | Command | What you should see |
|---|---|---|---|
| 1 | A | `node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs` | fails: no progress deadline |
| 2 | A | edit `deployment.yaml`: add `progressDeadlineSeconds: 60` under `spec` | |
| 3 | A | `node challenges/challenge-5-rollouts/part-4-roll-back/run.mjs` | `load running against http://<address>:<port>. Ready for the bad release: run the commands of part 4 in a second terminal.` |
| 4 | B | `kubectl --context kind-kc-c5 set env deployment/daftar-api VERSION=2.0.0 WARMUP_MS=600000` | `/ready` now says 503 for ten minutes, and a new ReplicaSet starts |
| 5 | B | `kubectl get rs`, then, when two ReplicaSets are listed, `kubectl --context kind-kc-c5 annotate deployment/daftar-api kubernetes.io/change-cause="2.0.0 never ready" --overwrite` | the annotation lands on the bad revision, and the good one keeps `1.0.0 good` |
| 6 | B | `kubectl rollout status deployment/daftar-api` | after about 60 s: `error: deployment "daftar-api" exceeded its progress deadline` |
| 7 | B | `echo $?` (PowerShell: `$LASTEXITCODE`) | a non-zero code |
| 8 | B | `kubectl get deployment daftar-api` | `3/3` ready, `1` up to date |
| 9 | B | `kubectl get rs` | the new ReplicaSet with 0 ready |
| 10 | B | `kubectl get pods` | one new Pod at `0/1`, three old Pods ready |
| 11 | B | `kubectl rollout history deployment/daftar-api` | the newest revision shows your change cause |
| 12 | B | `kubectl --context kind-kc-c5 rollout undo deployment/daftar-api` | `deployment.apps/daftar-api rolled back` |
| 13 | B | `kubectl rollout status deployment/daftar-api` | `successfully rolled out` |
| 14 | B | `kubectl rollout history deployment/daftar-api` | the good revision is back with the next number |
| 15 | A | (the run ends by itself) | `part 4: requests <total>   failed <failed>   (...)` and `facts written: c5.p4` |
| 16 | A | `node toolkit/facts.js c5.p4` | your `c5.p4` facts |
| 17 | A | `node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs` | passes |

`run.mjs` reads the Deployment and its ReplicaSets every 500 ms and records when the bad template appears, when the deadline is reported, when the template is back on `VERSION=1.0.0` with `daftar-api:1.0.0`, and when the rollout is complete again. It gives up after 8 minutes and names the step that did not happen.

Facts: `c5.p4.total_requests`, `c5.p4.failed_requests`, `c5.p4.refused_requests`, `c5.p4.reset_requests`, `c5.p4.timeout_requests`, `c5.p4.http5xx_requests`, `c5.p4.deadline_exceeded_s` (bad template to `ProgressDeadlineExceeded`), `c5.p4.undo_complete_s` (undo to rollout complete), `c5.p4.bad_ready_pods_max` (expected 0) and `c5.p4.revision_final`.

Optional second bad version: run part 4 again and in terminal B use `kubectl --context kind-kc-c5 set image deployment/daftar-api daftar-api=daftar-api:9.9.9`. That image was never loaded into the node, so the new Pod cannot pull it; `kubectl describe pod` names a different cause.

## What the test checks

- **files**: `progressDeadlineSeconds` is written, is 120 or less and greater than `minReadySeconds` (0 when unset); the readiness probe and the preStop of part 3 are still there.
- **facts**: `c5.p4.deadline_exceeded_s` exists, `c5.p4.failed_requests` is 0, `c5.p4.bad_ready_pods_max` is 0.
- **cluster** (needs `kc-c5`, so run the test before you delete it): the live Deployment has `VERSION=1.0.0`, and `kubectl rollout history deployment/daftar-api` lists at least 2 revisions, one of them with the change cause `2.0.0 never ready`.

The controller copies the Deployment's annotations onto the newest ReplicaSet each time it syncs. So if you annotate before the set env, the good revision gets the new text too. If you annotate in the first second, before the new ReplicaSet exists, the same thing happens. That is why step 5 waits for two ReplicaSets. If the history shows no revision with the change cause 2.0.0, or both revisions show it, run `kubectl --context kind-kc-c5 rollout undo deployment/daftar-api`, then repeat steps 4 and 5 in this order. Docker Desktop, WSL2 and Codespace differ as in part 1.

## Clean up and commit

```bash
node --test challenges/challenge-5-rollouts/part-1-naive-rollout/test.mjs
node --test challenges/challenge-5-rollouts/part-2-readiness/test.mjs
node --test challenges/challenge-5-rollouts/part-3-prestop-and-grace/test.mjs
node --test challenges/challenge-5-rollouts/part-4-roll-back/test.mjs
node toolkit/cluster.mjs delete kc-c5
git add challenges/challenge-5-rollouts facts.json
git commit -m "Challenge 5: rollouts with zero failed requests"
git push
```

`cluster.mjs delete kc-c5` deletes this cluster and nothing else; the image `daftar-api:1.0.0` stays on your laptop for later challenges. Stop cloud-provider-kind with Ctrl+C.
