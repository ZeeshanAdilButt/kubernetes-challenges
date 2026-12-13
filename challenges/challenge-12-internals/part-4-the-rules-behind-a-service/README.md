# Challenge 12 part 4: the rules behind a Service, and the node

Why you care: a Service is not a process you can log into. It is a set of rules that kube-proxy writes on every node from the EndpointSlices, and when traffic goes nowhere, those rules and the node's own parts (the kubelet, containerd, the CNI plugin) are where the answer is. In this part you read them on your own node.

The idea (chapter 13.7): in iptables mode, kube-proxy writes a rule for the Service's cluster IP that jumps to a `KUBE-SVC-` chain, one rule per ready endpoint in that chain (each with a probability, so traffic spreads), and one `KUBE-SEP-` chain per endpoint with a `DNAT` to the Pod's address and port. With no ready endpoint, only a `REJECT` rule is left. The kubelet is a service on the node, not a Pod; containerd runs the containers, which `crictl` lists; kindnet's CNI config gives each Pod its address; and kind's storage provisioner is not a CSI driver.

About 30 minutes. Cluster `kc-c12`.

## The safety rule

Every command runs against `kc-c12`, context `kind-kc-c12`, and every script calls `guard(12)` first. The scripts use `docker exec` only on `kc-c12-control-plane` and refuse any other container. Nothing edits `/etc/kubernetes/manifests`, the kubelet settings, iptables or etcd. The only object deleted in `kube-system` is the scheduler's mirror Pod, which the kubelet recreates. etcd is read with `etcdctl get` only, and the only value read is your own ConfigMap. The policy and the broken webhook select only the namespace `c12`.

## Files

- `deployment.yaml`: `daftar-api` in `c12`, 2 replicas, readiness `/ready` every 2 s, requests and limits (given).
- `service.yaml`: ClusterIP Service `daftar-api`, one unnamed port 80 to 8080, so kube-proxy's rule comments read `c12/daftar-api` (given).
- `prediction.json`: `{ "endpoint_rules_at_zero_guess": null }`. Write how many `KUBE-SEP` rules for `c12/daftar-api` you expect at 0 replicas, and commit it.
- `run.mjs`, `test.mjs`, `results.md`.

## Steps

`P4=challenges/challenge-12-internals/part-4-the-rules-behind-a-service`

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test $P4/test.mjs` | Fails: no guess, no facts. |
| 2 | Edit `prediction.json`. | |
| 3 | `git add $P4/prediction.json` | |
| 4 | `git commit -m "Challenge 12 part 4: my guess"` | |
| 5 | `kubectl --context kind-kc-c12 apply -f $P4/deployment.yaml -f $P4/service.yaml` | |
| 6 | `kubectl rollout status deployment/daftar-api -n c12` | |
| 7 | `kubectl get service daftar-api -n c12` | Note the CLUSTER-IP. |
| 8 | `kubectl get endpointslices -n c12 -l kubernetes.io/service-name=daftar-api` | Note the two addresses. |
| 9 | `kubectl get configmap kube-proxy -n kube-system -o yaml` | `mode: iptables`. |
| 10 | `docker exec kc-c12-control-plane sh -c "iptables-save -t nat \| grep c12/daftar-api"` | Two endpoint rules, the first with a probability of about 0.5, and two `DNAT` rules. |
| 11 | `kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=3` | |
| 12 | `docker exec kc-c12-control-plane sh -c "iptables-save -t nat \| grep c12/daftar-api"` | Three; the first probability about one third. |
| 13 | `kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=0` | |
| 14 | `docker exec kc-c12-control-plane sh -c "iptables-save \| grep c12/daftar-api"` | Only a `has no endpoints` rule with `REJECT`. |
| 15 | `kubectl --context kind-kc-c12 scale deployment/daftar-api -n c12 --replicas=2` | |
| 16 | `docker exec kc-c12-control-plane systemctl is-active kubelet` | `active` |
| 17 | `docker exec kc-c12-control-plane crictl ps` | The daftar-api containers next to the control plane's. |
| 18 | `docker exec kc-c12-control-plane crictl pods --namespace c12` | One sandbox per Pod. |
| 19 | `docker exec kc-c12-control-plane ls /etc/cni/net.d` | `10-kindnet.conflist` |
| 20 | `docker exec kc-c12-control-plane cat /etc/cni/net.d/10-kindnet.conflist` | `ptp`, `host-local`, `portmap`. |
| 21 | `kubectl get csidrivers` | Write down how many. |
| 22 | `kubectl get storageclass` | `standard`, provisioner `rancher.io/local-path`. |
| 23 | `node $P4/run.mjs` | Scales to 2, 3 and 0, reads the rules after each, scales back to 2, reads the node. |
| 24 | `node toolkit/facts.js c12.p4` | |
| 25 | `node --test $P4/test.mjs` | Passes. |
| 26 | `git add $P4/prediction.json $P4/results.md facts.json` | |
| 27 | `git commit -m "Challenge 12 part 4: the rules behind a Service"` | |

In PowerShell, type the `|` inside the quotes as a plain `|` (the table above escapes it).

## Facts the test checks

`c12.p4.proxy_mode` (`iptables`), `c12.p4.endpoint_rules_at_2`, `_at_3` and `_at_0` (2, 3 and 0), `c12.p4.dnat_matches_slice` and `c12.p4.no_endpoints_reject_at_0` (true), `c12.p4.kubelet_active` (`active`), `c12.p4.kubelet_is_a_pod` (false), `c12.p4.crictl_daftar_containers` (2 or more), `c12.p4.cni_config_files` (holds `10-kindnet.conflist`), `c12.p4.cni_ipam_type` (`host-local`). Recorded for your log and not asserted: `c12.p4.first_probability_at_3`, `c12.p4.csi_drivers_count`, `c12.p4.default_provisioner`, and your guess in `c12.p4.prediction_endpoint_rules_at_zero`.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Every setup.** The node commands use `docker exec` on the node container `kc-c12-control-plane`, which works the same with Docker Desktop on macOS and Windows, Docker Engine in WSL2, Linux and a Codespace. No load balancer is needed, so there is no `sudo` step.
- **PowerShell on Windows.** The `P1=...` lines are for bash, Git Bash and WSL2. In PowerShell write `$P1 = "challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key"` (and the same for `$P2`, `$P3`, `$P4`) and use it the same way. The `sh -c "..."` commands run `grep` inside the node, so they work from PowerShell too.
- **Docker Engine in WSL2.** Run everything inside WSL2.
- **Low memory.** One node and at most four small daftar-api Pods: the lightest cluster since challenge 5.

## If it does not work

| You see | Do this |
|---|---|
| `iptables-save` shows no line for `c12/daftar-api` | Wait for the rollout, check the EndpointSlice has addresses, and run it again. |
| A read shows the old rules | kube-proxy writes them a moment after the EndpointSlice changes: wait a second and read again. |

## Save and clean up (all four parts)

```bash
node --test challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key/test.mjs
node --test challenges/challenge-12-internals/part-2-the-life-of-an-apply-and-a-watch/test.mjs
node --test challenges/challenge-12-internals/part-3-an-admission-policy/test.mjs
node --test challenges/challenge-12-internals/part-4-the-rules-behind-a-service/test.mjs
node toolkit/cluster.mjs delete kc-c12
git add challenges/challenge-12-internals facts.json
git commit -m "Challenge 12: open up your cluster"
git push
```

Run the tests while the cluster still exists, so part 3's live check runs. Cleanup deletes only `kc-c12`; the images stay. Never `docker system prune`.
