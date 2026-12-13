# Lab 21.2: ship and expose a three-service app

The second shop needs Kapra on a cluster of its own, and nobody left you the manifests. This lab is the whole first half of the course in one hour: there are no steps to copy. You get a contract that says what must run, and a test that says when it does. Chapter 21.2 is the full text.

## The task

Kapra has three parts. `daftar-web` is the page visitors see, and it calls `daftar-api`. The api reads its products from Postgres. On the new cluster, all three run in the namespace `kapra`. Only the web page may be reached from outside the cluster. The database password must never sit in a file that goes to Git.

The contract is in `kapra/CONTRACT.md`. The Postgres Deployment (`kapra/postgres.yaml`) and the namespace with the toolkit's LimitRange (`kapra/namespace.yaml`) are given; you write everything else, as `.yaml` files next to them.

You are done when:

- the three Deployments run, with 1, 3 and 2 Pods, and each Service's EndpointSlice lists those Pods on the right port;
- `DB_URL` names the host `postgres` and holds no password, and `DB_PASSWORD` comes from the Secret `kapra-db`;
- `API_URL` calls the api by its Service name on port 80, and only `daftar-web` is a LoadBalancer;
- no file in your folder holds a Secret, and `kubectl diff -f` on the folder prints nothing;
- on your own cluster, the page answers 200 through its door, and `GET /items` on the api answers 200.

The ideas come from chapters 2.4 (`kubectl apply` as desired state), 3.3 (labels and selectors), 4.2 (Services, EndpointSlices and DNS), 4.3 (the Service types and cloud-provider-kind) and 5.3 (Secrets).

## What it uses

- Cluster `kc-c21`, one node, context `kind-kc-c21`. Every lab of module 21 deletes and creates it again. Every script runs the context guard first and stops on any other context.
- Images `daftar-api:1.0.0` and `daftar-web:1.0.0`, built from `apps/` and loaded into the cluster; `postgres:18.6-alpine`, pulled by the node.
- cloud-provider-kind v0.12.0 in a second terminal, for the door.

## Commands

| Step | Command |
|---|---|
| Is an old cluster there? | `kind get clusters` |
| Delete it (only if the list shows `kc-c21`) | `node toolkit/cluster.mjs delete kc-c21` |
| Create a clean cluster | `node toolkit/cluster.mjs create kc-c21` |
| Check the context | `kubectl config current-context` (must print `kind-kc-c21`) |
| Build the images | `docker build -t daftar-api:1.0.0 apps/daftar-api` and `docker build -t daftar-web:1.0.0 apps/daftar-web` |
| Load them | `kind load docker-image daftar-api:1.0.0 --name kc-c21` and `kind load docker-image daftar-web:1.0.0 --name kc-c21` |
| Let the node carry a load balancer | `kubectl --context kind-kc-c21 label node kc-c21-control-plane node.kubernetes.io/exclude-from-external-load-balancers-` |
| Start the clock | `node challenges/lab-21-2-ship-and-expose/start.mjs` |
| Build the door (second terminal, leave it running) | `sudo cloud-provider-kind` |
| Apply the namespace first | `kubectl --context kind-kc-c21 apply -f challenges/lab-21-2-ship-and-expose/kapra/namespace.yaml` |
| Create the Secret, with a made-up value | `kubectl --context kind-kc-c21 create secret generic kapra-db -n kapra --from-literal=password=fake-lab-password-21` |
| Apply the folder | `kubectl --context kind-kc-c21 apply -f challenges/lab-21-2-ship-and-expose/kapra/` |
| Read the endpoints | `kubectl get endpointslices -n kapra` |
| Compare the folder with the cluster | `kubectl diff -f challenges/lab-21-2-ship-and-expose/kapra/` |
| Read the door | `kubectl get service daftar-web -n kapra` |
| Check | `node --test challenges/lab-21-2-ship-and-expose/test.mjs` |
| Commit | `git add challenges/lab-21-2-ship-and-expose facts.json`, `git commit -m "Lab 21.2: ship and expose a three-service app"`, `git push` |

`start.mjs` writes the time you started (`l21.2.started_at`) to `facts.json`; `start.mjs --again` starts the clock again. `kubectl apply` reads a folder in the order of the file names, so apply `namespace.yaml` on its own first.

The test checks your files first, then the cluster: the Pods and EndpointSlices, the settings, `kubectl diff`, then real requests. It calls `GET /items` on the api through a port-forward, which proves that the api reached Postgres, and `GET /` on the page through the door, which proves that the page reached the api. When every check passes, it writes `l21.2.minutes` (on the first full pass only), `l21.2.items_status_code`, `l21.2.web_status_code`, `l21.2.api_endpoints_count`, `l21.2.diff_clean` and `l21.2.passed`. `node toolkit/facts.js l21.2` shows them. `node challenges/lab-21-2-ship-and-expose/run.mjs` measures the same numbers again at any time, without the checks.

To check only your files, with no cluster: `KC_STATIC_ONLY=1 node --test challenges/lab-21-2-ship-and-expose/test.mjs`.

## Where you run it

| Path | What is different |
|---|---|
| Docker Desktop (macOS, Windows) | The door's address is inside Docker Desktop's virtual machine. cloud-provider-kind maps a `localhost` port instead, and the test finds it (as in chapter 4.6). On Windows, run cloud-provider-kind in an administrator shell. |
| Linux, or Docker Engine in WSL2 | The door's address answers directly. Run `sudo cloud-provider-kind`. In WSL2, run every command inside WSL2. |
| GitHub Codespace | The same commands. Open a second terminal from the terminal panel for cloud-provider-kind. |

## If it does not work

| You see | Do this |
|---|---|
| `namespaces "kapra" not found` when you apply the folder | Apply `namespace.yaml` first, then the folder. |
| An EndpointSlice with no address | Compare the Service selector with `kubectl get pods -n kapra --show-labels`, and check that the Service is in `kapra`. |
| The api Pods wait in `CreateContainerConfigError` | The Secret `kapra-db` or its key `password` is missing. A Pod's containers do not start until its Secret exists. |
| `ImagePullBackOff` on a web or api Pod | The image is not in the cluster. Run the two `kind load docker-image` lines again. |
| EXTERNAL-IP of `daftar-web` stays `<pending>` | cloud-provider-kind is not running, or the node label is still there. |
| The page answers 502 | The web page could not get the items from the api. Check `API_URL`, then `GET /items` on the api. |
| `kubectl diff` shows `replicas` | You scaled by command. Change the number in the file and apply the folder. |

## Cleanup

Stop cloud-provider-kind with Ctrl+C. Keep the cluster for now: the next lab deletes it anyway. To remove it yourself: `node toolkit/cluster.mjs delete kc-c21`. It deletes that cluster and its context only.

The password in this lab is a made-up value for a throwaway kind cluster. Never put a real password in a file here.
