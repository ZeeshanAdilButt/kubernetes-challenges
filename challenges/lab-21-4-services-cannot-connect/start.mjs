// Lab 21.4: start the clock and apply Kapra as the team left it after the busy week.
//
//   node challenges/lab-21-4-services-cannot-connect/start.mjs           writes l21.4.started_at once
//   node challenges/lab-21-4-services-cannot-connect/start.mjs --again   starts the clock again
//
// Runs the context guard first (kind-kc-c21 only). Applies kapra/namespaces.yaml, creates the
// Secret kapra-db (key password, a made-up value) in kapra and kapra-data by command, applies
// postgres.yaml, api.yaml and web.yaml, applies web-service.yaml with -n default (while the file
// names no namespace), and waits for the three rollouts (120 s).

import { guard } from "../../toolkit/kube.js";
import { LAB, MODULE, applyBroken, startLab } from "./run.mjs";

guard(MODULE);
const again = process.argv.includes("--again");
const { startedAt, written } = startLab({ again });
console.log(`${written ? "started" : "already started"} lab ${LAB} at ${startedAt}${written ? "" : " (start.mjs --again starts the clock again)"}`);
await applyBroken();
console.log("the shop is running, and the page does not load");
console.log("next: start cloud-provider-kind in a second terminal, then collect evidence from the door inward");
