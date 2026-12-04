import assert from "node:assert/strict";
import test from "node:test";
import { checkBudget, classify, inventory, ROOT_BUDGET_BYTES, summarize } from "./doc-inventory.mjs";

test("paths classify by the role the text plays", () => {
  assert.equal(classify("AGENTS.md"), "root-instructions");
  assert.equal(classify(".agents/AGENTS.md"), "installed-instructions");
  assert.equal(classify(".agents/skills/x/SKILL.md"), "skill");
  assert.equal(classify(".agents/skills/x/references/y.md"), "reference");
  assert.equal(classify("docs/a.md"), "docs");
});

test("an oversized root instruction file fails the budget", () => {
  assert.equal(checkBudget([{ file: "AGENTS.md", kind: "root-instructions", bytes: ROOT_BUDGET_BYTES + 1 }]).length, 1);
  assert.deepEqual(checkBudget([{ file: "AGENTS.md", kind: "root-instructions", bytes: ROOT_BUDGET_BYTES }]), []);
});

test("this repository's root instructions fit the budget and generated plugins are excluded", () => {
  const rows = inventory();
  assert.deepEqual(checkBudget(rows), []);
  assert.ok(rows.every((row) => !row.file.startsWith("plugins/")));
  assert.ok(summarize(rows).skill.files > 0);
});
