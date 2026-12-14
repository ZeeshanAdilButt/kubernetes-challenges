# Challenge 12 part 2: the life of an apply and a watch

Why you care: "kubectl apply worked" hides five steps, and a failure at each one looks different. If you can read a write as HTTP requests, authorization, admission, storage and the watches that react, you can tell which step refused you or which controller is stuck. In this part you record one apply from end to end, and a watch.

The idea (chapters 13.4 and 13.5): kubectl first reads the object (`GET`, 404 when it does not exist) and then creates it (`POST`, 201). The API server authenticates you, authorizes the verb, runs admission (which can add fields, such as a ServiceAccount, its token volume, default tolerations and LimitRange defaults), and stores the object. Controllers watching that kind react: the Deployment controller makes a ReplicaSet, the ReplicaSet controller makes a Pod, the scheduler binds it, and the kubelet starts it. A watch from a resource version streams every later change, and the versions only grow.

About 30 minutes. Cluster `kc-c12`, after part 1.

## The safety rule

Every command runs against `kc-c12`, context `kind-kc-c12`, and every script calls `guard(12)` first. The scripts use `docker exec` only on `kc-c12-control-plane` and refuse any other container. Nothing edits `/etc/kubernetes/manifests`, the kubelet settings, iptables or etcd. The only object deleted in `kube-system` is the scheduler's mirror Pod, which the kubelet recreates. etcd is read with `etcdctl get` only, and the only value read is your own ConfigMap. The policy and the broken webhook select only the namespace `c12`.

## Files

- `web.yaml`: a Deployment of one daftar-api Pod whose template sets no resources, no ServiceAccount and no tolerations, on purpose (given).
- `prediction.json`: `{ "first_request_guess": null }`. Write the first request you expect `kubectl apply -v=6` to send about `web`, for example `"GET 404"`, and commit it before you apply.
- `run.mjs`, `test.mjs`, `results.md`.

## Steps

`P2=challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch`

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test $P2/test.mjs` | Fails: no guess, no facts. |
| 2 | Edit `prediction.json`. | |
| 3 | `git add $P2/prediction.json` | |
| 4 | `git commit -m "Challenge 12 part 2: my guess"` | |
| 5 | `kubectl auth whoami` | `kubernetes-admin`, group `kubeadm:cluster-admins`. |
| 6 | `kubectl --context kind-kc-c12 apply -f $P2/web.yaml -v=6` | A `GET` with `404 Not Found`, then a `POST` with `201 Created`. |
| 7 | `kubectl --context kind-kc-c12 apply -f $P2/web.yaml -v=6` | Only a `GET` with `200 OK`, and `unchanged`. |
| 8 | `kubectl --context kind-kc-c12 apply -f $P2/web.yaml --as=system:serviceaccount:c12:default` | `Forbidden`: authorization refused it. |
| 9 | `kubectl get events -n c12 --sort-by=.metadata.creationTimestamp` | `ScalingReplicaSet`, `SuccessfulCreate`, `Scheduled`, `Pulled`, `Created`, `Started`. Events from the same second can be listed in any order, because the timestamp has no finer part. The causal order is the one in this list. `run.mjs` breaks the tie with the resource version. |
| 10 | `kubectl describe pod -n c12 -l app=web` | |
| 11 | `kubectl get pod -n c12 -l app=web -o yaml` | `serviceAccountName: default`, a `kube-api-access-` volume, two tolerations of 300 s, a memory limit of `128Mi`. |
| 12 | Terminal A: `kubectl get configmaps -n c12 --watch --output-watch-events -o custom-columns=EVENT:.type,NAME:.object.metadata.name,RV:.object.metadata.resourceVersion` | The existing ConfigMaps as `ADDED`, then one line per change. |
| 13 | Terminal B: `kubectl --context kind-kc-c12 create configmap watch-me -n c12 --from-literal=step=one` | `ADDED` in terminal A. |
| 14 | Terminal B: `kubectl --context kind-kc-c12 label configmap watch-me -n c12 step=two` | `MODIFIED`. |
| 15 | Terminal B: `kubectl --context kind-kc-c12 annotate configmap watch-me -n c12 note=three` | `MODIFIED`. |
| 16 | Terminal B: `kubectl --context kind-kc-c12 delete configmap watch-me -n c12` | `DELETED`. Then Ctrl+C in terminal A. |
| 17 | Terminal A: `kubectl get --raw "/api/v1/namespaces/c12/configmaps?watch=1"` | One JSON document per event; Ctrl+C. |
| 18 | `node $P2/run.mjs` | The summary; writes the facts and `results.md`. |
| 19 | `node toolkit/facts.js c12.p2` | |
| 20 | `node --test $P2/test.mjs` | Passes. |
| 21 | `git add $P2/results.md facts.json` | |
| 22 | `git commit -m "Challenge 12 part 2: the life of an apply and a watch"` | |

`run.mjs` deletes and applies `web` again so the apply is a create, keeps the `-v=6` Response lines for `/deployments`, reads the events of the Deployment, its ReplicaSet and its Pod, and reads the stored Pod. Then it watches a ConfigMap of its own, `watch-run`, while it creates, labels, annotates and deletes it, and compares the versions with the toolkit's `compareResourceVersions` (chapter 13.8's rule).

## Facts the test checks

`c12.p2.apply_requests` (starts with `GET 404, POST 201`), `c12.p2.whoami_username` and `c12.p2.whoami_groups`, `c12.p2.controller_event_reasons` and `c12.p2.pod_event_reasons` (in order), the four `c12.p2.admission_` facts, `c12.p2.conditions_true`, `c12.p2.as_default_sa_status` (403), `c12.p2.watch_types` (`ADDED,MODIFIED,MODIFIED,DELETED`) and `c12.p2.watch_versions_increasing` (true). Your guess is copied to `c12.p2.prediction_first_request`.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Every setup.** The node commands use `docker exec` on the node container `kc-c12-control-plane`, which works the same with Docker Desktop on macOS and Windows, Docker Engine in WSL2, Linux and a Codespace. No load balancer is needed, so there is no `sudo` step.
- **PowerShell on Windows.** The `P1=...` lines are for bash, Git Bash and WSL2. In PowerShell write `$P1 = "challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key"` (and the same for `$P2`, `$P3`, `$P4`) and use it the same way. The `sh -c "..."` commands run `grep` inside the node, so they work from PowerShell too.
- **Docker Engine in WSL2.** Run everything inside WSL2.
- **Low memory.** One node and at most four small daftar-api Pods: the lightest cluster since challenge 5.
- **Two terminals.** Steps 12 to 17 need a second terminal. In a Codespace, split the terminal.

## If it does not work

| You see | Do this |
|---|---|
| The `-v=6` lines do not appear | They go to the error output: do not redirect it, and check the flag is `-v=6`. |
| The watch prints nothing after a change | Check that both terminals use the namespace `c12`; start the watch again if it ended. |
| `write your guess in prediction.json and commit it first` | Fill in `first_request_guess` and commit it. |
