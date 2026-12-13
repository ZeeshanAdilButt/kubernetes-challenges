# Challenge 12 part 3: an admission policy, and a webhook that cannot answer

Why you care: admission is where a cluster refuses what it should never run, and also where one broken checker can stop every deploy (chapter 13.1, Bilal's Thursday). In this part you write a policy that refuses an image without a version, then install a webhook whose server does not exist and watch writes fail while reads keep working.

The idea (chapter 13.6): a **ValidatingAdmissionPolicy** is a CEL expression the API server runs itself; its **binding** says where it applies and what a failed check does (`Warn`, `Audit` or `Deny`). A **validating webhook** sends the object to a server you run; with `failurePolicy: Fail` an unreachable server refuses every matching write, with `Ignore` it lets them through unchecked. Admission acts on writes only, never on reads. A server dry run (`--dry-run=server`) runs every admission step and stores nothing.

About 30 minutes. Cluster `kc-c12`.

## The safety rule

Every command runs against `kc-c12`, context `kind-kc-c12`, and every script calls `guard(12)` first. The scripts use `docker exec` only on `kc-c12-control-plane` and refuse any other container. Nothing edits `/etc/kubernetes/manifests`, the kubelet settings, iptables or etcd. The only object deleted in `kube-system` is the scheduler's mirror Pod, which the kubelet recreates. etcd is read with `etcdctl get` only, and the only value read is your own ConfigMap. The policy and the broken webhook select only the namespace `c12`.

## Files

- `policy.yaml`: the policy `c12-pinned-images` and its binding, with two faults for you to fix.
- `pods/`: five Pods that are only ever dry-run: `pinned.yaml` (`daftar-api:1.0.0`), `latest.yaml` (`daftar-api:latest`), `untagged.yaml` (`daftar-api`), `port-no-tag.yaml` (`localhost:5001/daftar-api`) and `digest.yaml` (`daftar-api@sha256:` and 64 zeros).
- `webhook.yaml`: a Service with no Pods and a validating webhook on ConfigMaps in `c12` that calls it, `failurePolicy: Fail`, `timeoutSeconds: 5` (given).
- `webhook-ignore.yaml`: the same webhook with `failurePolicy: Ignore` (given).
- `run.mjs`, `test.mjs`, `results.md`.

What you fix in `policy.yaml`: the expression must allow a digest, and otherwise find a `:` after the last `/` and refuse the tag `latest` (chapter 13.6). The binding must say `validationActions: [Deny]`. Any expression that gives the right five results passes: the test checks what the API server did, not your text.

## Steps

`P3=challenges/challenge-12-internals/part-3-an-admission-policy`

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test $P3/test.mjs` | Fails. |
| 2 | `kubectl --context kind-kc-c12 apply -f $P3/policy.yaml` | |
| 3 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/latest.yaml -n c12` | It passes: the starter only asks for a `:` and only warns. |
| 4 | Fix `policy.yaml`. | |
| 5 | `kubectl --context kind-kc-c12 apply -f $P3/policy.yaml` | |
| 6 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/pinned.yaml -n c12` | `created (server dry run)` |
| 7 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/latest.yaml -n c12` | Refused: `ValidatingAdmissionPolicy 'c12-pinned-images' with binding 'c12-pinned-images' denied request:` and the message. |
| 8 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/untagged.yaml -n c12` | Refused. |
| 9 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/port-no-tag.yaml -n c12` | Refused: the only `:` is before the last `/`. |
| 10 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/digest.yaml -n c12` | `created (server dry run)` |
| 11 | `kubectl --context kind-kc-c12 apply --dry-run=server -f $P3/pods/latest.yaml -n default` | Passes: the binding selects only `c12`. |
| 12 | `node $P3/run.mjs` | One line per Pod; writes the policy facts. |
| 13 | `kubectl --context kind-kc-c12 apply -f $P3/webhook.yaml` | |
| 14 | `kubectl --context kind-kc-c12 create configmap probe -n c12 --from-literal=a=1` | Refused: `failed calling webhook "checker.c12.kc.example"`. At once, or after about 5 s? |
| 15 | `kubectl get configmaps -n c12` | Works: admission does not act on reads. |
| 16 | `kubectl --context kind-kc-c12 create configmap probe -n default --from-literal=a=1` | Works: the webhook selects only `c12`. |
| 17 | `kubectl --context kind-kc-c12 apply -f $P3/webhook-ignore.yaml` | |
| 18 | `kubectl --context kind-kc-c12 create configmap probe -n c12 --from-literal=a=1` | Created, unchecked. |
| 19 | `kubectl --context kind-kc-c12 delete -f $P3/webhook.yaml` | |
| 20 | `kubectl --context kind-kc-c12 delete configmap probe -n c12` | |
| 21 | `kubectl --context kind-kc-c12 delete configmap probe -n default` | |
| 22 | `node $P3/run.mjs webhook` | The drill again, measured; it removes the webhook at the end, even if a step fails. |
| 23 | `node toolkit/facts.js c12.p3` | |
| 24 | `node --test $P3/test.mjs` | Passes. |
| 25 | `git add $P3/policy.yaml $P3/results.md facts.json` | |
| 26 | `git commit -m "Challenge 12 part 3: a policy and a webhook that cannot answer"` | |

## Facts the test checks

`c12.p3.binding_actions` (`Deny`), `c12.p3.denied` (`latest,port-no-tag,untagged`), `c12.p3.allowed` (`digest,pinned`), `c12.p3.default_ns_latest_allowed`, `c12.p3.denial_names_policy`, `c12.p3.webhook_fail_closed`, `c12.p3.reads_still_work`, `c12.p3.other_namespace_unaffected`, `c12.p3.webhook_fail_open` and `c12.p3.webhook_removed` (all true). `c12.p3.webhook_fail_ms` is your own measured time for the refusal: compare it with `timeoutSeconds: 5` in your log. While `kc-c12` exists, the test also checks that no webhook named `c12-broken-checker` is left; once the cluster is deleted, that check is skipped.

## What is different on Docker Desktop, WSL2 and Codespaces

- **Every setup.** The node commands use `docker exec` on the node container `kc-c12-control-plane`, which works the same with Docker Desktop on macOS and Windows, Docker Engine in WSL2, Linux and a Codespace. No load balancer is needed, so there is no `sudo` step.
- **PowerShell on Windows.** The `P1=...` lines are for bash, Git Bash and WSL2. In PowerShell write `$P1 = "challenges/challenge-12-internals/part-1-static-pods-and-an-etcd-key"` (and the same for `$P2`, `$P3`, `$P4`) and use it the same way. The `sh -c "..."` commands run `grep` inside the node, so they work from PowerShell too.
- **Docker Engine in WSL2.** Run everything inside WSL2.
- **Low memory.** One node and at most four small daftar-api Pods: the lightest cluster since challenge 5.

## If it does not work

| You see | Do this |
|---|---|
| `apply policy.yaml first` | `kubectl --context kind-kc-c12 apply -f $P3/policy.yaml`, then the script again. |
| The `:latest` Pod still passes after your fix | Apply `policy.yaml` again, and check `validationActions: [Deny]` in the binding. |
| `the server doesn't have a resource type` | Check the spelling: `validatingadmissionpolicy`, `validatingadmissionpolicybinding`, `validatingwebhookconfiguration`. |
| Every create in `c12` fails with `failed calling webhook` after this part | The broken webhook is still installed: `kubectl --context kind-kc-c12 delete -f $P3/webhook.yaml`. |
| `the broken webhook is still installed` from the test | The same command. |
