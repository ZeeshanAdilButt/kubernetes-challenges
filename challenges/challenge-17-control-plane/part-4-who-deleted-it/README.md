# Challenge 17 part 4: who deleted it

One morning a Deployment is gone. Events cannot say who deleted it; only the API server knows who sent each request, and it writes that down only if auditing is on and the policy records it. In this part Amina deletes a Deployment, you find that the log has nothing, fix the policy that hid it, and then find who deleted it, when, and what the garbage collector did next.

About 30 minutes. Cluster `kc-c17` (one node), context `kind-kc-c17`, and the context `amina@kc-c17` from part 3, used only with `--context`. The API server restart in the steps **changes the control plane**: you move its static Pod file out and back, as the chapter shows. `run.mjs` only reads the policy and the audit log.

## The idea

- An audit policy is a list of rules, and the **first rule that matches** a request sets its level: `None`, `Metadata` (who, when, what, the answer), `Request` or `RequestResponse` (with bodies).
- The starter policy, `challenges/challenge-17-control-plane/audit/audit-policy.yaml`, has two faults: an old first rule sets `None` for Deployments and ReplicaSets in `apps`, so the catch-all never sees them, and Secrets are logged at `RequestResponse`, which copies their values into the log.
- The node mounts the `audit` folder, so your edit is visible in the node at once, but the API server reads the policy only when it starts: restart it, then repeat the mistake.
- The log is `/var/log/kubernetes/kube-apiserver-audit.log` on the node, one JSON event per line, read with `jq` (in the kind node image).

## Files

| File | What it is | You change it? |
|---|---|---|
| `../audit/audit-policy.yaml` | the policy the API server uses (shared by the challenge) | yes: Secrets at `Metadata`, writes to Deployments at `RequestResponse`, no rule that hides `apps` |
| `prediction.json` | your guess: will the starter policy record Amina's delete? | yes, then commit before the delete |
| `findings.md` | five lines that end in `____` | yes, in your own words |
| `run.mjs` | works out the level your policy gives three requests, and searches the audit log | no |
| `test.mjs` | checks your policy (by first match), your guess, your findings and the facts | no |

This part pulls nothing.

## Steps

Each command is one line. `$P2` is the part 2 folder.

| Step | Command | What you should see |
|---|---|---|
| 1 | `P4=challenges/challenge-17-control-plane/part-4-who-deleted-it` | |
| 2 | `node --test $P4/test.mjs` | fails: the policy hides Deployments and logs Secret bodies, no guess, blanks, no facts |
| 3 | write your guess, for example `{ "first_delete_logged_guess": true }`, in `prediction.json` | |
| 4 | `git add $P4/prediction.json` | |
| 5 | `git commit -m "Challenge 17 part 4: my guess"` | |
| 6 | `kubectl --context amina@kc-c17 delete deployment daftar-api` | `deployment.apps "daftar-api" deleted` |
| 7 | `docker exec kc-c17-control-plane jq -r --arg r deployments --arg v delete 'select(.objectRef.resource==$r and .verb==$v) \| [.stageTimestamp, .user.username, .objectRef.namespace, .objectRef.name, .responseStatus.code] \| @tsv' /var/log/kubernetes/kube-apiserver-audit.log` | nothing |
| 8 | fix `audit/audit-policy.yaml` | |
| 9 | `docker exec kc-c17-control-plane cat /etc/kubernetes/policies/audit-policy.yaml` | your edit, seen from the node |
| 10 | `docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/kube-apiserver.yaml /etc/kubernetes/manifests-off/ && sleep 20 && mv /etc/kubernetes/manifests-off/kube-apiserver.yaml /etc/kubernetes/manifests/"` | the API server restarts with the new rules |
| 11 | `kubectl get nodes` | repeat until it answers |
| 12 | `kubectl --context kind-kc-c17 apply -f $P2/kapra.yaml` | daftar-api is back |
| 13 | `kubectl --context amina@kc-c17 delete deployment daftar-api` | deleted again |
| 14 | the jq line of step 7 again | one line: the time, `amina`, `c17`, `daftar-api`, `200` |
| 15 | the same line with `--arg r replicasets` | the ReplicaSet's delete, by `system:serviceaccount:kube-system:generic-garbage-collector` |
| 16 | `kubectl --context amina@kc-c17 get secret db-password` | Forbidden |
| 17 | `docker exec kc-c17-control-plane jq -r --arg r secrets --arg u amina 'select(.objectRef.resource==$r and .user.username==$u) \| [.stageTimestamp, .level, .verb, .objectRef.name, .responseStatus.code] \| @tsv' /var/log/kubernetes/kube-apiserver-audit.log` | `Metadata`, `get`, `db-password`, `403` |
| 18 | fill in `findings.md` | |
| 19 | `node $P4/run.mjs` | the summary lines, then `facts written: c17.p4` |
| 20 | `node toolkit/facts.js c17.p4` | your facts |
| 21 | `node --test $P4/test.mjs` | passes |
| 22 | `git add challenges/challenge-17-control-plane/audit/audit-policy.yaml $P4/findings.md $P4/results.md facts.json` | |
| 23 | `git commit -m "Challenge 17 part 4: who deleted it"` | |

After step 10, wait about a minute before step 11. The controller manager restarts a little later than the API server, and the delete of the ReplicaSet by the garbage collector reaches the audit log after that. If step 14 prints nothing, check that the node shows your policy (step 9), restart the API server again and delete again: only later requests follow new rules. If the API server does not come back after step 10, run `docker exec kc-c17-control-plane sh -c "mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"`.

## The facts

`c17.p4.found_before_fix` (false), `c17.p4.delete_user` (`amina`), `c17.p4.delete_code` (200), `c17.p4.delete_time`, `c17.p4.rs_delete_user` (`system:serviceaccount:kube-system:generic-garbage-collector`), `c17.p4.secret_get_level` (`Metadata`), `c17.p4.secret_get_code` (403), `c17.p4.secret_body_logged` (false), and the levels your policy gives: `c17.p4.policy_secrets_level`, `c17.p4.policy_deployment_delete_level` and `c17.p4.policy_proxy_watch_level`.

## Docker Desktop, WSL2 and Codespaces

> The `jq` lines work in bash and in PowerShell, because the filter is in single quotes. On Docker Desktop the `audit` folder must be one that Docker Desktop shares (Settings, Resources, File sharing); if step 9 shows the old policy or nothing, fix the sharing, then delete and create `kc-c17` again. With Docker Engine in WSL2, keep the repository in the Linux file system.

## Cleanup, after all four tests pass

```bash
kubectl config delete-context amina@kc-c17
kubectl config delete-user amina
node toolkit/cluster.mjs delete kc-c17
```

This deletes only `kc-c17`, with its snapshots and old etcd data, and Amina's two kubeconfig entries. The images stay on your machine. Never run `docker system prune`.
