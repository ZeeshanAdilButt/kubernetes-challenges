# Challenge 17 part 1: what kubeadm built

When a cloud runs your control plane, you never see how it was built. When you run it yourself, as Safar Tours did, every certificate, kubeconfig and static Pod file is yours to find, read and keep alive. In this part you read what kubeadm built inside your kind node, so that parts 2 to 4 change things you understand.

About 20 minutes. Cluster `kc-c17` (one node, `kc-c17-control-plane`), context `kind-kc-c17`. The script calls the context guard first and only reads: it changes nothing on the control plane.

## The idea

- kind writes a kubeadm config file to `/kind/kubeadm.conf` in the node and runs `kubeadm init --config=/kind/kubeadm.conf`. For Kubernetes 1.37 the file is kubeadm's `v1beta4` format, with five documents, and its InitConfiguration skips one phase.
- Each phase of `kubeadm init` leaves something on disk: `pki` (certs), the `.conf` files (kubeconfig), the static Pod files in `manifests` (etcd and control-plane), and the ConfigMap `kubeadm-config` (upload-config).
- `kubeadm token create --print-join-command` prints the line a new node needs. It holds a bootstrap token, a secret for 24 hours: write down its shape, never the token.

## Files

| File | What it is | You change it? |
|---|---|---|
| `findings.md` | seven lines that end in `____` | yes, in your own words |
| `run.mjs` | reads the same files and records what it found as `c17.p1` facts; checks the join line's shape and deletes the token it made | no |
| `test.mjs` | checks your findings (no blanks, no token) and the facts | no |
| `results.md` | what the reference run printed (not recorded yet) | no |

## Before you start

Do the setup of the chapter once for the whole challenge: `node toolkit/cluster.mjs create kc-c17 --config challenges/challenge-17-control-plane/kind-audit.yaml`, build and load `daftar-api:1.0.0`, then `kubectl --context kind-kc-c17 apply -f challenges/challenge-17-control-plane/namespace.yaml`. This part pulls nothing.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `P1=challenges/challenge-17-control-plane/part-1-what-kubeadm-built` | |
| 2 | `node --test $P1/test.mjs` | fails: `fill in every ____ in findings.md`, and no `c17.p1` facts |
| 3 | `docker exec kc-c17-control-plane cat /kind/kubeadm.conf` | `apiVersion: kubeadm.k8s.io/v1beta4`, five documents, `skipPhases` with `preflight` |
| 4 | `kubectl get configmap kubeadm-config -n kube-system -o yaml` | the same `apiServer.extraArgs`, with your audit flags |
| 5 | `docker exec kc-c17-control-plane ls /etc/kubernetes /etc/kubernetes/manifests /etc/kubernetes/pki /etc/kubernetes/pki/etcd` | five `.conf` files, four static Pod files, fourteen files and the `etcd` folder in `pki`, eight files in `pki/etcd` |
| 6 | `docker exec kc-c17-control-plane grep audit /etc/kubernetes/manifests/kube-apiserver.yaml` | four `--audit-` flags and the two audit volumes |
| 7 | `docker exec kc-c17-control-plane kubeadm token create --print-join-command` | one line with `--token` and `--discovery-token-ca-cert-hash sha256:`. Do not copy it anywhere. |
| 8 | fill in lines 1 to 7 of `findings.md` | |
| 9 | `node $P1/run.mjs` | the summary lines, then `facts written: c17.p1` |
| 10 | `node toolkit/facts.js c17.p1` | your ten facts |
| 11 | `node --test $P1/test.mjs` | passes |
| 12 | `git add $P1/findings.md $P1/results.md facts.json` | |
| 13 | `git commit -m "Challenge 17 part 1: what kubeadm built"` | |

The test fails with `findings.md holds a join token: remove it, it lets a machine join your cluster` if anything shaped like a token is in your findings.

## The facts

`c17.p1.kubeadm_api_version` (`kubeadm.k8s.io/v1beta4`), `c17.p1.init_skip_phases` (`preflight`), `c17.p1.kubeadm_conf_kinds`, `c17.p1.kubeadm_config_has_audit` (true), `c17.p1.kubeconfig_files` (5), `c17.p1.static_pod_files` (4), `c17.p1.pki_files` (14), `c17.p1.etcd_pki_files` (8), `c17.p1.audit_flags` and `c17.p1.join_command_shape_ok` (true). The token is never a fact.

## Docker Desktop, WSL2 and Codespaces

> Every node command is `docker exec` on the node container, the same with Docker Desktop on macOS and Windows, Docker Engine in WSL2, Linux and a Codespace. On Docker Desktop, if `ls /etc/kubernetes/policies` on the node is empty, the audit folder did not mount: share your repository's folder under Settings, Resources, File sharing, then delete and create `kc-c17` again. In PowerShell, write `$P1 = "challenges/challenge-17-control-plane/part-1-what-kubeadm-built"`.

## What to commit

`findings.md`, `results.md` and `facts.json`. Keep the cluster for part 2.
