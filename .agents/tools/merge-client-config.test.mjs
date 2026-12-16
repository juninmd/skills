import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkClientConfigs, mergeClientConfig, tomlStructure, uninstallClientConfig } from "./merge-client-config.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TOOLS, "../..");
const INSTALLER = path.join(TOOLS, "install.mjs");
const TEMPLATE = path.join(REPO, ".agents/clients/codex/config.toml");
const SKIP = process.platform === "win32" && "symlinks need Developer Mode on Windows";
const CHANGE = /^(merge|migrate|backup|symlink|link|relink|import|prune)\s/m;
function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "merge-config-"));
  try {
    return fn(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

const codexHome = (home) => path.join(home, ".codex");
const codexConfig = (home) => path.join(codexHome(home), "config.toml");
function merge(home, client = "codex", { dryRun = false, repo = REPO } = {}) {
  const lines = [];
  const result = mergeClientConfig(client, {
    home,
    env: { CODEX_HOME: codexHome(home) },
    repo,
    dryRun,
    log: (line) => lines.push(line),
  });
  return { result, out: lines.join("\n") };
}

function uninstall(home, client = "codex", { dryRun = false } = {}) {
  const lines = [];
  const result = uninstallClientConfig(client, {
    home,
    env: { CODEX_HOME: codexHome(home) },
    dryRun,
    log: (line) => lines.push(line),
  });
  return { result, out: lines.join("\n") };
}

function symlink(target, link) {
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync(target, link, "file");
}

test("fresh install writes a regular config with the managed block", () => withHome((home) => {
  const { out } = merge(home);
  const file = codexConfig(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^# BEGIN juninmd-skills managed config$/m);
  assert.match(text, /^# END juninmd-skills managed config$/m);
  assert.match(text, /^model = "gpt-6-astra"$/m);
  assert.match(text, /^\[agents\]$/m);
  assert.doesNotMatch(text, /^\[plugins\./m);
  assert.match(out, /^merge\s/m);
}));

test("a second merge leaves the bytes alone and logs ok", () => withHome((home) => {
  merge(home);
  const file = codexConfig(home);
  const first = fs.readFileSync(file, "utf8");
  const { out } = merge(home);
  assert.equal(fs.readFileSync(file, "utf8"), first);
  assert.doesNotMatch(out, CHANGE);
  assert.match(out, /^ok\s/m);
}));

test("a dry run plans the merge and writes nothing", () => withHome((home) => {
  const { out } = merge(home, "codex", { dryRun: true });
  assert.match(out, /^merge\s/m);
  assert.equal(fs.existsSync(codexConfig(home)), false);
}));

test("a dry run on a config symlink writes nothing and leaves the link", { skip: SKIP }, () => withHome((home) => {
  const file = codexConfig(home);
  symlink(TEMPLATE, file);
  const { out } = merge(home, "codex", { dryRun: true });
  assert.match(out, /symlink|migrate|merge/);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), true);
  assert.equal(fs.readlinkSync(file), TEMPLATE);
}));

test("a managed block with BEGIN but no END is left alone", () => withHome((home) => {
  const file = codexConfig(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const broken = `model = "mine"\n# BEGIN juninmd-skills managed config\n[plugins."user@marketplace"]\nenabled = true\n`;
  fs.writeFileSync(file, broken);
  const { out } = merge(home);
  assert.equal(fs.readFileSync(file, "utf8"), broken, "no user content may be dropped");
  assert.match(out, /^warn\s/m);
  const removed = uninstall(home);
  assert.equal(fs.readFileSync(file, "utf8"), broken);
  assert.match(removed.out, /^warn\s/m);
}));

test("a broken config symlink becomes a regular managed file", { skip: SKIP }, () => withHome((home) => {
  const missing = path.join(home, "missing.toml");
  symlink(missing, codexConfig(home));
  merge(home);
  const file = codexConfig(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  assert.match(fs.readFileSync(file, "utf8"), /^# BEGIN juninmd-skills managed config$/m);
  assert.ok(fs.readdirSync(codexHome(home)).some((name) => name.startsWith("config.toml.juninmd-symlink.bak")));
}));

test("migration of a symlink keeps Codex-written plugin state and backs up the target", { skip: SKIP }, () => withHome((home) => {
  const target = path.join(home, "old-codex.toml");
  fs.writeFileSync(target, `${fs.readFileSync(TEMPLATE, "utf8")}\n[plugins."juninmd-web@skills"]\nenabled = true\n`);
  const file = codexConfig(home);
  symlink(target, file);

  const { out } = merge(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^\[plugins\."juninmd-web@skills"\]$/m);
  assert.match(text, /^# BEGIN juninmd-skills managed config$/m);
  assert.ok(tomlStructure(text).topKeys.has(JSON.stringify(["model"])), "managed root keys stay root-level");
  const backups = fs.readdirSync(codexHome(home)).filter((name) => name.startsWith("config.toml.juninmd-symlink.bak"));
  assert.equal(backups.length, 1);
  assert.match(fs.readFileSync(path.join(codexHome(home), backups[0]), "utf8"), /old symlink target|old-codex\.toml/);
  assert.ok(fs.existsSync(target), "the old target is copied, never renamed");
  assert.match(out, /^migrate\s/m);
}));

test("migrating a symlink to the repo template leaves the template in place", { skip: SKIP }, () => withHome((home) => {
  const file = codexConfig(home);
  symlink(TEMPLATE, file);
  merge(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  assert.ok(fs.existsSync(TEMPLATE), "the repo template is not renamed");
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^model = "gpt-6-astra"$/m);
  assert.doesNotMatch(text, /^\[plugins\./m);
}));

test("a repo template polluted through the old symlink keeps its plugin state", { skip: SKIP }, () => withHome((home) => {
  const repo = path.join(home, "repo");
  const templateFile = path.join(repo, ".agents/clients/codex/config.toml");
  fs.mkdirSync(path.dirname(templateFile), { recursive: true });
  fs.writeFileSync(templateFile, `${fs.readFileSync(TEMPLATE, "utf8")}\n[plugins."juninmd-web@skills"]\nenabled = true\n`);
  const file = codexConfig(home);
  symlink(templateFile, file);

  const { out } = merge(home, "codex", { repo });
  const text = fs.readFileSync(file, "utf8");
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  assert.match(text, /^\[plugins\."juninmd-web@skills"\]$/m);
  assert.doesNotMatch(text, /^\[plugins\."github@openai-curated"\]$/m, "template plugin tables stay out of the block");
  assert.ok(tomlStructure(text).topKeys.has(JSON.stringify(["model"])));
  assert.ok(fs.existsSync(templateFile), "the old target is copied, never renamed");
  assert.match(out, /^migrate\s/m);
}));

test("existing user keys, comments, and plugin tables survive merge and uninstall", () => withHome((home) => {
  const file = codexConfig(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    "# my codex notes",
    'model = "my-model"',
    'approval_policy = "never"',
    "",
    '[plugins."user@marketplace"]',
    "enabled = true",
    "",
  ].join("\n"));

  merge(home);
  let text = fs.readFileSync(file, "utf8");
  assert.match(text, /^# my codex notes$/m);
  assert.match(text, /^model = "my-model"$/m);
  assert.equal(text.match(/^model\s*=/gm).length, 1, "the managed block must not repeat model");
  assert.match(text, /^\[plugins\."user@marketplace"\]$/m);
  const structure = tomlStructure(text);
  assert.ok(structure.topKeys.has(JSON.stringify(["model"])), "the user model stays root-level");
  assert.ok(structure.topKeys.has(JSON.stringify(["personality"])), "managed root keys stay root-level before user tables");
  const rerun = merge(home);
  assert.doesNotMatch(rerun.out, /^merge\s/m, "a rerun must not move or rewrite the block");

  uninstall(home);
  text = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(text, /juninmd-skills managed config/);
  assert.match(text, /^# my codex notes$/m);
  assert.match(text, /^model = "my-model"$/m);
  assert.match(text, /^approval_policy = "never"$/m);
  assert.match(text, /^\[plugins\."user@marketplace"\]$/m);
}));

test("skill descriptions stay in the Codex skill list unless the user turned them off", () => withHome((home) => {
  // Codex CLI 0.176.0+ omits descriptions by default; these skills route by description.
  merge(home);
  const file = codexConfig(home);
  assert.match(fs.readFileSync(file, "utf8"), /^\[features\][^[]*^omit_skill_descriptions = false$/ms);

  fs.writeFileSync(file, ["[features]", "omit_skill_descriptions = true", ""].join("\n"));
  merge(home);
  const text = fs.readFileSync(file, "utf8");
  assert.equal(text.match(/^omit_skill_descriptions\s*=/gm).length, 1, "the user's own choice is not duplicated");
  assert.match(text, /^omit_skill_descriptions = true$/m);
}));

test("--uninstall-config after a fresh install removes only the block and is idempotent", () => withHome((home) => {
  merge(home);
  const file = codexConfig(home);
  const first = runInstaller(home, ["codex", "--uninstall-config"]);
  assert.equal(first.status, 0, first.out);
  assert.match(first.out, /^uninstall\s/m);
  assert.doesNotMatch(fs.readFileSync(file, "utf8"), /juninmd-skills managed config/);
  const second = runInstaller(home, ["codex", "--uninstall-config"]);
  assert.equal(second.status, 0, second.out);
  assert.match(second.out, /^ok\s/m);
  assert.doesNotMatch(second.out, /^uninstall\s/m);
}));

function runInstaller(home, args) {
  const result = spawnSync(process.execPath, [INSTALLER, ...args], {
    env: { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: codexHome(home) },
    encoding: "utf8",
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

test("--check flags a config symlink and passes after the merge", { skip: SKIP }, () => withHome((home) => {
  symlink(TEMPLATE, codexConfig(home));
  assert.equal(checkClientConfigs({ home, env: { CODEX_HOME: codexHome(home) } }).length, 1);
  const before = runInstaller(home, ["--check"]);
  assert.equal(before.status, 1, before.out);
  assert.match(before.out, /still a symlink/);

  merge(home);
  assert.deepEqual(checkClientConfigs({ home, env: { CODEX_HOME: codexHome(home) } }), []);
  const after = runInstaller(home, ["--check"]);
  assert.equal(after.status, 0, after.out);
}));

test("a user subtable keeps its template parent out of the block", () => withHome((home) => {
  const file = codexConfig(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '[agents.custom]\nmodel = "x"\n');
  merge(home);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^\[agents\.custom\]$/m);
  assert.doesNotMatch(text, /^\[agents\]$/m, "the parent table would be redeclared");
}));

test("a user dotted key keeps its implicit parent table out of the block", () => withHome((home) => {
  const file = codexConfig(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'agents.default_subagent_model = "mine"\n');
  merge(home);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^agents\.default_subagent_model = "mine"$/m);
  assert.doesNotMatch(text, /^\[agents\]$/m, "the implicit parent would be redeclared");
}));

test("content appended after the block survives a rerun", () => withHome((home) => {
  merge(home);
  const file = codexConfig(home);
  fs.appendFileSync(file, '\n[projects."/work"]\ntrust_level = "trusted"\n');
  const { out } = merge(home);
  let text = fs.readFileSync(file, "utf8");
  assert.match(text, /^\[projects\."\/work"\]$/m);
  assert.match(text, /^# END juninmd-skills managed config$/m);
  assert.doesNotMatch(out, /^merge\s/m);
  uninstall(home);
  text = fs.readFileSync(file, "utf8");
  assert.match(text, /^\[projects\."\/work"\]$/m);
  assert.doesNotMatch(text, /juninmd-skills managed config/);
}));

test("tables Codex inserts before the END marker are hoisted and kept", () => withHome((home) => {
  merge(home);
  const file = codexConfig(home);
  const original = fs.readFileSync(file, "utf8");
  // Codex writes after the last parsed table, which is inside the managed block.
  const withPlugin = original.replace(
    "# END juninmd-skills managed config",
    '[plugins."juninmd-web@skills"]\nenabled = true\n# END juninmd-skills managed config',
  );
  fs.writeFileSync(file, withPlugin);
  merge(home);
  const text = fs.readFileSync(file, "utf8");
  assert.match(text, /^\[plugins\."juninmd-web@skills"\]$/m);
  const end = text.indexOf("# END juninmd-skills managed config");
  assert.ok(text.indexOf('[plugins."juninmd-web@skills"]') > end, "plugin table must sit outside the block after a rerun");
  const again = merge(home);
  assert.equal(fs.readFileSync(file, "utf8"), text);
  assert.match(again.out, /^ok\s/m);
  const removed = uninstall(home);
  assert.match(removed.out, /^uninstall\s/m);
  const leftover = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(leftover, /juninmd-skills managed config/);
  assert.match(leftover, /^\[plugins\."juninmd-web@skills"\]$/m);
}));
