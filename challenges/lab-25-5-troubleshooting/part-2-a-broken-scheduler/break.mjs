// Lab 25.5 part 2: break the scheduler and start the 15 minute clock.
//
//   node challenges/lab-25-5-troubleshooting/part-2-a-broken-scheduler/break.mjs
//
// The context guard first (kind-kc-c25 only); docker exec only into kc-c25-control-plane.
// Saves the scheduler's static Pod file to .scheduler-backup.yaml (in .gitignore), changes its
// --kubeconfig flag to a file that does not exist, waits until the kube-scheduler Pod is not
// Ready, creates the Deployment canary in shop, and writes .started. If anything fails after the
// file changed, it puts the saved file back. reset.mjs puts it back for a learner who is stuck.

import fs from "node:fs";
import path from "node:path";
import { dockerExec, guard, kubectl, kubectlRun, waitFor } from "../../../toolkit/kube.js";
import { LIMITS, MODULE, NODE, PART2, startClock } from "../run.mjs";

export const MANIFEST = "/etc/kubernetes/manifests/kube-scheduler.yaml";
export const BACKUP = path.join(PART2, ".scheduler-backup.yaml");
export const GOOD = "--kubeconfig=/etc/kubernetes/scheduler.conf";
export const BAD = "--kubeconfig=/etc/kubernetes/scheduler-old.conf";

guard(MODULE);
const current = dockerExec(NODE, ["cat", MANIFEST]).stdout;
if (!current.includes(GOOD)) {
  console.log(`${MANIFEST} does not hold ${GOOD}: run reset.mjs, or create the cluster again`);
  process.exit(1);
}
fs.writeFileSync(BACKUP, current);
fs.rmSync(path.join(PART2, ".reset-used"), { force: true });
console.log("saved the scheduler's static Pod file to .scheduler-backup.yaml");
try {
  dockerExec(NODE, ["sed", "-i", `s#${GOOD}#${BAD}#`, MANIFEST]);
  await waitFor(() => {
    const r = kubectlRun(["get", "pod", `kube-scheduler-${NODE}`, "-n", "kube-system", "-o", "json"]);
    if (r.code !== 0) return true;
    return !(JSON.parse(r.stdout).status?.conditions ?? []).some((c) => c.type === "Ready" && c.status === "True");
  }, 120000, { intervalMs: 2000, message: "the scheduler stayed Ready for 120 s" });
} catch (err) {
  dockerExec(NODE, ["sh", "-c", `cat > ${MANIFEST}`], { input: current });
  console.log(`could not break the scheduler (${err.message}); the original file is back`);
  process.exit(1);
}
kubectl(["apply", "-f", "-"], {
  input: JSON.stringify({
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: { name: "canary", namespace: "shop", labels: { app: "canary", "kc.lab": "25-5" } },
    spec: {
      replicas: 1,
      selector: { matchLabels: { app: "canary" } },
      template: {
        metadata: { labels: { app: "canary", "kc.lab": "25-5" } },
        spec: {
          containers: [{
            name: "canary",
            image: "busybox:1.36",
            command: ["sleep", "86400"],
            resources: { requests: { cpu: "10m", memory: "16Mi" }, limits: { cpu: "100m", memory: "32Mi" } },
          }],
        },
      },
    },
  }),
});
const now = startClock(PART2);
console.log(`clock started: ${now}. New Pods stay Pending and have no events at all. You have ${LIMITS[2]} minutes.`);
