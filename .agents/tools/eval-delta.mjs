// Gate on what the plugin adds, not only on its score.
//
// `claude plugin eval --ablation with-without` runs every case with and without
// the plugin and reports Δ (with minus without), but Δ never changes its exit
// code. This reads the result document and fails when the plugin makes a case
// worse; a Δ of zero is a warning, because the model already solves that case
// alone and the skill text is cost without lift.
//
// Cases whose name contains "off-target" are unrelated work: no skill should
// load, and the plugin must not lower their score.
//
//   node .agents/tools/eval-delta.mjs results.json [--summary <markdown path>]

import fs from "node:fs";

export const OFF_TARGET = /off-target/;

export function assess(doc) {
  const rows = [];
  const failures = [];
  const warnings = [];
  if (doc?.partial) warnings.push(`partial run (${doc.partialReason ?? "unknown reason"}): scores are not comparable`);
  for (const item of doc?.cases ?? []) {
    const name = String(item.name);
    const score = item.aggregates?.score;
    const delta = item.aggregates?.delta;
    const offTarget = OFF_TARGET.test(name);
    rows.push({ name, score, delta, offTarget });
    if (typeof delta !== "number") {
      warnings.push(`${name}: no baseline arm, so no Δ`);
    } else if (delta < 0) {
      failures.push(`${name}: the plugin lowers the score by ${Math.abs(delta).toFixed(2)}`);
    } else if (delta === 0 && !offTarget) {
      warnings.push(`${name}: Δ 0, the model solves it without the plugin`);
    }
  }
  return { rows, failures, warnings };
}

export function markdown({ rows, failures, warnings }) {
  const fmt = (value) => (typeof value === "number" ? value.toFixed(2) : "n/a");
  const lines = ["| Case | With | Δ | Kind |", "|---|---|---|---|"];
  for (const row of rows) lines.push(`| ${row.name} | ${fmt(row.score)} | ${fmt(row.delta)} | ${row.offTarget ? "off-target" : "on-target"} |`);
  for (const message of failures) lines.push("", `FAIL: ${message}`);
  for (const message of warnings) lines.push("", `WARN: ${message}`);
  return lines.join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, flag, summaryPath] = process.argv.slice(2);
  if (!file) {
    console.error("usage: node .agents/tools/eval-delta.mjs results.json [--summary <path>]");
    process.exit(2);
  }
  const result = assess(JSON.parse(fs.readFileSync(file, "utf8")));
  const report = markdown(result);
  console.log(report);
  if (flag === "--summary" && summaryPath) fs.appendFileSync(summaryPath, `${report}\n`);
  process.exit(result.failures.length ? 1 : 0);
}
