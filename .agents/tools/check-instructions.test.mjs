import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkInstructions, findSkillMentions } from "./check-instructions.mjs";

const NAMES = ["finishing-dev", "documentation", "a.b"];

test("a backticked skill name is a mention with its line", () => {
  assert.deepEqual(findSkillMentions("use `finishing-dev` now\nno", NAMES), [{ name: "finishing-dev", line: 1 }]);
});

test("CRLF text keeps line numbers", () => {
  assert.deepEqual(findSkillMentions("a\r\nb `finishing-dev`\r\n", NAMES), [{ name: "finishing-dev", line: 2 }]);
});

test("prose, commands, paths, and longer tokens are not mentions", () => {
  for (const text of [
    "documentation matters",
    "run `pnpm run validate`",
    "`finishing-dev/references/x.md`",
    "`finishing-devx` and `my-finishing-dev`",
  ]) {
    assert.deepEqual(findSkillMentions(text, NAMES), [], text);
  }
});

test("names are literal, not patterns", () => {
  assert.deepEqual(findSkillMentions("`aXb`", NAMES), []);
});

test("every hit is reported", () => {
  assert.equal(findSkillMentions("`documentation` `documentation`\n`finishing-dev`", NAMES).length, 3);
});

test("tracked AGENTS.md and CLAUDE.md are scanned, plugins are not", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "instructions-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "ignore" });
  fs.mkdirSync(path.join(root, ".agents/skills/documentation"), { recursive: true });
  fs.mkdirSync(path.join(root, "plugins/ai"), { recursive: true });
  fs.writeFileSync(path.join(root, "AGENTS.md"), "ok\nsee `documentation`\n");
  fs.writeFileSync(path.join(root, ".agents/CLAUDE.md"), "fine\n");
  fs.writeFileSync(path.join(root, "plugins/ai/AGENTS.md"), "`documentation`\n");
  git("init", "-q");
  git("add", "-A");
  const { errors, files } = checkInstructions(root);
  assert.deepEqual(errors, ["AGENTS.md:2: names skill documentation"]);
  assert.equal(files, 2);
});

test("this repository's instruction files name no skill", () => {
  assert.deepEqual(checkInstructions().errors, []);
});
