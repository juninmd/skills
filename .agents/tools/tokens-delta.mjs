// Markdown summary of how a change moves the always-loaded tier-1 token cost.
// Usage: node tokens-delta.mjs base.json head.json   (both from `tokens-report.mjs --json`)
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export function renderDelta(base, head) {
  const names = new Set([...Object.keys(base.skills), ...Object.keys(head.skills)]);
  const changes = [...names]
    .map((name) => ({ name, before: base.skills[name] ?? 0, after: head.skills[name] ?? 0 }))
    .filter((row) => row.before !== row.after)
    .sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before));
  const slack = head.budget - head.tier1Total;
  const sign = (n) => (n > 0 ? `+${n}` : String(n));
  const lines = [
    "### Tier-1 token delta",
    `Total ${base.tier1Total} → ${head.tier1Total} (${sign(head.tier1Total - base.tier1Total)}) of ${head.budget}; slack ${slack}${slack < 0 ? " (over budget)" : ""}.`,
  ];
  if (changes.length) {
    lines.push("", "| Skill | Before | After | Delta |", "|---|---:|---:|---:|");
    for (const row of changes.slice(0, 10)) {
      lines.push(`| \`${row.name}\` | ${row.before || "new"} | ${row.after || "removed"} | ${sign(row.after - row.before)} |`);
    }
  }
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [baseFile, headFile] = process.argv.slice(2);
  const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
  console.log(renderDelta(read(baseFile), read(headFile)));
}
