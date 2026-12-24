import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { CODEX_SKILL_LIST_FALLBACK_CHARS, codexBudgetNote, codexSkillListChars, listSkills, pruneStale } from "./install.mjs";
import { loadPluginConfig } from "./generate-plugins.mjs";
import { parsePlainYaml } from "./plain-yaml.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TOOLS, "../..");
const INSTALLER = path.join(TOOLS, "install.mjs");
const CLIENTS = ["claude", "codex", "agy", "opencode", "cursor", "copilot"];
const CONFIG = loadPluginConfig(REPO);
const WEB = CONFIG.contexts.web;
const MOBILE = CONFIG.contexts.mobile;
const WEB_ONLY = WEB.skills.filter((skill) => !MOBILE.skills.includes(skill));
// Where each client keeps its skill links, relative to HOME.
const SKILL_DIRS = {
  claude: ".claude/skills",
  codex: ".codex/skills",
  agy: ".gemini/config/skills",
  opencode: ".config/opencode/skills",
  cursor: ".cursor/skills",
  copilot: ".copilot/skills",
};
// Instruction and command links and the canonical file each one must resolve to.
// Codex config.toml and Claude settings.json are merged into real files, tested below.
const CONFIG_LINKS = {
  ".claude/CLAUDE.md": ".agents/AGENTS.md",
  ".codex/AGENTS.md": ".agents/AGENTS.md",
  ".gemini/GEMINI.md": ".agents/AGENTS.md",
  ".claude/commands/review.md": ".agents/clients/claude/commands/review.md",
  ".claude/commands/ship.md": ".agents/clients/claude/commands/ship.md",
  ".claude/agents/code-reviewer.md": ".agents/clients/claude/agents/code-reviewer.md",
  ".claude/agents/security-auditor.md": ".agents/clients/claude/agents/security-auditor.md",
  ".config/opencode/AGENTS.md": ".agents/AGENTS.md",
  ".config/opencode/agents/code-review.md": ".agents/clients/opencode/agents/code-review.md",
};
const SKIP_LINKS = process.platform === "win32" && "file symlinks need Developer Mode on Windows";
// Lines that mean the installer touched the filesystem; "ok" lines do not.
const CHANGE = /^(link|relink|backup|import|prune|merge|migrate|symlink)\s/m;

