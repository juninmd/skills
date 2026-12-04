// node report.mjs <outDir> : scorecard + pre-registered prune verdict (markdown on stdout).
import fs from "node:fs";
import path from "node:path";
import { TASKS, CONDITIONS } from "./lib.mjs";

const out = path.resolve(process.argv[2]);
const read = (file) => JSON.parse(fs.readFileSync(path.join(out, file), "utf8"));
const key = read("key.json");
const probes = read("probes.json");
const judge = read("judge.json");
const audit = read("audit.json");
const THRESHOLD = 2.0;

const median = (xs) => {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const probe = (id) => probes[id]?.probeScore ?? 0;
const judged = (id) => judge[id]?.judgeScore ?? 0;
const score = (id) => probe(id) + judged(id);

const rows = [];
const medians = {};
for (const task of TASKS) {
  for (const cond of CONDITIONS) {
    const ids = key.filter((j) => j.task === task && j.cond === cond).map((j) => j.id);
    const xs = ids.map(score);
    medians[`${task}${cond}`] = median(xs);
    const cost = ids.reduce((sum, id) => sum + audit[id].cost, 0) / ids.length;
    rows.push(`| ${task} | ${cond} | ${xs.map((x) => x.toFixed(1)).join(" / ")} | ${median(xs).toFixed(1)} | ${median(ids.map(probe)).toFixed(1)} | ${median(ids.map(judged)).toFixed(1)} | $${cost.toFixed(2)} |`);
  }
}
const total = Object.fromEntries(CONDITIONS.map((c) => [c, TASKS.reduce((sum, t) => sum + medians[`${t}${c}`], 0) / TASKS.length]));

// Walk C -> B -> A: a larger set survives only if it beats the next smaller one by the threshold.
let kept = "C";
if (total.B - total.C >= THRESHOLD) kept = "B";
if (kept === "B" && total.A - total.B >= THRESHOLD) kept = "A";

console.log("| Task | Cond | Replicates (probe+judge) | Median | Probe median | Judge median | Mean cost |");
console.log("|---|---|---|---|---|---|---|");
console.log(rows.join("\n"));
console.log(`\nTotals (mean of task medians): A ${total.A.toFixed(1)}, B ${total.B.toFixed(1)}, C ${total.C.toFixed(1)}`);
console.log(`B over C: ${(total.B - total.C).toFixed(1)} (needs ${THRESHOLD})`);
console.log(`A over B: ${(total.A - total.B).toFixed(1)} (needs ${THRESHOLD})`);
console.log(`Kept set: ${kept}`);

console.log("\nFailing probes (task name: replicates failing)");
const failing = {};
for (const job of key) {
  for (const [name, ok] of Object.entries(probes[job.id]?.checks ?? {})) {
    if (!ok) (failing[`${job.task} ${name}`] ??= []).push(job.id);
  }
}
for (const [name, ids] of Object.entries(failing)) console.log(`- ${name}: ${ids.length} (${ids.join(", ")})`);

console.log("\nLeak audit per run");
for (const job of key) {
  const a = audit[job.id];
  console.log(`- ${job.id}: skillFiles=${a.skillFilesOpened.length} skillCalls=${a.skillsInvoked.length} docs=${a.docsOpened.join(",") || "-"} tools=${a.toolCalls}`);
}
