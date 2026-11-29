import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadCatalog, parseFrontmatter, readAgent, readSkill } from "./catalog.mjs";
import { parseSkillDocument } from "../.agents/tools/skill-metadata.mjs";

const AGENTS_ROOT = fileURLToPath(new URL("../.agents/", import.meta.url));
const SKILLS_ROOT = path.join(AGENTS_ROOT, "skills");

function skillFiles() {
  return fs
    .readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(SKILLS_ROOT, entry.name, "SKILL.md"))
    .sort((left, right) => left.localeCompare(right));
}

test("loads every skill directory as a registrable skill", () => {
  const { skills } = loadCatalog(AGENTS_ROOT);
  assert.equal(skills.length, skillFiles().length);
  assert.ok(skills.length > 0);
  assert.ok(skills.some((skill) => skill.id === "code-review"));

  for (const skill of skills) {
    assert.equal(path.basename(path.dirname(skill.path)), skill.id);
    assert.ok(fs.existsSync(skill.path), skill.path);
    assert.ok(skill.description.length > 20, `${skill.id}: description too short`);
    assert.ok(skill.content.length > 200, `${skill.id}: body too short`);
    assert.ok(!skill.content.startsWith("---"), `${skill.id}: body still carries frontmatter`);
  }
});

test("parses skill frontmatter exactly like the yaml validator", () => {
  for (const file of skillFiles()) {
    const text = fs.readFileSync(file, "utf8");
    const expected = parseSkillDocument(text, file).metadata;
    const actual = parseFrontmatter(text, file).metadata;

    for (const key of Object.keys(expected)) {
      assert.deepEqual(actual[key], expected[key], `${file}: ${key}`);
    }
  }
});

test("registers the read-only review agent", () => {
  const { agents } = loadCatalog(AGENTS_ROOT);
  const review = agents.find((agent) => agent.id === "code-review");
  assert.ok(review, "code-review agent is missing");

  // The shipped description contains a colon, which strict YAML rejects while
  // OpenCode's own markdown loader accepts it; assert the literal text instead
  // of round-tripping through the yaml validator.
  assert.match(review.description, /^Read-only PR review agent: quality, security, business rules/);
  assert.equal(review.mode, "subagent");
  assert.deepEqual(review.permissions, [
    { action: "edit", resource: "*", effect: "deny" },
    { action: "shell", resource: "*", effect: "deny" },
  ]);
  assert.match(review.system, /^Review the current change read-only\./);
});

test("rejects frontmatter it cannot represent", () => {
  assert.throws(() => parseFrontmatter("no frontmatter here", "probe"), /missing or invalid YAML frontmatter/);
  assert.throws(() => parseFrontmatter("---\ndescription: |2\n  value\n---\n", "probe"), /unsupported block indicator/);
  assert.throws(() => parseFrontmatter("---\n  nested: value\n---\n", "probe"), /unsupported frontmatter/);
  assert.throws(() => parseFrontmatter("---\npermissions:\n  - plain\n---\n", "probe"), /unsupported list entry/);
});

test("rejects a skill whose name does not match its folder", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "catalog-"));
  const skillDirectory = path.join(directory, "folder-name");
  fs.mkdirSync(skillDirectory);
  const file = path.join(skillDirectory, "SKILL.md");
  fs.writeFileSync(file, "---\nname: other-name\ndescription: A description long enough to pass.\n---\n\n# Body\n");

  assert.throws(() => readSkill(file), /does not match its folder/);
  fs.rmSync(directory, { recursive: true, force: true });
});

test("reads agent defaults without a permissions list", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "agent-"));
  const file = path.join(directory, "reviewer.md");
  fs.writeFileSync(file, "---\ndescription: Reviews changes\n---\nReview the change.\n");

  const agent = readAgent(file);
  assert.equal(agent.id, "reviewer");
  assert.equal(agent.mode, "subagent");
  assert.equal(agent.system, "Review the change.");
  assert.equal(agent.permissions, undefined);
  fs.rmSync(directory, { recursive: true, force: true });
});
