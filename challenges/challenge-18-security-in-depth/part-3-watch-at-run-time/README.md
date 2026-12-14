# Challenge 18 part 3: watch at run time

A scan and an admission policy judge a container before it starts. Once it runs, who would notice if it did something odd (chapter 18.1)? Here you prove, from inside a container, which kernel filters it runs under, and, if your kernel allows it, watch Falco raise an alert for a shell.

## The idea

- **seccomp** restricts the system calls a process can make. `seccompProfile: { type: RuntimeDefault }` attaches the runtime's default filter. The kernel shows the mode in `/proc/1/status`: `Seccomp: 0` means no filter, `Seccomp: 2` a filter.
- **AppArmor** limits which files and capabilities a program may use. It must be enabled in the node's kernel (`/sys/module/apparmor/parameters/enabled`). A Pod that asks for `appArmorProfile: { type: RuntimeDefault }` by name meets two checks. The kubelet checks the kernel and refuses the Pod where AppArmor is off (`not-admitted`). The container runtime, containerd, then has to apply the profile. Inside a kind node it cannot: the node image sets the variable `container`, so containerd reports `apparmor is not supported` and the container does not start (`admitted-but-runtime-refused`). So on kind you do not see `(enforce)`. That result needs a real node, such as the virtual machine in the Kubernetes AppArmor tutorial. This follows the containerd and kind source code, and your run records what your machine really does.
- **Falco** watches system calls and raises alerts, such as a shell spawned in a container with an attached terminal. It is optional here: its probe needs a kernel 5.8 or newer for `modern_ebpf`.
- **The kernel under kind.** A kind node is a container, so seccomp, AppArmor and Falco all meet the kernel of your Docker host.

A running Pod's security context cannot be updated: after a change, delete the Pod and apply it again.

## Steps

| Step | Command | What you should see |
|---|---|---|
| 1 | `P3=challenges/challenge-18-security-in-depth/part-3-watch-at-run-time` | nothing |
| 2 | `node --test $P3/test.mjs` | fails: `Unconfined`, blanks, no facts |
| 3 | `kubectl --context kind-kc-c18 apply -f $P3/hardened.yaml` | `pod/runtime-check created` |
| 4 | `kubectl wait --for=condition=Ready pod/runtime-check -n c18 --timeout=60s` | `condition met` |
| 5 | `kubectl exec -n c18 runtime-check -- grep "^Seccomp:" /proc/1/status` | `Seccomp: 0` |
| 6 | set `RuntimeDefault` in `hardened.yaml` | |
| 7 | `kubectl --context kind-kc-c18 delete pod runtime-check -n c18` | deleted |
| 8 | `kubectl --context kind-kc-c18 apply -f $P3/hardened.yaml` | created |
| 9 | `kubectl wait --for=condition=Ready pod/runtime-check -n c18 --timeout=60s` | `condition met` |
| 10 | `kubectl exec -n c18 runtime-check -- grep "^Seccomp:" /proc/1/status` | `Seccomp: 2` |
| 11 | `docker exec kc-c18-control-plane cat /sys/module/apparmor/parameters/enabled` | `Y`, `N`, or no such file |
| 12 | `kubectl --context kind-kc-c18 apply -f $P3/apparmor-check.yaml` | `pod/apparmor-check created` |
| 13 | `kubectl get pod apparmor-check -n c18` | refused by the kubelet (no AppArmor in the kernel), or `CreateContainerError` (AppArmor in the kernel, but not inside the kind node) |
| 14 | `kubectl describe pod apparmor-check -n c18` | the reason: `Cannot enforce AppArmor`, or `apparmor is not supported` |
| 15 | only if it somehow runs: `kubectl exec -n c18 apparmor-check -- cat /proc/1/attr/current` | a profile name ending in `(enforce)`; expect this on a real node, not on kind |
| 16 | `node $P3/run.mjs` | seccomp mode, AppArmor on the node, the apparmor-check outcome, the kernel |
| 17 | `docker exec kc-c18-control-plane uname -r` | the kernel version |
| 18a | either: `node $P3/run.mjs --falco-skip` | `Falco: skipped` |
| 18b | or: `node $P3/run.mjs --falco-install` | waits up to 300 s; ready: `now run: kubectl exec -it -n c18 runtime-check -- sh, type exit, then run --falco-check`; not ready: the error, and Falco uninstalled |
| 18c | `kubectl exec -it -n c18 runtime-check -- sh` | a shell; type `exit` |
| 18d | `node $P3/run.mjs --falco-check` | the alert line, `without a terminal: no alert`, `Falco uninstalled` |
| 19 | write `findings.md` | six answers in your own words |
| 20 | `node toolkit/facts.js c18.p3` | the `c18.p3` facts |
| 21 | `node --test $P3/test.mjs` | passes |
| 22 | `git add $P3/hardened.yaml $P3/findings.md facts.json` | nothing |
| 23 | `git commit -m "Challenge 18 part 3: seccomp, AppArmor and Falco"` | one commit |

Run either 18a, or 18b to 18d. `--falco-install` adds the chart repository `falcosecurity`, installs chart 9.2.2 with `driver.kind=modern_ebpf` and `tty=true`, and waits for the DaemonSet. Every path that installed Falco and did not leave it ready runs `helm uninstall falco --namespace falco`; `--falco-check` always uninstalls.

The facts: `c18.p3.seccomp_mode`, `c18.p3.seccomp_profile_type`, `c18.p3.apparmor_enabled`, `c18.p3.apparmor_outcome` (`not-admitted`, `admitted-but-runtime-refused`, `enforced` or `other`), `c18.p3.apparmor_detail`, `c18.p3.kernel`, `c18.p3.kernel_at_least_5_8`, and `c18.p3.falco_tried`, `c18.p3.falco_ready`, `c18.p3.falco_alert_seen`, `c18.p3.falco_error`, `c18.p3.falco_alert`, `c18.p3.alert_without_tty`, `c18.p3.falco_uninstalled`. Any AppArmor or Falco outcome passes as long as it is recorded and explained in `findings.md`.

## What this part pulls

Nothing for seccomp and AppArmor (`daftar-api:1.0.0` is already loaded). The optional Falco step pulls the Falco chart and its images. The Falco images are large, so try Falco only on a good connection.

> **Docker Desktop, WSL2 and Codespaces: the kernel under kind**
> - **Docker Desktop:** the kernel is that of Docker Desktop's Linux virtual machine.
> - **WSL2:** the WSL kernel. Run everything inside WSL2.
> - **Linux:** your own kernel. The Falco probe loads into it: run `helm --kube-context kind-kc-c18 uninstall falco --namespace falco` if a script stopped before it could.
> - **Codespaces:** the codespace's machine.
>
> That is why your AppArmor and Falco results may differ from a classmate's, and both outcomes are accepted. A reference run on a GitHub Actions runner showed `Y` in step 11 and still a refusal by the kubelet: `Cannot enforce AppArmor: AppArmor is not enabled on the host`. So read `not-admitted` as "AppArmor was not enforced here", not as proof that the host kernel has no AppArmor. Helm v4.3.2 is needed for the Falco step.
