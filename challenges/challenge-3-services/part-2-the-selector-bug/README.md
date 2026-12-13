# Challenge 3, part 2: the Service that finds nothing

A teammate tidied the api's Service "so it is clear which tier it is" (the story is made up; the bug is the most common one in this module). The file looks clean, `kubectl apply` succeeds, and every request to the api fails. This part proves why before you fix it.

## The idea

A Service sends traffic only to the Pods that carry every label of its selector. Collect the evidence first: the EndpointSlice, the Service's selector and the Pods' labels side by side. Then work out from the evidence what is wrong, before you read the section below the steps.

## Steps

Part 1 must be applied: `run.mjs` stops with "apply part 1 first" otherwise.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs` | Fails on purpose. |
| 2 | `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-2-the-selector-bug/api-service.yaml` | Replaces the api's Service with the teammate's version. |
| 3 | `node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs` | One request from a throwaway Pod fails; the first run's numbers are kept. |
| 4 | `kubectl get endpointslices -n kapra -l kubernetes.io/service-name=daftar-api` | No address: ENDPOINTS shows `<unset>`. |
| 5 | `kubectl get service daftar-api -n kapra -o wide` | The SELECTOR column shows the Service's labels. |
| 6 | `kubectl get pods -n kapra --show-labels` | No api Pod has `tier=backend`. |
| 7 | Fix the file and apply it again (`kubectl --context kind-kc-c3 apply -f` as in step 2) | Two addresses come back. |
| 8 | `node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs` | The request works. |
| 9 | `node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs` | Passes. |

`run.mjs` prints `endpoints: N`, `selector labels no Pod has: tier` (or `none`), and `request from a Pod in kapra: ok` or `failed: <the last line wget printed>`.

## After you have the evidence

The teammate added `tier: backend` to the selector. No api Pod has `tier=backend`, so the EndpointSlice has no addresses: the Service has a name and a cluster IP and sends traffic nowhere. An empty list means no selector, or a selector that no Pod fully matches. A list with `ready` false means a readiness problem, because a Pod that is not ready is still listed.

There are two fixes, and the test accepts both as long as every selector label is in the Pod template:

- remove `tier: backend` from the selector in `api-service.yaml` (the smaller change);
- or keep it and add `tier: backend` to the Pod template labels in `part-1-service-and-dns/api-deployment.yaml`, then apply that file. That changes the Pod template, so the Deployment rolls out new Pods. Leave the Deployment's own `spec.selector` as it is.

Say in your commit message which you chose and why.

## Facts

| Name | Goal |
|---|---|
| `c3.p2.first_endpoints_count` | first run only: 0 with the starter |
| `c3.p2.first_missing_labels` | first run only: `["tier"]` |
| `c3.p2.first_request_error` | first run only: what the failed request printed. Not judged: the documentation does not say whether such a request is refused or times out, so read yours |
| `c3.p2.endpoints_count` | latest run: 2 |
| `c3.p2.request_ok` | latest run: `true` |

The test checks the file without a cluster (every selector label in part 1's Pod template, port 80, `targetPort` `http` or 8080), then the latest facts.

## Safety

`run.mjs` starts with the context guard for `kind-kc-c3`, applies only `api-service.yaml`, and deletes the throwaway Pod it starts.

## What is different on Docker Desktop, WSL2 and Codespaces

The request runs from a Pod inside the cluster, so it works the same on Docker Desktop, WSL2, Linux and in a Codespace: nothing here needs an address from your laptop.
