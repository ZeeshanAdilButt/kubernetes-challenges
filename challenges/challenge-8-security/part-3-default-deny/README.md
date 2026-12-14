# Challenge 8 part 3: default deny

From the shell in chapter 9.1, every Pod in the cluster was one connection away, the database included. Kubernetes lets every Pod reach every other Pod until a NetworkPolicy says otherwise, and nothing logs a connection a policy blocks. In this part you deny all traffic in `kapra`, allow back only DNS, the database and the web Pods, and prove every allow and every block with a probe Pod.

About 45 minutes. Cluster `kc-c8`, context `kind-kc-c8`. Part 2 must be done first: the api and Postgres run, and `kapra` enforces `restricted`. kind v0.33.0 enforces NetworkPolicy itself, so you install no network plugin.

## The idea

- A Pod is isolated for a direction (ingress or egress) once any policy that selects it lists that direction. Then only what some policy allows gets through. Policies only add up.
- A connection needs both ends: egress allowed at the sender and ingress allowed at the receiver.
- DNS comes first. A deny on egress also blocks the name lookup, so every call fails with a name error before any packet reaches the database.
- In one `to` (or `from`) entry, `namespaceSelector` and `podSelector` together mean AND. Two entries (a dash before `podSelector`) mean OR. A `podSelector` alone means Pods in the policy's own Namespace.
- The kubelet's probes come from the node, so a deny does not make the api unready.

## Files

| File | What it is | You change it? |
|---|---|---|
| `kapra-data-policies.yaml` | the database's half: `default-deny-ingress` and `allow-api-to-postgres` in `kapra-data` | no |
| `kapra-policies.yaml` | `default-deny-all`, `allow-dns`, `allow-web-to-api`, `allow-api-to-postgres` in `kapra` | yes: two faults and one missing policy |
| `probe.mjs` | starts a throwaway Pod with the label you name, tries a connection three times, deletes the Pod | no |
| `run.mjs` | counts CoreDNS and your policies, checks the cluster matches your file, restarts the api, runs eight probes | no |
| `test.mjs` | checks your files and the facts | no |

There is no web Deployment in this challenge (it arrives in the capstone). Probe Pods labelled `app: daftar-web` play the web side. A probe Pod meets the restricted level (user 10001, the `daftar-api:1.0.0` image), so `kapra` admits it and nothing new is pulled.

## How to use probe.mjs

```
node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from <namespace>/<app-label> --to <host>:<port>
node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from <namespace>/<app-label> --lookup <host>
node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from <namespace>/<app-label> --http <host>:<port><path>
```

