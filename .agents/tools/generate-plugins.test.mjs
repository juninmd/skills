import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatePlugins, PLUGIN_CONTEXTS, validatePartition } from "./generate-plugins.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function skillRootWith(skills, contexts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugins-partition-"));
  for (const skill of skills) fs.mkdirSync(path.join(root, ".agents", "skills", skill), { recursive: true });
  return { root, contexts };
}

test("the partition covers every skill in the repository exactly once", () => {
  const total = Object.values(PLUGIN_CONTEXTS).reduce((count, context) => count + context.skills.length, 0);
  assert.equal(validatePartition(REPO_ROOT), total);
});

test("a skill that no context maps fails the partition", (t) => {
  const { root, contexts } = skillRootWith(["known", "orphan"], { a: { skills: ["known"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(() => validatePartition(root, contexts), /Skills not mapped to any plugin context: orphan/);
});

test("a skill mapped by two contexts fails the partition", (t) => {
  const { root, contexts } = skillRootWith(["shared"], { a: { skills: ["shared"] }, b: { skills: ["shared"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(() => validatePartition(root, contexts), /mapped by both 'a' and 'b'/);
});

test("a context naming a skill that does not exist fails the partition", (t) => {
  const { root, contexts } = skillRootWith(["present"], { a: { skills: ["absent"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(() => validatePartition(root, contexts), /references non-existent skill: absent/);
});

test("the README plugin table lists exactly the partitioned skills", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  const total = Object.values(PLUGIN_CONTEXTS).reduce((count, context) => count + context.skills.length, 0);
  const lines = readme.split(/\r?\n/);
  const bundle = lines.find((line) => line.includes("`juninmd@skills`"));
  assert.ok(bundle, "README is missing the juninmd@skills table row");
  assert.ok(bundle.includes(`All ${total} skills`), `README must state the bundle size: All ${total} skills`);
  for (const context of Object.values(PLUGIN_CONTEXTS)) {
    const row = lines.find((line) => line.includes(`\`${context.name}@skills\``));
    assert.ok(row, `README is missing the ${context.name} table row`);
    const listed = [...row.matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]).filter((name) => name !== context.name);
    assert.deepEqual(listed.sort(), [...context.skills].sort(), `README row for ${context.name} is stale`);
  }
});

test("contextual plugin definitions map skills only", () => {
  for (const [name, context] of Object.entries(PLUGIN_CONTEXTS)) {
    assert.ok(context.skills.length > 0, `${name} must map at least one skill`);
    assert.equal("agents" in context, false, `${name} must not map retired agent roles`);
  }
});

test("regeneration replaces legacy roles with canonical skills in every context", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skills-plugin-generation-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, "plugin.json"), JSON.stringify({ version: "1.1.0", license: "MIT" }));
  fs.mkdirSync(path.join(root, ".claude-plugin"));
  fs.writeFileSync(path.join(root, ".claude-plugin", "marketplace.json"), "{}");
  for (const [contextName, context] of Object.entries(PLUGIN_CONTEXTS)) {
    const legacy = path.join(root, "plugins", contextName, "agents");
    fs.mkdirSync(legacy, { recursive: true });
    fs.writeFileSync(path.join(legacy, "retired.agent.md"), "retired role");
    for (const skill of context.skills) {
      const source = path.join(root, ".agents", "skills", skill, "references");
      fs.mkdirSync(source, { recursive: true });
      fs.writeFileSync(path.join(source, "procedure.md"), `canonical ${skill}`);
    }
  }
  generatePlugins(root);
  for (const [contextName, context] of Object.entries(PLUGIN_CONTEXTS)) {
    const output = path.join(root, "plugins", contextName);
    assert.equal(fs.existsSync(path.join(output, "agents")), false);
    const manifest = JSON.parse(fs.readFileSync(path.join(output, ".claude-plugin", "plugin.json"), "utf8"));
    assert.equal(manifest.version, "1.1.0");
    for (const skill of context.skills) {
      assert.equal(fs.readFileSync(path.join(output, "skills", skill, "references", "procedure.md"), "utf8"), `canonical ${skill}`);
    }
  }
  const marketplace = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "marketplace.json"), "utf8"));
  assert.equal(marketplace.plugins.length, Object.keys(PLUGIN_CONTEXTS).length + 1);
  assert.ok(marketplace.plugins.every((entry) => entry.version === "1.1.0"));
  assert.doesNotMatch(marketplace.plugins[0].description, /agents/i);
});

test("a duplicate inside one context names that context, not itself", (t) => {
  const { root, contexts } = skillRootWith(["twice"], { a: { skills: ["twice", "twice"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(() => validatePartition(root, contexts), /Skill 'twice' is listed twice in context 'a'/);
});

test("an invalid partition aborts before plugins/ is deleted", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugins-order-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, "plugin.json"), JSON.stringify({ version: "1.1.0", license: "MIT" }));
  fs.mkdirSync(path.join(root, ".claude-plugin"));
  fs.writeFileSync(path.join(root, ".claude-plugin", "marketplace.json"), "{}");
  for (const context of Object.values(PLUGIN_CONTEXTS)) {
    for (const skill of context.skills) fs.mkdirSync(path.join(root, ".agents", "skills", skill), { recursive: true });
  }
  fs.mkdirSync(path.join(root, ".agents", "skills", "orphan"), { recursive: true });
  fs.mkdirSync(path.join(root, "plugins", "core"), { recursive: true });
  fs.writeFileSync(path.join(root, "plugins", "core", "marker.txt"), "previous generation");
  assert.throws(() => generatePlugins(root), /Skills not mapped to any plugin context: orphan/);
  assert.ok(fs.existsSync(path.join(root, "plugins", "core", "marker.txt")), "plugins/ must survive a failed generation");
});