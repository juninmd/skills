import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

test("inventory skips tracked files deleted from the working tree", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "doc-inventory-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  execFileSync("git", ["init", "--quiet"], { cwd: root });
  fs.writeFileSync(path.join(root, "deleted.md"), "deleted");
  fs.writeFileSync(path.join(root, "kept.md"), "kept");
  execFileSync("git", ["add", "deleted.md", "kept.md"], { cwd: root });
  fs.rmSync(path.join(root, "deleted.md"));

  assert.deepEqual(inventory(root).map((row) => row.file), ["kept.md"]);
});
