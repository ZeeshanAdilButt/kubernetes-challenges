// run.mjs: challenge 5 part 1, the naive rollout under load.
//   node challenges/challenge-5-rollouts/part-1-naive-rollout/run.mjs
// Applies service.yaml and deployment.yaml, then three trials: steady load through the
// LoadBalancer Service while `kubectl set env deployment/daftar-api VERSION=1.0.N` rolls out.
// Writes the c5.p1 facts (medians of the three trials) and rewrites results.md.
// The measuring code is in ../trials.mjs, shared by parts 1 to 3.

import { guard, GuardError } from "../../../toolkit/kube.js";
import { runTrials } from "../trials.mjs";

guard(5);

try {
  await runTrials({ part: 1, dir: new URL(".", import.meta.url) });
} catch (err) {
  if (err instanceof GuardError) throw err;
  console.error(`run.mjs: ${err.message}`);
  process.exitCode = 1;
}
