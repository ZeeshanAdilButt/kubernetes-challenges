# Challenge 17 part 3: certificates and a new user

Safar Tours' cluster stopped on a Sunday because every certificate kubeadm made ran out in the same minute, one year after the build. On your own control plane, reading the end dates, renewing and restarting are your jobs, and so is giving a new teammate her own identity instead of a copy of the admin's. In this part you renew the certificates, prove the control plane really restarted after it, and give Amina a one-day certificate and a team role.

About 35 minutes. Cluster `kc-c17` (one node), context `kind-kc-c17`. The renewal and the restart in the steps **change the control plane**: you move the static Pod files out and back, as the chapter shows. `run.mjs` only reads. Run these lines in bash: macOS, Linux, WSL2, Git Bash on Windows or a Codespace. You need `openssl` and `base64`.

## The idea

- `kubeadm certs check-expiration` lists every certificate kubeadm manages: each lasts one year, the three CAs ten.
- `kubeadm certs renew all` writes new files and nothing more. The API server reloads its own serving certificate from disk, but the scheduler and the controller manager read their client certificates only when they start, so they keep the old ones until their static Pods restart. `run.mjs` compares the start time of the three Pods with the time `apiserver.crt` was written.
- On kind, your laptop's kubeconfig is a copy of `admin.conf`: after the renewal, `kind export kubeconfig --name kc-c17` copies the new one.
- A new user is a private key that never leaves her machine, a CSR with `CN=amina` and `O=kapra-devs`, and a CertificateSigningRequest for the signer `kubernetes.io/kube-apiserver-client` with `usages: [client auth]`, approved by an admin. RBAC then decides what she may do; names in RBAC are case sensitive.
- `amina.key`, `amina.csr` and `amina.crt` are in the challenge's `.gitignore`, and the test fails if any `.key`, `.crt` or `.csr` file is tracked.

## Files

| File | What it is | You change it? |
|---|---|---|
| `amina-csr.yaml` | the CertificateSigningRequest `amina`, with two faults (signer and usages) | yes |
| `rbac.yaml` | Role `kapra-dev` and RoleBinding `kapra-dev` in `c17`, with two faults | yes |
| `fill-request.mjs` | puts the base64 of `amina.csr` into `spec.request` of `amina-csr.yaml`, keeping every other line | no |
| `findings.md` | five lines that end in `____` | yes, in your own words |
| `run.mjs` | reads the certificate dates, checks that the control plane started after the renewal, checks the request, Amina's identity and four `can-i` answers | no |
| `test.mjs` | checks your files, the facts, and that no key or certificate is tracked | no |

