import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { generatePlugins, loadPluginConfig } from "./generate-plugins.mjs";
import { validatePlugin } from "./validate-plugin.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TOOLS, "../..");
const HOOKS_DIR = path.join(REPO, ".agents", "hooks");
const AGENTS = path.join(REPO, ".agents", "AGENTS.md");
const CONFIG = loadPluginConfig(REPO);

function copyTree(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else fs.copyFileSync(from, to);
  }
}

function createRepoWithHooks() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hooks-sync-"));
  fs.mkdirSync(path.join(root, ".agents", ".claude-plugin"), { recursive: true });
  fs.mkdirSync(path.join(root, ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(root, ".agents", "plugins.yaml"), YAML.stringify(CONFIG));
  fs.copyFileSync(AGENTS, path.join(root, ".agents", "AGENTS.md"));
  copyTree(HOOKS_DIR, path.join(root, ".agents", "hooks"));
  fs.writeFileSync(
    path.join(root, "plugin.json"),
    JSON.stringify({ name: "juninmd-skills", description: "old", version: "1.1.0", license: "MIT", skills: ".agents/skills" }),
  );
  fs.writeFileSync(path.join(root, ".claude-plugin", "marketplace.json"), JSON.stringify({ owner: { name: "Owner" } }));
  fs.writeFileSync(
    path.join(root, ".agents", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "juninmd", version: "1.1.0", license: "MIT" }),
  );
  for (const context of Object.values(CONFIG.contexts)) {
    for (const skill of context.skills) {
      const dir = path.join(root, ".agents", "skills", skill);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), `# ${skill}\n`);
    }
  }
  generatePlugins(root, { log: () => {} });
  return root;
}

function runHook(script, args = [], options = {}) {
  const result = spawnSync("sh", [script, ...args], { encoding: "utf8", ...options });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function parseHookOutput(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test("the SessionStart hook emits the repository AGENTS.md verbatim", () => {
  const result = runHook(path.join(HOOKS_DIR, "session-start"));
  const output = parseHookOutput(result);
  assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
  assert.equal(output.hookSpecificOutput.additionalContext, fs.readFileSync(AGENTS, "utf8"));
  assert.deepEqual(Object.keys(output.hookSpecificOutput).sort(), ["additionalContext", "hookEventName"]);
});

test("the polyglot run-hook.cmd launcher runs the SessionStart hook on POSIX", () => {
  const result = runHook(path.join(HOOKS_DIR, "run-hook.cmd"), ["session-start"]);
  const output = parseHookOutput(result);
  assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
  assert.equal(output.hookSpecificOutput.additionalContext, fs.readFileSync(AGENTS, "utf8"));
});

test("hooks.json declares a Claude Code SessionStart command hook", () => {
  const hooks = JSON.parse(fs.readFileSync(path.join(HOOKS_DIR, "hooks.json"), "utf8"));
  const entries = hooks.hooks?.SessionStart;
  assert.ok(Array.isArray(entries) && entries.length > 0, "SessionStart hook is missing");
  const command = entries[0].hooks?.[0];
  assert.equal(command?.type, "command");
  assert.match(command.command, /^"\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/run-hook\.cmd" session-start$/);
});

test("the hook exits nonzero with no stdout when AGENTS.md is missing", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hook-missing-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  copyTree(HOOKS_DIR, path.join(root, "hooks"));
  const result = runHook(path.join(root, "hooks", "session-start"));
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /cannot read .*AGENTS\.md/);
});

test("generation copies AGENTS.md and hook files into every context plugin", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const key of Object.keys(CONFIG.contexts)) {
    const pluginRoot = path.join(root, "plugins", key);
    assert.deepEqual(
      fs.readFileSync(path.join(pluginRoot, "AGENTS.md")),
      fs.readFileSync(path.join(root, ".agents", "AGENTS.md")),
    );
    for (const file of ["hooks.json", "run-hook.cmd", "session-start", "session-start.mjs"]) {
      assert.ok(fs.existsSync(path.join(pluginRoot, "hooks", file)), `${key}/hooks/${file} is missing`);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(pluginRoot, ".claude-plugin", "plugin.json"), "utf8"));
    assert.equal(manifest.hooks, "./hooks/hooks.json");
  }
  const globalManifest = JSON.parse(
    fs.readFileSync(path.join(root, ".agents", ".claude-plugin", "plugin.json"), "utf8"),
  );
  assert.equal(globalManifest.hooks, "./hooks/hooks.json");
});

test("a generated context plugin hook reads its synchronized AGENTS.md", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const result = runHook(path.join(root, "plugins", "core", "hooks", "session-start"));
  const output = parseHookOutput(result);
  assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
  assert.equal(
    output.hookSpecificOutput.additionalContext,
    fs.readFileSync(path.join(root, ".agents", "AGENTS.md"), "utf8"),
  );
});

test("--check reports drift when a generated AGENTS.md copy is stale", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(generatePlugins(root, { check: true, log: () => {} }).changes, []);
  fs.appendFileSync(path.join(root, "plugins", "core", "AGENTS.md"), "stale\n");
  const changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.ok(changes.includes("plugins/core/AGENTS.md"));
  assert.match(validatePlugin(root).join("\n"), /plugins\/core\/AGENTS\.md differs from \.agents\/AGENTS\.md/);
});

test("--check reports drift when source AGENTS.md changed without regeneration", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.appendFileSync(path.join(root, ".agents", "AGENTS.md"), "new rule\n");
  const changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  for (const key of Object.keys(CONFIG.contexts)) {
    assert.ok(changes.includes(`plugins/${key}/AGENTS.md`), `plugins/${key}/AGENTS.md should be stale`);
  }
  assert.match(validatePlugin(root).join("\n"), /plugins\/core\/AGENTS\.md differs from \.agents\/AGENTS\.md/);
});

test("--check and validatePlugin report drift when generated hook files change", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.appendFileSync(path.join(root, "plugins", "core", "hooks", "hooks.json"), "\n");
  let changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.ok(changes.includes("plugins/core/hooks/hooks.json"));
  assert.match(validatePlugin(root).join("\n"), /plugins\/core\/hooks\/hooks\.json differs from \.agents\/hooks/);

  generatePlugins(root, { log: () => {} });
  fs.rmSync(path.join(root, "plugins", "web", "hooks", "session-start.mjs"));
  changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.ok(changes.includes("plugins/web/hooks/session-start.mjs"));
  assert.match(validatePlugin(root).join("\n"), /plugins\/web\/hooks\/session-start\.mjs is missing/);

  generatePlugins(root, { log: () => {} });
  fs.writeFileSync(path.join(root, "plugins", "ai", "hooks", "extra.sh"), "echo stray\n");
  changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  assert.ok(changes.includes("plugins/ai/hooks/extra.sh"));
  assert.match(validatePlugin(root).join("\n"), /plugins\/ai\/hooks\/extra\.sh is stale/);
});

test("--check reports drift when source hook files changed without regeneration", (t) => {
  const root = createRepoWithHooks();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.appendFileSync(path.join(root, ".agents", "hooks", "hooks.json"), "\n");
  const changes = generatePlugins(root, { check: true, log: () => {} }).changes;
  for (const key of Object.keys(CONFIG.contexts)) {
    assert.ok(changes.includes(`plugins/${key}/hooks/hooks.json`), `plugins/${key}/hooks/hooks.json should be stale`);
  }
  assert.match(validatePlugin(root).join("\n"), /plugins\/core\/hooks\/hooks\.json differs from \.agents\/hooks/);
});
