import assert from "node:assert/strict";
import test from "node:test";
import { assessSkill, failures } from "./skill-maturity.mjs";

const full = `## Purpose\nOutcome.\n\n## Workflow\n1. a\n2. b\n\n## Challenge\nHard task.\n\n## Checklist\n- [ ] a\n- [ ] b\n`;

test("a skill with purpose, challenge, and a gate per step is ready", () => {
  const result = assessSkill(full);
  assert.deepEqual(result, { purpose: true, challenge: true, steps: 2, checks: 2, gated: true });
  assert.deepEqual(failures([{ name: "x", ...result }]), []);
});

test("fewer checklist items than steps leaves a step ungated", () => {
  const result = assessSkill(full.replace("- [ ] b\n", ""));
  assert.equal(result.gated, false);
  assert.match(failures([{ name: "x", ...result }])[0], /1 checklist items for 2 workflow steps/);
});

test("missing sections are named", () => {
  const result = assessSkill("## Workflow\n1. a\n\n## Checklist\n- [ ] a\n");
  assert.deepEqual(
    failures([{ name: "x", ...result }]),
    ["x: missing '## Purpose'", "x: missing '## Challenge'"],
  );
});
