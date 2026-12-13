// Lab 21.3: start the clock and apply the two copies as they run today.
//
//   node challenges/lab-21-3-two-environments/start.mjs           writes l21.3.started_at once
//   node challenges/lab-21-3-two-environments/start.mjs --again   starts the clock again
//
// Runs the context guard first (kind-kc-c21 only). While dev/ and prod/ are in the folder, it
// applies both namespaces, creates the Secret daftar-db in daftar-dev by command (a made-up
// value, as the copies expect), applies dev/ and prod/ and waits for both rollouts (120 s).
// Once the copies are gone, it applies nothing.

import { guard } from "../../toolkit/kube.js";
import { LAB, MODULE, applyCopies, startLab } from "./run.mjs";

guard(MODULE);
const again = process.argv.includes("--again");
const { startedAt, written } = startLab({ again });
console.log(`${written ? "started" : "already started"} lab ${LAB} at ${startedAt}${written ? "" : " (start.mjs --again starts the clock again)"}`);
if (await applyCopies()) {
  console.log("both copies run as they are today: dev from dev/, prod from prod/");
  console.log("next: diff -r dev prod, then build one base and two overlays");
} else {
  console.log("dev/ and prod/ are gone, so nothing was applied: your overlays are what runs now");
}