It prints `probe <namespace>/<app-label> -> <target>`, one line per try, and a last line: `allowed` (for `--http`, `allowed: HTTP <status>`), `blocked: name lookup failed` or `blocked: no connection`. Exit code 0 for allowed, 2 for blocked, 1 when the probe itself failed (Pod refused, image missing, timeout). Run probes one at a time, never in parallel: a probe labelled `app: daftar-api` is briefly selected by the api's Service.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `node --test challenges/challenge-8-security/part-3-default-deny/test.mjs` | fails: the DNS rule selects the wrong Pods, the database rule is too wide, no egress for the web Pods |
| 2 | `kubectl get pods -n kube-system --show-labels` | the CoreDNS Pods; read their labels |
| 3 | `kubectl get svc kube-dns -n kube-system` | `53/UDP,53/TCP,9153/TCP` |
| 4 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080` | `allowed`: no policy yet, so the network is open |
| 5 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-data-policies.yaml` | two policies created |
| 6 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml` | four policies created |
| 7 | `kubectl get networkpolicy -n kapra` | four policies |
| 8 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432` | `blocked: name lookup failed` |
| 9 | edit `kapra-policies.yaml`: in `allow-dns`, make the selector match the labels you read in step 2 | |
| 10 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml` | `allow-dns configured` |
| 11 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432` | `blocked: no connection` |
| 12 | `kubectl describe networkpolicy allow-api-to-postgres -n kapra` | the `To` shows only `PodSelector: app=postgres` |
| 13 | edit `kapra-policies.yaml`: in `allow-api-to-postgres`, make the entry mean the Postgres Pods in `kapra-data`, not Pods called postgres in `kapra`. Use the AND and OR bullet in The idea | |
| 14 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml` | `allow-api-to-postgres configured` |
| 15 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-api --to postgres.kapra-data.svc.cluster.local:5432` | `allowed` |
| 16 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --to daftar-api.kapra.svc.cluster.local:8080` | `blocked: no connection`: no egress for the web Pods |
| 17 | edit `kapra-policies.yaml`: add `allow-web-to-api-egress` (selects `app: daftar-web`, `Egress`, TCP 8080 to `app: daftar-api`) | |
| 18 | `kubectl --context kind-kc-c8 apply -f challenges/challenge-8-security/part-3-default-deny/kapra-policies.yaml` | `allow-web-to-api-egress created` |
| 19 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --to daftar-api.kapra.svc.cluster.local:8080` | `allowed` |
| 20 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/daftar-web --http daftar-api.kapra.svc.cluster.local:8080/items` | `allowed: HTTP 200`: web to api to Postgres |
| 21 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from kapra/intruder --to daftar-api.kapra.svc.cluster.local:8080` | `blocked: no connection` |
| 22 | `node challenges/challenge-8-security/part-3-default-deny/probe.mjs --from default/outsider --to postgres.kapra-data.svc.cluster.local:5432` | `blocked: no connection`: the database end refuses it |
| 23 | `kubectl get pods -n kapra` | the api Pod still `1/1 Running` |
| 24 | `node challenges/challenge-8-security/part-3-default-deny/run.mjs --record` | one line per probe with its goal, then `facts written: c8.p3` |
| 25 | `node toolkit/facts.js c8.p3` | your thirteen facts |
| 26 | `node --test challenges/challenge-8-security/part-3-default-deny/test.mjs` | passes |

`run.mjs` applies `kapra-data-policies.yaml` again but never applies your `kapra-policies.yaml`: it measures what is in the cluster, and `c8.p3.policies_match_file` says whether that is your file. If it is `false`, apply the file and run again. If `/items` gives 503 while the api probe to Postgres is `allowed`, run `kubectl --context kind-kc-c8 rollout restart deployment/daftar-api -n kapra` so the api connects again (`run.mjs` does this itself).

## The facts

`c8.p3.kube_dns_pods` (1 or more), `c8.p3.policies_kapra` (5 or more), `c8.p3.policies_match_file` (true), `c8.p3.intruder_dns`, `c8.p3.api_to_postgres`, `c8.p3.web_to_api` (`allowed`), `c8.p3.web_items_status` (200), `c8.p3.web_to_postgres`, `c8.p3.intruder_to_api`, `c8.p3.intruder_to_postgres`, `c8.p3.outsider_to_postgres` (`blocked`), `c8.p3.blocked_error` (the text of a blocked try: in the reference run it was `no answer in 3 s`, so kind's policy engine dropped the packets and did not refuse them) and `c8.p3.api_ready_after_deny` (true).

## Docker Desktop, WSL2 and Codespaces

> Policies are enforced the same way on all three paths, inside kind's node containers, and every probe runs inside the cluster: no published port, no `sudo`, no cloud-provider-kind. On a slow machine a probe started just after a policy changed may need more than three tries: if a probe that should be allowed says `blocked`, run it once more before you change a file, and note it in your log.

## What to commit, and cleanup

Your `kapra-policies.yaml`, `results.md` and `facts.json`. Then run the three tests once more, commit, and delete the cluster with `node toolkit/cluster.mjs delete kc-c8`, which deletes this cluster and nothing else. The `daftar-api:1.0.0` image stays on your laptop for later challenges.
