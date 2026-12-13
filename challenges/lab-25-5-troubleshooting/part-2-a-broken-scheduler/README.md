# Lab 25.5 part 2: a broken scheduler

After you fix the five faults, new Pods stay Pending again, and this time they have no events at all (chapters 13.2, 17.2). You have **15 minutes**. Nothing in the namespace is wrong: something that places Pods has stopped. This part runs on your own cluster only, because the desktop app's cluster runs its control plane as processes, not as static Pods.

**Done when:** the `kube-scheduler-kc-c25-control-plane` Pod in `kube-system` is Ready again, its static Pod file names `--kubeconfig=/etc/kubernetes/scheduler.conf` and nothing else, the Deployment `canary` in `shop` has its Pod, and part 1's `evidence.md` has a `fault 6:` line that names the cause.

## What it uses

- `break.mjs` saves the scheduler's file `/etc/kubernetes/manifests/kube-scheduler.yaml` from `kc-c25-control-plane` to `.scheduler-backup.yaml` (in `.gitignore`), changes one flag in it inside the node, waits until the scheduler is down, creates `canary` and starts the clock. It touches only `kc-c25-control-plane`.
- `reset.mjs` puts the saved file back if you are stuck; the test then says `restored by reset.mjs` and `finish.mjs` records no time.
- The kubelet scans `/etc/kubernetes/manifests` and restarts a static Pod when its file changes.

## Commands

These find the evidence; the fix is yours.

```bash
node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/break.mjs
kubectl get pods -n kube-system -l component=kube-scheduler
docker exec kc-c25-control-plane crictl ps -a --name kube-scheduler
docker exec kc-c25-control-plane sh -c 'crictl logs $(crictl ps -a --name kube-scheduler -q | head -1) 2>&1 | tail -5'
docker cp kc-c25-control-plane:/etc/kubernetes/manifests/kube-scheduler.yaml ./kube-scheduler.yaml
```

When you have changed the file, copy it back the same way with `docker cp`, add the `fault 6:` line to part 1's evidence file, and test:

```bash
node --test challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/test.mjs
node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/finish.mjs
```

If you are stuck: `node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/reset.mjs`.

## If it does not work

| What you see | Likely cause | What to do |
|---|---|---|
| The scheduler Pod is back but Pods are still Pending | The kubelet has not restarted it yet, or the file still has the wrong path | Wait 20 seconds, then read the container log again |
| `kubectl get pods -n kube-system` shows no scheduler Pod at all | The kubelet removed the mirror Pod while the container fails | Read the container with `crictl ps -a` inside the node, as above |
