import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import {
  generatePlugins,
  loadPluginConfig,
  renderContextTable,
  renderPluginTable,
  validatePartition,
} from "./generate-plugins.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONFIG = loadPluginConfig(REPO_ROOT);
const CONTEXTS = CONFIG.contexts;
const TOTAL = Object.values(CONTEXTS).reduce((count, context) => count + context.skills.length, 0);

function skillRootWith(skills, contexts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugins-partition-"));
  for (const skill of skills) fs.mkdirSync(path.join(root, ".agents", "skills", skill), { recursive: true });
  return { root, contexts };
}

function writeConfig(root, config = CONFIG) {
  fs.mkdirSync(path.join(root, ".agents"), { recursive: true });
  fs.writeFileSync(path.join(root, ".agents", "plugins.yaml"), YAML.stringify(config));
}

test("the partition covers every skill in the repository exactly once", () => {
  assert.equal(validatePartition(REPO_ROOT), TOTAL);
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

test("generation does not ship an interpreter cache written beside a script", (t) => {
  const root = generatedRepo();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const scripts = path.join(root, ".agents", "skills", "starting-dev", "scripts");
  fs.mkdirSync(path.join(scripts, "__pycache__"), { recursive: true });
  fs.writeFileSync(path.join(scripts, "__pycache__", "tool.cpython-313.pyc"), "cache");
  fs.writeFileSync(path.join(scripts, "tool.py"), "print(1)\n");
  fs.writeFileSync(path.join(scripts, "tool.pyc"), "loose");
  generatePlugins(root, { log: () => {} });
  const shipped = path.join(root, "plugins", "core", "skills", "starting-dev", "scripts");
  assert.equal(fs.readFileSync(path.join(shipped, "tool.py"), "utf8"), "print(1)\n");
  assert.equal(fs.existsSync(path.join(shipped, "__pycache__")), false);
  assert.equal(fs.existsSync(path.join(shipped, "tool.pyc")), false);
  fs.mkdirSync(path.join(shipped, "__pycache__"), { recursive: true });
  fs.writeFileSync(path.join(shipped, "__pycache__", "tool.cpython-313.pyc"), "cache");
  const changed = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.equal(changed.some((file) => file.includes("__pycache__") || file.endsWith(".pyc")), false);
});

test("the partition ignores an interpreter cache directory", (t) => {
  const { root, contexts } = skillRootWith(["known"], { a: { skills: ["known"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, ".agents", "skills", "__pycache__"));
  assert.equal(validatePartition(root, contexts), 1);
});

test("a YAML with duplicate plugin names is rejected", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugins-config-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = structuredClone(CONFIG);
  config.contexts.web.name = config.contexts.core.name;
  writeConfig(root, config);
  fs.mkdirSync(path.join(root, ".agents", "skills"), { recursive: true });
  assert.throws(() => loadPluginConfig(root), /plugin name 'juninmd-core' is used twice/);
});

test("a plugin name outside the juninmd namespace is rejected", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plugins-config-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = structuredClone(CONFIG);
  config.contexts.ai.name = "acme-ai";
  writeConfig(root, config);
  assert.throws(() => loadPluginConfig(root), /must match/);
});

test("the rendered table lists the bundle first and every context with its count", () => {
  const table = renderPluginTable(CONFIG, TOTAL);
  const lines = table.split("\n");
  assert.match(lines[2], /`juninmd@skills`/);
  assert.match(lines[2], new RegExp(`All ${TOTAL} skills`));
  for (const context of Object.values(CONTEXTS)) {
    const row = lines.find((line) => line.includes(`\`${context.name}@skills\``));
    assert.ok(row, `table is missing ${context.name}`);
    const listed = [...row.matchAll(/`([a-z0-9-]+)`/g)].map((match) => match[1]).filter((name) => name !== context.name);
    assert.deepEqual(listed.sort(), [...context.skills].sort(), `table row for ${context.name} is stale`);
  }
});

test("the README plugin table matches the generator output", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  const block = readme.split("<!-- plugins:table:start -->")[1]?.split("<!-- plugins:table:end -->")[0];
  assert.ok(block, "README is missing the generated plugins table markers");
  assert.equal(block.trim(), renderPluginTable(CONFIG, TOTAL).trim());
});

test("the context table renders labels, per-context counts, and the global total", () => {
  const lines = renderContextTable(CONFIG, TOTAL).split("\n");
  assert.equal(lines[0], "| Context | Plugin id | Skills |");
  for (const context of Object.values(CONTEXTS)) {
    const row = lines.find((line) => line.includes(`\`${context.name}\``));
    assert.ok(row, `table is missing ${context.name}`);
    assert.match(row, new RegExp(`\\| ${context.skills.length} \\|$`));
  }
  assert.equal(lines.at(-1), `| **Global** | \`${CONFIG.global.name}\` | **${TOTAL}** |`);
});

test("the README context table matches the generator output", () => {
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");
  const block = readme.split("<!-- contexts:table:start -->")[1]?.split("<!-- contexts:table:end -->")[0];
  assert.ok(block, "README is missing the generated context table markers");
  assert.equal(block.trim(), renderContextTable(CONFIG, TOTAL).trim());
});

test("a context without a label fails rendering", () => {
  const config = structuredClone(CONFIG);
  config.contexts.web.name = "juninmd-unlabeled";
  assert.throws(
    () => renderContextTable(config, TOTAL),
    /Context 'web' \(juninmd-unlabeled\) has no context table label/,
  );
});

test("contextual plugin definitions map skills only", () => {
  for (const [name, context] of Object.entries(CONTEXTS)) {
    assert.ok(context.skills.length > 0, `${name} must map at least one skill`);
    assert.equal("agents" in context, false, `${name} must not map retired agent roles`);
  }
});

function generatedRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skills-plugin-generation-"));
  writeConfig(root);
  fs.writeFileSync(path.join(root, "plugin.json"), JSON.stringify({ version: "1.1.0", license: "MIT", description: "old" }));
  fs.mkdirSync(path.join(root, ".claude-plugin"));
  fs.writeFileSync(path.join(root, ".claude-plugin", "marketplace.json"), JSON.stringify({ owner: { name: "Owner" } }));
  fs.mkdirSync(path.join(root, ".agents", ".claude-plugin"), { recursive: true });
  fs.writeFileSync(
    path.join(root, ".agents", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "juninmd", version: "1.1.0", license: "MIT" }),
  );
  for (const context of Object.values(CONTEXTS)) {
    for (const skill of context.skills) {
      const source = path.join(root, ".agents", "skills", skill, "references");
      fs.mkdirSync(source, { recursive: true });
      fs.writeFileSync(path.join(source, "procedure.md"), `canonical ${skill}`);
    }
  }
  return root;
}

