// challenges/challenge-12-internals/common.mjs: what the four parts share.
// Node 24 ESM, no dependencies, no cluster access of its own.

import fs from "node:fs";

/** The guess in prediction.json, or null when it is missing or still null. */
export function readPrediction(file, key) {
  try {
    const v = JSON.parse(fs.readFileSync(file, "utf8"))[key];
    return v === undefined ? null : v;
  } catch {
    return null;
  }
}

/**
 * Writes (or replaces) one section of results.md in the shape the replay canvas uses:
 * command, output, note. Other sections are kept; the "Not recorded yet" line goes.
 */
export function writeResultsSection(file, { title, heading, command, lines, note }) {
  let text = "";
  try { text = fs.readFileSync(file, "utf8"); } catch { text = ""; }
  const sections = new Map();
  let current = null;
  for (const line of text.split("\n")) {
    const h = line.match(/^## (.+)$/);
    if (h) { current = h[1]; sections.set(current, []); continue; }
    if (current) sections.get(current).push(line);
  }
  sections.set(heading, [
    "",
    `Recorded on ${new Date().toISOString()}, context kind-kc-c12.`,
    "",
    `command: ${command}`,
    "output: |",
    ...lines.map((l) => `  ${l}`),
    `note: "${String(note).replace(/"/g, "'")}"`,
    "",
  ]);
  const out = [`# ${title}`, ""];
  for (const [h, body] of sections) out.push(`## ${h}`, ...body);
  fs.writeFileSync(file, `${out.join("\n").replace(/\n+$/, "")}\n`);
}

/** Collects printed lines so they can go to results.md too. */
export function printer() {
  const lines = [];
  const say = (l = "") => { console.log(l); lines.push(l); };
  return { lines, say };
}

/** The verb and status code of each -v=6 Response line whose url holds /deployments. */
export function responsePairs(stderr) {
  const out = [];
  for (const line of String(stderr).split("\n")) {
    if (!line.includes("/deployments")) continue;
    // kubectl 1.30 and later (structured): "Response" verb="GET" url="..." status="404 Not Found"
    let m = line.match(/Response.*?verb=["']?(\w+)["']?.*?status=["']?(\d{3})/);
    // older format: GET https://.../deployments/web 404 Not Found in 4 milliseconds
    if (!m) m = line.match(/\]\s+(GET|POST|PATCH|PUT|DELETE)\s+\S+\s+(\d{3})\b/);
    if (m) out.push(`${m[1]} ${m[2]}`);
  }
  return out;
}

/** Endpoint rules, DNAT targets, the first probability and the no-endpoints REJECT of c12/daftar-api. */
export function readRules(natText, allText = "") {
  const svc = natText.split("\n").filter((l) => l.startsWith("-A KUBE-SVC-") && l.includes("c12/daftar-api ->"));
  const dnat = natText.split("\n").filter((l) => l.startsWith("-A KUBE-SEP-") && l.includes("c12/daftar-api") && l.includes("-j DNAT"));
  const targets = dnat.map((l) => (l.match(/--to-destination (\S+)/) ?? [])[1]).filter(Boolean).sort();
  const probability = (svc[0]?.match(/--probability (\S+)/) ?? [])[1] ?? null;
  const reject = allText.split("\n").some((l) => l.includes("c12/daftar-api has no endpoints") && l.includes("-j REJECT"));
  return { endpointRules: svc.length, dnat: dnat.length, targets, probability, reject };
}
