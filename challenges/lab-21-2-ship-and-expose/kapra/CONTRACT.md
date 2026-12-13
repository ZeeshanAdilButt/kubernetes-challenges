# The Kapra contract

All three parts run in the namespace `kapra`. The Postgres Deployment and the namespace are given; you write everything else, as `.yaml` files in this folder.

| Part | Deployment | Service | Settings |
|---|---|---|---|
| `postgres` | given in `postgres.yaml`, 1 replica, port named `postgres` (5432) | `postgres`, ClusterIP, port 5432 to `postgres` | `POSTGRES_PASSWORD` from the Secret `kapra-db`, key `password` |
| `daftar-api` | 2 replicas, then 3; image `daftar-api:1.0.0`; label `app: daftar-api`; port 8080 named `http` | `daftar-api`, ClusterIP, port 80 to `http` | `DB_URL=postgres://kapra@postgres:5432/kapra`, `DB_PASSWORD` from `kapra-db` |
| `daftar-web` | 2 replicas; image `daftar-web:1.0.0`; label `app: daftar-web`; port 8080 named `http` | `daftar-web`, LoadBalancer, port 80 to `http` | `API_URL=http://daftar-api` |

Rules:

- Only `daftar-web` may be reached from outside the cluster.
- The database password never sits in a file. Create the Secret by command, with a made-up value:
  `kubectl create secret generic kapra-db -n kapra --from-literal=password=fake-lab-password-21`
- Every object you write sets `namespace: kapra`.
- The folder is the truth: after you change a number, change it in the file and apply the folder, so `kubectl diff -f` on the folder prints nothing.
