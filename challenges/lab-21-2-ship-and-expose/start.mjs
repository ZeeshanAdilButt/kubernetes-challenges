// Lab 21.2: start the clock.
//
//   node challenges/lab-21-2-ship-and-expose/start.mjs           writes l21.2.started_at once
//   node challenges/lab-21-2-ship-and-expose/start.mjs --again   starts the clock again
//
// Runs the context guard first (kind-kc-c21 only) and applies nothing.

import { guard } from "../../toolkit/kube.js";
import { LAB, MODULE, startLab } from "./run.mjs";

guard(MODULE);
const again = process.argv.includes("--again");
const { startedAt, written } = startLab({ again });
console.log(`${written ? "started" : "already started"} lab ${LAB} at ${startedAt}${written ? "" : " (start.mjs --again starts the clock again)"}`);
console.log("next: apply kapra/namespace.yaml, then create the Secret kapra-db");
