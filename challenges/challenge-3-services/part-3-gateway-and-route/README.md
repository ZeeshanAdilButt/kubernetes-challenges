# Challenge 3, part 3: one door, a Gateway and an HTTPRoute

Inside the cluster the api now has a name. From your laptop it has nothing. This part opens one door with a Gateway and an HTTPRoute and calls the api from outside. The two files were copied by a teammate from a tutorial, and each has one fault that fails in its own way.

## The idea

A Gateway is a door with an address, built by the controller of its GatewayClass. An HTTPRoute attaches to a Gateway and sends matching requests to a Service. Here the controller is cloud-provider-kind v0.12.0, which runs on your laptop, outside every cluster.

Each file has one fault, and each fails in its own way. Read the status that kubectl shows at each step, and name the fault before you read the section below the facts.

When it starts, cloud-provider-kind v0.12.0 installs the standard Gateway API CRDs if they are missing (those of Gateway API v1.6.1) and makes the GatewayClass `cloud-provider-kind`. Do not apply the v1.7.0 install file on this cluster first: it adds a check that refuses older CRDs, which by our reading of both files would stop cloud-provider-kind from starting. Every field you write here is the same in both versions.

## The host tool

Download cloud-provider-kind v0.12.0 from its GitHub release page (files for macOS, Linux and Windows on amd64 and arm64), or run `go install sigs.k8s.io/cloud-provider-kind@v0.12.0`. It pulls an Envoy image the first time it builds a door; `cloud-provider-kind list-images` prints which. Sizes are measured in the reference run. No script starts it: you run it in a second terminal and stop it with Ctrl+C when you finish. It only acts on kind clusters, and there on LoadBalancer Services, Gateways and Ingresses.

## Steps

Parts 1 and 2 must be done (the api Service with 2 endpoints). On a one-node cluster the Pods run on the control-plane node, which carries a label that keeps load balancers away: remove it, then start cloud-provider-kind.

```bash
kubectl --context kind-kc-c3 label node kc-c3-control-plane node.kubernetes.io/exclude-from-external-load-balancers-
sudo cloud-provider-kind
```

On Windows, open PowerShell with Run as administrator and run the downloaded `cloud-provider-kind` program, without `sudo`, instead of the second line. Leave it running.

| # | Command | What happens |
|---|---|---|
| 1 | `node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs` | Fails on purpose. |
| 2 | `kubectl get crd gateways.gateway.networking.k8s.io httproutes.gateway.networking.k8s.io` | Both CRDs exist. |
| 3 | `kubectl get gatewayclass` | `cloud-provider-kind`, ACCEPTED `True`. |
| 4 | `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/gateway.yaml` and `kubectl --context kind-kc-c3 apply -f challenges/challenge-3-services/part-3-gateway-and-route/route.yaml` | A Gateway and an HTTPRoute. |
| 5 | `kubectl get gateway -n kapra` | PROGRAMMED stays `Unknown`. Fix the class, apply again: `True` with an address. |
| 6 | `kubectl describe httproute api-route -n kapra` | `ResolvedRefs` `False`, `BackendNotFound`. |
| 7 | `curl -s -o /dev/null -w '%{http_code}' http://ADDRESS/` | `500` before the backend fix. Then fix the name and apply again. |
| 8 | Call the Gateway from your laptop, as below | JSON from `daftar-api`. |
| 9 | `node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs` | Measures and writes the `c3.p3` facts. |
| 10 | `node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs` | Passes. |

Step 8 depends on where Docker runs:

```bash
curl http://ADDRESS/                                                   # Linux, WSL2, Codespaces
docker ps --filter name=kindccm-gw --format '{{.Names}} {{.Ports}}'    # Docker Desktop
curl http://localhost:PORT/                                            # Docker Desktop
```

`run.mjs` checks the node label and the GatewayClass, reads the CRDs' bundle version, applies your two files, waits up to 60 s for `Programmed`, reads the route's `Accepted` and `ResolvedRefs`, finds a URL that answers (the address first, then the `localhost` port), sends `GET /` once and 20 more times and counts the api Pods that answered. Last, it adds a second route `probe-missing-backend` to a Service that does not exist, records the status of one request to it, and deletes that route.

## After you have the evidence

- `gateway.yaml` uses `gatewayClassName: example`, a placeholder from the Gateway API guide. No controller handles it, so nobody builds the door and PROGRAMMED stays `Unknown`. Use the class `kubectl get gatewayclass` lists.
- `route.yaml` sends `/` to `daftar-api-svc` port 80. The Service is called `daftar-api`, so the route has `ResolvedRefs` `False` with the reason `BackendNotFound`, and the Gateway answers that rule with a 500. Fix the name and keep port 80, the Service's port.

## Facts

| Name | Goal |
|---|---|
| `c3.p3.gateway_api_bundle_version` | recorded (expected `v1.6.1` with cloud-provider-kind v0.12.0) |
| `c3.p3.gateway_programmed` | `true` |
| `c3.p3.route_accepted` | `true` |
| `c3.p3.route_resolved_refs` | `true` |
| `c3.p3.url_kind` | `address` or `localhost` |
| `c3.p3.root_status_code` | 200 |
| `c3.p3.root_app_name` | `daftar-api` |
| `c3.p3.distinct_pods_count` | 1 or 2, not judged |
| `c3.p3.missing_backend_status_code` | 500 |

The test checks the files without a cluster (the class, a listener on HTTP port 80, a `parentRefs` entry naming the Gateway, the backend `daftar-api` port 80), then the facts.

## What is different on Docker Desktop, WSL2 and Codespaces

| Where | What changes |
|---|---|
| Docker Desktop (macOS, Windows) | The Gateway's address is inside Docker's virtual machine and cannot be reached from your laptop. cloud-provider-kind maps a port on `localhost` for each door: `docker ps --filter name=kindccm-gw` shows it, and `run.mjs` finds it. Run it with `sudo` on macOS and from an administrator shell on Windows. |
| WSL2 | Run `sudo cloud-provider-kind` inside WSL2 and call the ADDRESS from the WSL2 terminal. Its README recommends WSL2's default NAT network mode with Docker Desktop. |
| Linux | The address is on a local Docker network and works from the host. Run it with `sudo`. |
| Codespace | Treat it as Linux: `sudo cloud-provider-kind` in a second terminal, `curl` from a terminal in the codespace. A browser on your own laptop is outside the codespace. |

## Clean up and commit

Run each part's script once more so the facts come from your final files, run the three tests, and commit:

```bash
node challenges/challenge-3-services/part-1-service-and-dns/run.mjs
node challenges/challenge-3-services/part-2-the-selector-bug/run.mjs
node challenges/challenge-3-services/part-3-gateway-and-route/run.mjs
node --test challenges/challenge-3-services/part-1-service-and-dns/test.mjs
node --test challenges/challenge-3-services/part-2-the-selector-bug/test.mjs
node --test challenges/challenge-3-services/part-3-gateway-and-route/test.mjs
git add challenges/challenge-3-services facts.json
git commit -m "Challenge 3: Services, DNS, the selector bug and a Gateway"
git push
```

Then stop cloud-provider-kind with Ctrl+C and delete the cluster with `node toolkit/cluster.mjs delete kc-c3`. Run `docker ps --filter name=kindccm`: with no other kind cluster it lists nothing. A container left from this challenge is removed by its full name with `docker rm -f`. The toolkit never removes `kindccm` containers itself, because cloud-provider-kind serves every kind cluster on the machine.
