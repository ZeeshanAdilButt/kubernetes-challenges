# The contract: one app, two environments

One base holds the Deployment `daftar-api` and its Service once, with no namespace, and generates the ConfigMap `daftar-config` with `LOG_LEVEL=info` and a `config.json`. Each environment is an overlay of that base.

| | dev | prod |
|---|---|---|
| Namespace | `daftar-dev` | `daftar-prod` |
| Replicas | 1 | 3 |
| `LOG_LEVEL` | `debug` | `warn` |
| `config.json` | `pageSize` 5 | `pageSize` 50, then 40 |
| Image | `daftar-api:1.0.0`, from the base | the same, from the base |
| `DB_PASSWORD` | from `db.env`, which Git ignores | from `db.env`, with a new value |

Rules:

- The folders `dev/` and `prod/` are the copies as they run today. Read them, then remove them with `git rm -r dev prod` once the overlays run.
- The Deployment selector stays `app: daftar-api`: a selector cannot change after the Deployment exists.
- No overlay holds a copy of the Deployment; an overlay changes only what differs.
- No Secret manifest in a tracked file. The value committed in `prod/secret.yaml` is in Git history for good, so prod gets a new made-up value.
- The folder is the truth: change a setting in its file and apply the overlay, so `kubectl diff -k` on each overlay prints nothing.