// install.mjs reads its targets from os.homedir() at load time, so each run gets its own HOME.
function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "install-test-"));
  try {
    return fn(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

function run(home, args) {
  const result = spawnSync(process.execPath, [INSTALLER, ...args], {
    env: { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, ".codex") },
    encoding: "utf8",
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

const linkTarget = (link) => path.resolve(path.dirname(link), fs.readlinkSync(link));

test("a dry run plans the work and writes nothing", () =>
  withHome((home) => {
    const { status, out } = run(home, [...CLIENTS, "--dry-run"]);
    assert.equal(status, 0, out);
    assert.match(out, new RegExp(`^Planned ${listSkills().length} skills into`, "m"));
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("an unknown client fails with a message and no changes", () =>
  withHome((home) => {
    const { status, out } = run(home, ["vim"]);
    assert.equal(status, 1);
    assert.match(out, /Unknown client 'vim'/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("a misspelled option is rejected instead of running a real install", () =>
  withHome((home) => {
    const { status, out } = run(home, ["claude", "--dryrun"]);
    assert.equal(status, 1);
    assert.match(out, /Unknown option '--dryrun'/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("an unknown client after a valid one writes nothing", () =>
  withHome((home) => {
    const { status, out } = run(home, ["claude", "vim"]);
    assert.equal(status, 1);
    assert.match(out, /Unknown client 'vim'/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("a real run links skills and instructions and merges client config", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const { status, out } = run(home, CLIENTS);
    assert.equal(status, 0, out);
    for (const client of CLIENTS) {
      for (const name of listSkills()) {
        const link = path.join(home, SKILL_DIRS[client], name);
        assert.equal(linkTarget(link), path.join(REPO, ".agents/skills", name), `${client}/${name}`);
      }
    }
    for (const [link, source] of Object.entries(CONFIG_LINKS)) {
      assert.equal(linkTarget(path.join(home, link)), path.join(REPO, source), link);
    }
    const codexConfig = path.join(home, ".codex", "config.toml");
    assert.equal(fs.lstatSync(codexConfig).isSymbolicLink(), false);
    assert.match(fs.readFileSync(codexConfig, "utf8"), /^# BEGIN juninmd-skills managed config$/m);
    assert.doesNotMatch(fs.readFileSync(codexConfig, "utf8"), /^\[plugins\./m);
    const claudeSettings = path.join(home, ".claude", "settings.json");
    assert.equal(fs.lstatSync(claudeSettings).isSymbolicLink(), false);
    assert.ok(fs.existsSync(`${claudeSettings}.juninmd-managed.json`));
  }));

test("a second run changes nothing", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, CLIENTS).status, 0);
    const { status, out } = run(home, CLIENTS);
    assert.equal(status, 0, out);
    assert.doesNotMatch(out, CHANGE);
  }));

test("an existing real file is moved aside, never overwritten", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const claudeMd = path.join(home, ".claude", "CLAUDE.md");
    fs.mkdirSync(path.dirname(claudeMd), { recursive: true });
    fs.writeFileSync(claudeMd, "my own notes\n");
    const { status, out } = run(home, ["claude"]);
    assert.equal(status, 0, out);
    const backups = fs.readdirSync(path.dirname(claudeMd)).filter((name) => name.startsWith("CLAUDE.md.bak-"));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(path.dirname(claudeMd), backups[0]), "utf8"), "my own notes\n");
    assert.equal(linkTarget(claudeMd), path.join(REPO, ".agents/AGENTS.md"));
  }));

function linkedSkills(home, client) {
  const dir = path.join(home, SKILL_DIRS[client]);
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function writeClaudeRegistry(home, plugins) {
  const file = path.join(home, ".claude", "plugins", "installed_plugins.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ version: 2, plugins }));
}

test("--list-plugins prints each id, name, count, and description", () =>
  withHome((home) => {
    const { status, out } = run(home, ["--list-plugins"]);
    assert.equal(status, 0, out);
    assert.match(out, /juninmd@skills\s+JuninMD All Skills\s+All \d+ skills/);
    assert.match(out, new RegExp(`juninmd-web@skills\\s+${WEB.displayName}\\s+${WEB.skills.length}\\s+`));
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("--plugin links only the selected context", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const { status, out } = run(home, ["claude", "--plugin", "web"]);
    assert.equal(status, 0, out);
    assert.deepEqual(linkedSkills(home, "claude"), [...WEB.skills].sort());
  }));

test("--plugin accepts the full id with the @skills suffix", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const { status, out } = run(home, ["codex", "--plugin", `${WEB.name}@skills`]);
    assert.equal(status, 0, out);
    assert.deepEqual(linkedSkills(home, "codex"), [...WEB.skills].sort());
  }));

test("switching contexts removes the previous context links", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["claude", "--plugin", "web"]).status, 0);
    const { status, out } = run(home, ["claude", "--plugin", "mobile"]);
    assert.equal(status, 0, out);
    const linked = linkedSkills(home, "claude");
    assert.deepEqual(linked, [...MOBILE.skills].sort());
    for (const stale of WEB_ONLY) assert.ok(!linked.includes(stale), `${stale} should have been unlinked`);
  }));

test("global and context plugin ids are rejected together", () =>
  withHome((home) => {
    const { status, out } = run(home, ["claude", "--plugin", "juninmd", "--plugin", "juninmd-web"]);
    assert.equal(status, 2);
    assert.match(out, /global plugin and cannot be combined/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("an unknown plugin id exits 2 and lists the valid ids", () =>
  withHome((home) => {
    const { status, out } = run(home, ["claude", "--plugin", "nope"]);
    assert.equal(status, 2);
    assert.match(out, /Unknown plugin 'nope'/);
    assert.match(out, /juninmd-web/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("--check exits 0 when no repo plugin or link is installed", () =>
  withHome((home) => {
    const { status, out } = run(home, ["--check"]);
    assert.equal(status, 0, out);
    assert.match(out, /^claude plugins: none$/m);
    assert.match(out, /^codex repo skills: none$/m);
    assert.deepEqual(fs.readdirSync(home), []);
  }));

test("--check exits 1 when global and context plugins are installed in one client", () =>
  withHome((home) => {
    writeClaudeRegistry(home, { "juninmd@skills": [{ scope: "user" }], "juninmd-web@skills": [{ scope: "user" }] });
    const { status, out } = run(home, ["--check"]);
    assert.equal(status, 1);
    assert.match(out, /conflict\s+Claude Code/);
  }));

test("--check exits 1 when a Claude plugin and repo skill links coexist", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["claude", "--plugin", "web"]).status, 0);
    writeClaudeRegistry(home, { "juninmd-web@skills": [{ scope: "user" }] });
    const { status, out } = run(home, ["--check"]);
    assert.equal(status, 1);
    assert.match(out, /installed and \d+ repo skill link\(s\) load the same skills/);
  }));

test("prune only removes retired repo links, not a sibling path sharing the prefix", { skip: SKIP_LINKS }, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "prune-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const skillsRoot = path.join(root, ".agents", "skills");
  const sibling = path.join(root, ".agents", "skills-extra", "kept");
  const installed = path.join(root, "installed");
  fs.mkdirSync(skillsRoot, { recursive: true });
  fs.mkdirSync(sibling, { recursive: true });
  fs.mkdirSync(installed, { recursive: true });
  fs.symlinkSync(sibling, path.join(installed, "sibling"), "dir");
  fs.symlinkSync(path.join(skillsRoot, "gone"), path.join(installed, "gone"), "dir");
  const logs = [];
  pruneStale(installed, false, (line) => logs.push(line), skillsRoot);
  assert.ok(fs.existsSync(path.join(installed, "sibling")), "a sibling outside the skills root is not ours to remove");
  assert.equal(fs.existsSync(path.join(installed, "gone")), false);
  assert.deepEqual(logs, [`prune   ${path.join(installed, "gone")} (retired skill)`]);
});

test("codex budget note fires for the full catalog and stays quiet for a small selection", () => {
  const full = codexBudgetNote(listSkills());
  assert.match(full, /^note {4}codex: the skill list for \d+ skills is about \d+ characters/);
  assert.match(full, /max_context_tokens/);
  assert.match(full, /--plugin/);
  assert.equal(codexBudgetNote(["code-review", "git-workflow"]), null);
  // The list counts names and SKILL.md paths, not only descriptions.
  const one = ["code-review"];
  assert.ok(codexSkillListChars(one, undefined, "/h/.codex") > "code-review".length + "/h/.codex/skills/code-review/SKILL.md".length);
  assert.equal(CODEX_SKILL_LIST_FALLBACK_CHARS, 8000);
});

// The README's first command is `git clone … && node .agents/tools/install.mjs --dry-run all`, with no `pnpm install`.
test("a fresh clone installs without node_modules", { skip: SKIP_LINKS }, (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fresh-clone-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const clone = path.join(root, "skills");
  for (const entry of [".agents", ".claude-plugin", "opencode", "package.json", "plugin.json"]) {
    fs.cpSync(path.join(REPO, entry), path.join(clone, entry), {
      recursive: true,
      filter: (file) => path.basename(file) !== "node_modules",
    });
  }
  const home = path.join(root, "home");
  fs.mkdirSync(home);
  const installer = path.join(clone, ".agents/tools/install.mjs");
  const runClone = (...args) => spawnSync(process.execPath, [installer, ...args], {
    env: { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, ".codex"), NODE_PATH: "" },
    encoding: "utf8",
  });
  for (const args of [["--dry-run", "all"], ["--list-plugins"], ["all"], ["--check"]]) {
    const result = runClone(...args);
    assert.equal(result.status, 0, `${args.join(" ")}: ${result.stderr}`);
  }
  assert.deepEqual(linkedSkills(home, "cursor"), listSkills());
});

test("plugins.yaml reads the same with and without the yaml package", () => {
  const text = fs.readFileSync(path.join(REPO, ".agents/plugins.yaml"), "utf8");
  assert.deepEqual(parsePlainYaml(text), YAML.parse(text));
});

test("the plain reader refuses YAML outside its subset instead of guessing", () => {
  for (const text of ["a: [1, 2]", "a: 1", "a: true", "a: |\n  b", "a: b # note", "a: &x b", "a: 'b", "a:\n  - b\n  c: d", "a: b\n  c: d", "a: b\na: c", "\ta: b"]) {
    assert.throws(() => parsePlainYaml(text), Error, JSON.stringify(text));
  }
  for (const text of ["a: b", "a: \"b: # c\"", "a: 'it''s'", "a:\n  b:\n    - c d\n    - \"e\"\nf: g-1", "# x\n\na:\n  - b\n"]) {
    assert.deepEqual(parsePlainYaml(text), YAML.parse(text), JSON.stringify(text));
  }
});