This part pulls nothing.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `P3=challenges/challenge-17-control-plane/part-3-certificates-and-a-new-user` | |
| 2 | `node --test $P3/test.mjs` | fails: the signer and usages, the Secrets rule, the user `Amina`, the blanks, no facts |
| 3 | `docker exec kc-c17-control-plane kubeadm certs check-expiration` | about 364 days per certificate, about 9 years per CA |
| 4 | `kubectl config view --raw --minify -o jsonpath="{.users[0].user.client-certificate-data}" \| base64 -d \| openssl x509 -noout -subject -enddate` | `CN = kubernetes-admin`, `O = kubeadm:cluster-admins` |
| 5 | `docker exec kc-c17-control-plane kubeadm certs renew all` | one `renewed` line per certificate and the reminder to restart |
| 6 | `docker exec kc-c17-control-plane sh -c "mkdir -p /etc/kubernetes/manifests-off && mv /etc/kubernetes/manifests/*.yaml /etc/kubernetes/manifests-off/ && sleep 20 && mv /etc/kubernetes/manifests-off/*.yaml /etc/kubernetes/manifests/"` | the restart; `kubectl` fails for about a minute |
| 7 | `kind export kubeconfig --name kc-c17` | your kubeconfig gets the renewed `admin.conf` |
| 8 | `kubectl get nodes` | repeat until it answers |
| 9 | `docker exec kc-c17-control-plane kubeadm certs check-expiration` | new end dates, a few minutes later than before |
| 10 | `openssl genrsa -out $P3/amina.key 3072` | Amina's private key (ignored by Git) |
| 11 | `openssl req -new -key $P3/amina.key -out $P3/amina.csr -subj "/CN=amina/O=kapra-devs"` | her request (in Git Bash, put `MSYS_NO_PATHCONV=1` before this line) |
| 12 | `node $P3/fill-request.mjs` | `fill-request: wrote the request ... into amina-csr.yaml` |
| 13 | `kubectl --context kind-kc-c17 apply -f $P3/amina-csr.yaml` | the starter does not end in `Approved,Issued` |
| 14 | `kubectl get csr amina` | if you applied the starter: `kubectl --context kind-kc-c17 delete csr amina`, then fix `signerName` and `usages`, keep `expirationSeconds: 86400` |
| 15 | `kubectl --context kind-kc-c17 apply -f $P3/amina-csr.yaml` | `certificatesigningrequest.certificates.k8s.io/amina created` |
| 16 | `kubectl --context kind-kc-c17 certificate approve amina` | `approved` |
| 17 | `kubectl get csr amina` | `Approved,Issued` |
| 18 | `kubectl get csr amina -o jsonpath="{.status.certificate}" \| base64 -d > $P3/amina.crt` | her certificate (ignored by Git) |
| 19 | `openssl x509 -in $P3/amina.crt -noout -subject -enddate` | `CN = amina`, `O = kapra-devs`, one day from now |
| 20 | `kubectl config set-credentials amina --client-key=$P3/amina.key --client-certificate=$P3/amina.crt --embed-certs=true` | `User "amina" set.` |
| 21 | `kubectl config set-context amina@kc-c17 --cluster=kind-kc-c17 --user=amina --namespace=c17` | `Context "amina@kc-c17" created.` The current context stays `kind-kc-c17`. |
| 22 | `kubectl --context amina@kc-c17 auth whoami` | `amina`, groups `kapra-devs` and `system:authenticated` |
| 23 | `kubectl --context amina@kc-c17 get pods` | Forbidden: she is known, with no rights yet |
| 24 | fix `rbac.yaml`: bind the group `kapra-devs`, take `secrets` out of the Role | |
| 25 | `kubectl --context kind-kc-c17 apply -f $P3/rbac.yaml` | if `apply` refuses the RoleBinding, run `kubectl --context kind-kc-c17 delete rolebinding kapra-dev -n c17` and apply again |
| 26 | `kubectl --context amina@kc-c17 get pods` | the daftar-api Pods |
| 27 | `kubectl --context amina@kc-c17 get secrets` | Forbidden |
| 28 | `kubectl auth can-i delete deployments -n c17 --as=amina --as-group=kapra-devs` | `yes` |
| 29 | `kubectl auth can-i get secrets -n c17 --as=amina --as-group=kapra-devs` | `no` |
| 30 | fill in `findings.md` | |
| 31 | `node $P3/run.mjs` | the summary lines, then `facts written: c17.p3` |
| 32 | `node toolkit/facts.js c17.p3` | your facts |
| 33 | `node --test $P3/test.mjs` | passes |
| 34 | `git add $P3/amina-csr.yaml $P3/rbac.yaml $P3/findings.md $P3/results.md facts.json` | check with `git status` that no `.key` or `.crt` file is staged |
| 35 | `git commit -m "Challenge 17 part 3: certificates and a new user"` | |

Never use `kubectl config use-context amina@kc-c17`: every script's guard needs `kind-kc-c17`. `run.mjs` stops with `apply and approve amina-csr.yaml first` when the request is missing.

## The facts

`c17.p3.apiserver_residual_days` (300 to 366), `c17.p3.ca_residual_years` (8 or more), `c17.p3.apiserver_renewed` and `c17.p3.restarted_after_renewal` (true), `c17.p3.csr_signer` (`kubernetes.io/kube-apiserver-client`), `c17.p3.csr_condition` (`Approved,Issued`; the API stores only `Approved`, and `run.mjs` adds `Issued` when the certificate exists, as `kubectl get csr` does), `c17.p3.amina_cert_hours` (about 24), `c17.p3.amina_user` (`amina`), `c17.p3.amina_groups`, `c17.p3.amina_can_delete_deployments` and `c17.p3.amina_can_list_pods` (true), `c17.p3.amina_can_get_secrets` and `c17.p3.amina_can_list_pods_in_default` (false).

## Docker Desktop, WSL2 and Codespaces

> The `docker exec` lines are the same everywhere. The `openssl` and `base64` lines need bash: on Windows use Git Bash or WSL2, and in Git Bash put `MSYS_NO_PATHCONV=1` before the `openssl req` line so `/CN=amina/O=kapra-devs` is not turned into a Windows path. On older macOS, write `base64 -D` for `base64 -d`. macOS's LibreSSL prints the subject as `subject= /O=kapra-devs/CN=amina`; the fields are the same.

## What to commit

`amina-csr.yaml`, `rbac.yaml`, `findings.md`, `results.md` and `facts.json`. Never `amina.key`, `amina.csr` or `amina.crt`. Keep the cluster and the context `amina@kc-c17` for part 4.
