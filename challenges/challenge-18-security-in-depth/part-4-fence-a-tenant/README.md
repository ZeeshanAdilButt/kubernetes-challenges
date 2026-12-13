# Challenge 18 part 4: fence a tenant

Kapra gives an outside agency its own namespace (chapter 18.4). A namespace on its own fences nothing: a tenant with the wrong role can delete the network policy or the quota you put around it. Here you fence a second tenant, `tenant-b`, so that it can do its work and cannot remove its own fence or reach its neighbour.

## The idea

Four pieces, each closing one door:

1. **RBAC:** a narrow Role `tenant-b-developer` (chapter 18.4's `agency-developer`): it may run and change workloads, read its network policies, quota and LimitRange, and nothing else. The built-in `admin` ClusterRole may write NetworkPolicies and RoleBindings in the namespace: that is the admin hole.
2. **Pod Security:** the label `pod-security.kubernetes.io/enforce: restricted` on the namespace.
3. **Quota and LimitRange:** `tenant-b-quota` caps Pods, CPU and memory; `tenant-b-defaults` fills in requests and limits so Pods are not refused.
4. **NetworkPolicies:** `default-deny-ingress` and `allow-same-namespace` (chapter 9.4).

A RoleBinding's `roleRef` cannot be changed after it is created, so you delete the starter's binding before you apply the fixed one.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `P4=challenges/challenge-18-security-in-depth/part-4-fence-a-tenant` | nothing |
| 2 | `node --test $P4/test.mjs` | fails: `admin`, no label, no quota, no policies |
| 3 | `kubectl --context kind-kc-c18 apply -f $P4/tenant.yaml` | the namespace and the RoleBinding |
| 4 | `kubectl auth can-i delete networkpolicies -n tenant-b --as=dana --as-group=tenant-b-devs` | `yes` |
| 5 | `kubectl auth can-i create rolebindings -n tenant-b --as=dana --as-group=tenant-b-devs` | `yes` |
| 6 | fix `tenant.yaml`, write `quota.yaml` and `policies.yaml` | |
| 7 | `kubectl --context kind-kc-c18 delete rolebinding tenant-b-devs -n tenant-b` | deleted |
| 8 | `kubectl --context kind-kc-c18 apply -f $P4/tenant.yaml -f $P4/quota.yaml -f $P4/policies.yaml` | every object created or configured |
| 9 | `kubectl auth can-i create deployments -n tenant-b --as=dana --as-group=tenant-b-devs` | `yes` |
| 10 | `kubectl auth can-i delete networkpolicies -n tenant-b --as=dana --as-group=tenant-b-devs` | `no` |
| 11 | `kubectl auth can-i update resourcequotas -n tenant-b --as=dana --as-group=tenant-b-devs` | `no` |
| 12 | `kubectl auth can-i list pods -n tenant-a --as=dana --as-group=tenant-b-devs` | `no` |
| 13 | `kubectl --context kind-kc-c18 apply --dry-run=server -f $P4/privileged.yaml -n tenant-b` | refused: `violates PodSecurity "restricted:latest"` |
| 14 | `kubectl --context kind-kc-c18 apply -f $P4/workload.yaml` | the Deployment and Service `shop` |
| 15 | `kubectl rollout status deployment/shop -n tenant-b` | `successfully rolled out` |
| 16 | `node $P4/probe.mjs --from tenant-a/neighbour --to shop.tenant-b.svc.cluster.local:8080` | `blocked` |
| 17 | `node $P4/probe.mjs --from tenant-b/probe --to shop.tenant-b.svc.cluster.local:8080` | `allowed` |
| 18 | `node $P4/run.mjs` | the can-i answers, Pod Security, the quota and both probes |
| 19 | `node toolkit/facts.js c18.p4` | the `c18.p4` facts |
| 20 | `node --test $P4/test.mjs` | passes |
| 21 | `git add $P4/tenant.yaml $P4/quota.yaml $P4/policies.yaml facts.json` | nothing |
| 22 | `git commit -m "Challenge 18 part 4: fence a tenant namespace"` | one commit |

Run the probes one at a time. `probe.mjs` is challenge 8's helper: it starts a short-lived Pod `c18-probe-<6 letters>` that meets the restricted level, tries three times, prints `allowed` or `blocked` and deletes the Pod. Exit 0 allowed, 2 blocked, 1 when the probe itself failed.

The facts: `c18.p4.can_create_deployments`, `c18.p4.can_delete_networkpolicies`, `c18.p4.can_update_resourcequotas`, `c18.p4.can_create_rolebindings`, `c18.p4.can_list_pods_tenant_a` (the five the test grades), `c18.p4.can_get_secrets_tenant_a`, `c18.p4.can_read_own_netpol`, `c18.p4.psa_enforce`, `c18.p4.privileged_refused`, `c18.p4.quota_hard`, `c18.p4.limitrange_default_cpu`, `c18.p4.from_tenant_a` and `c18.p4.from_tenant_b`.

The same fence, without a real network, is the desktop lab **Kubernetes: fence a tenant namespace** (`k8s-tenant-fence`).

## What this part pulls

Nothing: the workload and the probes use `daftar-api:1.0.0`, already loaded into `kc-c18`.

> **Docker Desktop, WSL2 and Codespaces**
> The commands are the same everywhere; every Service is ClusterIP and the probes run inside the cluster, so no cloud-provider-kind is needed. In PowerShell, set `$P4 = "challenges/challenge-18-security-in-depth/part-4-fence-a-tenant"`.
