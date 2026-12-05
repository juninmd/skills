import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { conflicts, installedRepoPlugins, isPluginInstalled, marketplacePluginIds, pluginId, repoSkillLinks, unlinkRepoSkills } from "./claude-plugin-guard.mjs";

const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), "plugin-guard-"));
const dirLink = (target, link) => fs.symlinkSync(target, link, process.platform === "win32" ? "junction" : "dir");

function writeRegistry(home, plugins) {
  const file = path.join(home, ".claude", "plugins", "installed_plugins.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ version: 2, plugins }));
}

function createSkills() {
  const root = tempDir();
  const skillsRoot = path.join(root, "repo-skills");
  for (const name of ["alpha", "beta"]) {
    fs.mkdirSync(path.join(skillsRoot, name), { recursive: true });
    fs.writeFileSync(path.join(skillsRoot, name, "SKILL.md"), `# ${name}\n`);
  }
  const skillsDir = path.join(root, "client-skills");
  fs.mkdirSync(skillsDir);
  return { root, skillsRoot, skillsDir };
}

test("the plugin id combines the Claude plugin name and the marketplace name", () => {
  const repo = tempDir();
  fs.mkdirSync(path.join(repo, ".claude-plugin"));
  fs.mkdirSync(path.join(repo, ".agents", ".claude-plugin"), { recursive: true });
  fs.writeFileSync(path.join(repo, ".claude-plugin", "marketplace.json"), JSON.stringify({ name: "skills" }));
  fs.writeFileSync(path.join(repo, ".agents", ".claude-plugin", "plugin.json"), JSON.stringify({ name: "juninmd" }));
  assert.equal(pluginId(repo), "juninmd@skills");
});

test("an installed plugin is detected from the Claude plugin registry", () => {
  const home = tempDir();
  writeRegistry(home, { "juninmd@skills": [{ scope: "user" }] });
  assert.equal(isPluginInstalled(home, "juninmd@skills"), true);
});

test("a missing registry, another plugin or an empty install list means symlinks stay allowed", () => {
  assert.equal(isPluginInstalled(tempDir(), "juninmd@skills"), false);
  const home = tempDir();
  writeRegistry(home, { "other@market": [{ scope: "user" }], "juninmd@skills": [] });
  assert.equal(isPluginInstalled(home, "juninmd@skills"), false);
});

test("unlinking removes repo skill links but keeps the repo skill content", () => {
  const { skillsRoot, skillsDir } = createSkills();
  dirLink(path.join(skillsRoot, "alpha"), path.join(skillsDir, "alpha"));
  assert.equal(unlinkRepoSkills(skillsDir, skillsRoot, ["alpha", "beta"], { log: () => {} }), 1);
  assert.equal(fs.existsSync(path.join(skillsDir, "alpha")), false);
  assert.equal(fs.readFileSync(path.join(skillsRoot, "alpha", "SKILL.md"), "utf8"), "# alpha\n");
});

test("links through an intermediate junction to the repo are also removed", () => {
  const { root, skillsRoot, skillsDir } = createSkills();
  const hop = path.join(root, "hop");
  dirLink(skillsRoot, hop);
  dirLink(path.join(hop, "beta"), path.join(skillsDir, "beta"));
  assert.equal(unlinkRepoSkills(skillsDir, skillsRoot, ["beta"], { log: () => {} }), 1);
  assert.equal(fs.existsSync(path.join(skillsDir, "beta")), false);
});

test("real directories and links to other sources are never removed", () => {
  const { root, skillsRoot, skillsDir } = createSkills();
  fs.mkdirSync(path.join(skillsDir, "alpha"));
  const foreign = path.join(root, "foreign-beta");
  fs.mkdirSync(foreign);
  dirLink(foreign, path.join(skillsDir, "beta"));
  assert.equal(unlinkRepoSkills(skillsDir, skillsRoot, ["alpha", "beta"], { log: () => {} }), 0);
  assert.equal(fs.existsSync(path.join(skillsDir, "alpha")), true);
  assert.equal(fs.lstatSync(path.join(skillsDir, "beta")).isSymbolicLink(), true);
});

test("a dry run reports links without removing them", () => {
  const { skillsRoot, skillsDir } = createSkills();
  dirLink(path.join(skillsRoot, "alpha"), path.join(skillsDir, "alpha"));
  assert.equal(unlinkRepoSkills(skillsDir, skillsRoot, ["alpha"], { dryRun: true, log: () => {} }), 1);
  assert.equal(fs.lstatSync(path.join(skillsDir, "alpha")).isSymbolicLink(), true);
});

function repoWithPlugins() {
  const repo = tempDir();
  fs.mkdirSync(path.join(repo, ".claude-plugin"));
  fs.mkdirSync(path.join(repo, ".agents", ".claude-plugin"), { recursive: true });
  fs.writeFileSync(
    path.join(repo, ".claude-plugin", "marketplace.json"),
    JSON.stringify({ name: "skills", plugins: [{ name: "juninmd" }, { name: "juninmd-core" }, { name: "juninmd-web" }] }),
  );
  fs.writeFileSync(path.join(repo, ".agents", ".claude-plugin", "plugin.json"), JSON.stringify({ name: "juninmd" }));
  return repo;
}

test("marketplace ids split the global plugin from its contexts", () => {
  const ids = marketplacePluginIds(repoWithPlugins());
  assert.equal(ids.global, "juninmd@skills");
  assert.deepEqual(ids.contexts, ["juninmd-core@skills", "juninmd-web@skills"]);
});

test("Codex plugin sections are read, and disabled ones are ignored", () => {
  const home = tempDir();
  const codex = path.join(home, "codex-home");
  fs.mkdirSync(codex);
  fs.writeFileSync(
    path.join(codex, "config.toml"),
    [
      'model = "gpt"',
      '[plugins."juninmd-core@skills"]',
      "enabled = true",
      '[plugins."juninmd-web@skills"]',
      "enabled = false # switched off",
      '[plugins."other@market"]',
      "enabled = true",
    ].join("\n"),
  );
  const installed = installedRepoPlugins(home, repoWithPlugins(), { CODEX_HOME: codex });
  assert.deepEqual(installed.codex, ["juninmd-core@skills"]);
});

test("Antigravity plugin directories are detected under the home directory", () => {
  const home = tempDir();
  const root = path.join(home, ".gemini", "config", "plugins");
  fs.mkdirSync(path.join(root, "juninmd-web"), { recursive: true });
  fs.mkdirSync(path.join(root, "foreign-plugin"), { recursive: true });
  const installed = installedRepoPlugins(home, repoWithPlugins(), {});
  assert.deepEqual(installed.agy, ["juninmd-web"]);
});

test("global plus a context in one client is a conflict; contexts alone combine", () => {
  const ids = marketplacePluginIds(repoWithPlugins());
  const mixed = conflicts({ claude: ["juninmd@skills", "juninmd-core@skills"], codex: [], agy: [] }, ids);
  assert.equal(mixed.length, 1);
  assert.match(mixed[0], /Claude Code.*global plugin.*juninmd-core@skills/);
  assert.deepEqual(conflicts({ claude: [], codex: [], agy: ["juninmd-core", "juninmd-web"] }, ids), []);
  const codex = conflicts({ claude: [], codex: ["juninmd@skills", "juninmd-web@skills"], agy: [] }, ids);
  assert.match(codex[0], /Codex/);
  const agy = conflicts({ claude: [], codex: [], agy: ["juninmd", "juninmd-web"] }, ids);
  assert.match(agy[0], /Antigravity/);
});

test("repo skill links are reported for the --check health check", () => {
  const { skillsRoot, skillsDir } = createSkills();
  dirLink(path.join(skillsRoot, "alpha"), path.join(skillsDir, "alpha"));
  fs.mkdirSync(path.join(skillsDir, "real"));
  assert.deepEqual(repoSkillLinks(skillsDir, skillsRoot), ["alpha"]);
});
