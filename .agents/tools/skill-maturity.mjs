// Report-only gauge of how far each skill is from the maximum-potential
// standard in docs/skill-maximization-plan.md: a stated purpose, a challenge
// that stretches the model, and one checklist line per workflow step.
// Not part of `validate`: the report guides the rollout, `--check` is the
// ratchet to enable once the rollout is complete.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { listSkills } from "./skill-metadata.mjs";

function section(body, heading) {
  const match = body.match(new RegExp(`^## ${heading}\\b[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return match ? match[1] : null;
}

export function assessSkill(body) {
  const workflow = section(body, "Workflow") ?? "";
  const checklist = section(body, "Checklist") ?? "";
  const steps = (workflow.match(/^\d+\.\s/gm) ?? []).length;
  const checks = (checklist.match(/^- \[ \]/gm) ?? []).length;
  return {
    purpose: section(body, "Purpose") !== null,
    challenge: section(body, "Challenge") !== null,
    steps,
    checks,
    gated: steps > 0 && checks >= steps,
  };
}

export function buildMaturity(agentsRoot) {
  return listSkills(path.join(agentsRoot, "skills")).map((skill) => ({
    name: skill.name,
    ...assessSkill(skill.body),
  }));
}

export function failures(rows) {
  return rows.flatMap((row) => [
    ...(row.purpose ? [] : [`${row.name}: missing '## Purpose'`]),
    ...(row.challenge ? [] : [`${row.name}: missing '## Challenge'`]),
    ...(row.gated ? [] : [`${row.name}: ${row.checks} checklist items for ${row.steps} workflow steps`]),
  ]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : ".agents";
  const rows = buildMaturity(root);
  const mark = (ok) => (ok ? "yes" : "no");
  console.log("skill | purpose | challenge | steps | checks | gated");
  for (const r of rows) {
    console.log(`${r.name} | ${mark(r.purpose)} | ${mark(r.challenge)} | ${r.steps} | ${r.checks} | ${mark(r.gated)}`);
  }
  const bad = failures(rows);
  const ready = rows.filter((r) => r.purpose && r.challenge && r.gated).length;
  console.log(`\n${ready}/${rows.length} skills meet the maximum-potential standard; ${bad.length} gaps.`);
  if (process.argv.includes("--check") && bad.length) {
    for (const line of bad) console.error(line);
    process.exit(1);
  }
}
