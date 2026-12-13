// Starter, wrong on purpose. Replace it with your reconcileBackup from chapter 16.4.
// Keep the word export in front of function reconcileBackup.
export function reconcileBackup(backup, jobs) {
  const meta = backup.metadata;
  const name = meta.name + "-g" + meta.generation;
  return {
    create: [{
      apiVersion: "batch/v1",
      kind: "Job",
      metadata: { name: name, namespace: meta.namespace, labels: { "kapra.example/backup": meta.name } },
      spec: {
        backoffLimit: backup.spec.retries || 2,
        template: { spec: { restartPolicy: "Never", containers: [{ name: "backup", image: "daftar-api:1.0.0", command: ["sh", "-c", "echo backing up $DATABASE; sleep 5; echo done"], env: [{ name: "DATABASE", value: backup.spec.database }] }] } }
      }
    }],
    delete: [],
    status: { phase: "Pending", jobName: name, observedGeneration: meta.generation }
  };
}