test("regeneration replaces legacy roles and writes every manifest", (t) => {
  const root = generatedRepo();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const contextName of Object.keys(CONTEXTS)) {
    const legacy = path.join(root, "plugins", contextName, "agents");
    fs.mkdirSync(legacy, { recursive: true });
    fs.writeFileSync(path.join(legacy, "retired.agent.md"), "retired role");
  }
  generatePlugins(root, { log: () => {} });
  for (const [contextName, context] of Object.entries(CONTEXTS)) {
    const output = path.join(root, "plugins", contextName);
    assert.equal(fs.existsSync(path.join(output, "agents")), false);
    const manifest = JSON.parse(fs.readFileSync(path.join(output, ".claude-plugin", "plugin.json"), "utf8"));
    assert.equal(manifest.version, "1.1.0");
    assert.equal(manifest.displayName, context.displayName);
    const antigravity = JSON.parse(fs.readFileSync(path.join(output, ".antigravity-plugin", "plugin.json"), "utf8"));
    assert.equal(antigravity.name, context.name);
    assert.equal(antigravity.$schema, "https://antigravity.google/schemas/v1/plugin.json");
    for (const skill of context.skills) {
      assert.equal(fs.readFileSync(path.join(output, "skills", skill, "references", "procedure.md"), "utf8"), `canonical ${skill}`);
    }
  }
  const marketplace = JSON.parse(fs.readFileSync(path.join(root, ".claude-plugin", "marketplace.json"), "utf8"));
  assert.equal(marketplace.plugins.length, Object.keys(CONTEXTS).length + 1);
  assert.ok(marketplace.plugins.every((entry) => entry.version === "1.1.0"));
  assert.equal(marketplace.plugins[0].description, CONFIG.global.description.replaceAll("{count}", String(TOTAL)));
  const codex = JSON.parse(fs.readFileSync(path.join(root, ".agents", "plugins", "marketplace.json"), "utf8"));
  assert.equal(codex.plugins[0].source.path, "./.agents");
  assert.equal(codex.plugins.length, marketplace.plugins.length);
  const opencode = JSON.parse(fs.readFileSync(path.join(root, "opencode", "contexts.json"), "utf8"));
  assert.equal(opencode.global, "juninmd");
  assert.deepEqual(opencode.plugins[CONFIG.contexts.web.name], CONFIG.contexts.web.skills);
});

test("--check reports drift and writes nothing", (t) => {
  const root = generatedRepo();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  generatePlugins(root, { log: () => {} });
  assert.deepEqual(generatePlugins(root, { check: true, log: () => {} }).changes, []);
  fs.appendFileSync(path.join(root, "plugins", "core", "skills", "starting-dev", "references", "procedure.md"), "drift");
  fs.writeFileSync(path.join(root, "plugins", "core", "stray.md"), "stray");
  const changed = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.ok(changed.includes("plugins/core/skills/starting-dev/references/procedure.md"));
  assert.ok(changed.includes("plugins/core/stray.md"));
  assert.equal(fs.readFileSync(path.join(root, "plugins", "core", "stray.md"), "utf8"), "stray");
});

test("a duplicate inside one context names that context, not itself", (t) => {
  const { root, contexts } = skillRootWith(["twice"], { a: { skills: ["twice", "twice"] } });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.throws(() => validatePartition(root, contexts), /Skill 'twice' is listed twice in context 'a'/);
});

test("an invalid partition aborts before plugins/ is deleted", (t) => {
  const root = generatedRepo();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, ".agents", "skills", "orphan"), { recursive: true });
  fs.mkdirSync(path.join(root, "plugins", "core"), { recursive: true });
  fs.writeFileSync(path.join(root, "plugins", "core", "marker.txt"), "previous generation");
  assert.throws(() => generatePlugins(root), /Skills not mapped to any plugin context: orphan/);
  assert.ok(fs.existsSync(path.join(root, "plugins", "core", "marker.txt")), "plugins/ must survive a failed generation");
});
