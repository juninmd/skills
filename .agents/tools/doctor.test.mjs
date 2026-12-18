import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { doctor } from "./install.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TOOLS, "../..");
const INSTALLER = path.join(TOOLS, "install.mjs");
const CLIENTS = ["claude", "codex", "agy", "opencode", "cursor", "copilot"];
const SKIP_LINKS = process.platform === "win32" && "file symlinks need Developer Mode on Windows";

function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "doctor-test-"));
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
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, out: `${result.stdout}${result.stderr}` };
}

function doctorJson(home, args = []) {
  const result = run(home, ["--doctor", "--json", ...args]);
  let report;
  assert.doesNotThrow(() => {
    report = JSON.parse(result.stdout);
  }, `stdout must be pure JSON: ${result.stdout}${result.stderr}`);
  return { ...result, report };
}

function checkOf(client, id) {
  return client.checks.find((entry) => entry.id === id);
}

function writeClaudeRegistry(home, plugins) {
  const file = path.join(home, ".claude", "plugins", "installed_plugins.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ version: 2, plugins }));
}

test("--doctor --json emits clean structured JSON for every client on a fresh home", () =>
  withHome((home) => {
    const { status, report, stderr } = doctorJson(home);
    assert.equal(status, 0);
    assert.equal(stderr, "");
    assert.equal(report.version, 1);
    assert.equal(report.status, "warn");
    assert.deepEqual(Object.keys(report.clients), CLIENTS);
    for (const client of CLIENTS) {
      const data = report.clients[client];
      assert.equal(data.status, "warn", client);
      assert.deepEqual(data.checks.map((entry) => entry.id), ["skills", "instructions", "plugins", "config"]);
      assert.equal(checkOf(data, "skills").status, "warn");
      assert.match(checkOf(data, "skills").hint, new RegExp(`install\\.mjs ${client}`));
      assert.equal(checkOf(data, "plugins").status, "ok");
    }
  }));

test("--doctor reports ok for every client after a full install", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const installed = run(home, CLIENTS);
    assert.equal(installed.status, 0, installed.out);
    const { status, report } = doctorJson(home);
    assert.equal(status, 0);
    assert.equal(report.status, "ok");
    for (const client of CLIENTS) {
      const data = report.clients[client];
      assert.equal(data.status, "ok", `${client}: ${JSON.stringify(data.checks)}`);
      assert.equal(checkOf(data, "skills").status, "ok");
      assert.equal(checkOf(data, "instructions").status, "ok");
    }
  }));

test("--doctor human output names each client and its status", () =>
  withHome((home) => {
    const result = run(home, ["--doctor", "claude"]);
    assert.equal(result.status, 0, result.out);
    assert.match(result.stdout, /^# claude \(warn\)$/m);
    assert.match(result.stdout, /^warn\s+skills:/m);
    assert.match(result.stdout, /hint: node \.agents\/tools\/install\.mjs claude/);
    assert.match(result.stdout, /^status: warn$/m);
  }));

test("--doctor reports a broken skill symlink as an error with a remediation hint", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["claude"]).status, 0);
    const skillsDir = path.join(home, ".claude", "skills");
    const link = path.join(skillsDir, "starting-dev");
    fs.rmSync(link);
    fs.symlinkSync(path.join(REPO, ".agents", "skills", "retired-skill"), link);
    const { status, report } = doctorJson(home, ["claude"]);
    assert.equal(status, 1);
    assert.equal(report.clients.claude.status, "error");
    const skills = checkOf(report.clients.claude, "skills");
    assert.equal(skills.status, "error");
    assert.match(skills.message, /broken skill link\(s\): starting-dev/);
    assert.match(skills.hint, /install\.mjs claude/);
  }));

test("--doctor reports a repo skill link with the wrong target as stale", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const skillsDir = path.join(home, ".claude", "skills");
    fs.mkdirSync(skillsDir, { recursive: true });
    fs.symlinkSync(path.join(REPO, ".agents", "skills", "code-review"), path.join(skillsDir, "starting-dev"), "dir");
    const { status, report } = doctorJson(home, ["claude"]);
    assert.equal(status, 1);
    const skills = checkOf(report.clients.claude, "skills");
    assert.equal(skills.status, "error");
    assert.match(skills.message, /stale repo skill link\(s\): starting-dev/);
  }));

test("--doctor accepts matching instruction copies and import stubs, and flags mismatches", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["claude"]).status, 0);
    const file = path.join(home, ".claude", "CLAUDE.md");
    const canonical = fs.readFileSync(path.join(REPO, ".agents", "AGENTS.md"), "utf8");
    fs.rmSync(file);
    fs.writeFileSync(file, canonical);
    let result = doctorJson(home, ["claude"]);
    assert.equal(checkOf(result.report.clients.claude, "instructions").status, "ok");
    assert.match(checkOf(result.report.clients.claude, "instructions").message, /matches \.agents\/AGENTS\.md/);

    fs.writeFileSync(file, `@${path.join(REPO, ".agents", "AGENTS.md")}\n`);
    result = doctorJson(home, ["claude"]);
    assert.equal(checkOf(result.report.clients.claude, "instructions").status, "ok");
    assert.match(checkOf(result.report.clients.claude, "instructions").message, /imports \.agents\/AGENTS\.md/);

    fs.writeFileSync(file, "custom instructions\n");
    result = doctorJson(home, ["claude"]);
    assert.equal(result.status, 1);
    assert.equal(checkOf(result.report.clients.claude, "instructions").status, "error");
    assert.match(checkOf(result.report.clients.claude, "instructions").message, /differs from \.agents\/AGENTS\.md/);
  }));

test("--doctor detects a drifted Codex managed block and broken markers", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["codex"]).status, 0);
    const file = path.join(home, ".codex", "config.toml");
    const original = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, original.replace('model = "gpt-6-astra"', 'model = "stale-model"'));
    let result = doctorJson(home, ["codex"]);
    assert.equal(result.status, 0);
    assert.equal(result.report.clients.codex.status, "warn");
    assert.equal(checkOf(result.report.clients.codex, "config").status, "warn");
    assert.match(checkOf(result.report.clients.codex, "config").message, /managed block differs/);

    fs.writeFileSync(file, original.replace("# END juninmd-skills managed config\n", ""));
    result = doctorJson(home, ["codex"]);
    assert.equal(result.status, 1);
    assert.equal(checkOf(result.report.clients.codex, "config").status, "error");
    assert.match(checkOf(result.report.clients.codex, "config").message, /markers are incomplete/);
  }));

test("--doctor verifies Claude managed settings keys against the sidecar", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    assert.equal(run(home, ["claude"]).status, 0);
    const file = path.join(home, ".claude", "settings.json");
    const settings = JSON.parse(fs.readFileSync(file, "utf8"));
    settings.outputStyle = "changed-by-user";
    fs.writeFileSync(file, JSON.stringify(settings, null, 2));
    const { status, report } = doctorJson(home, ["claude"]);
    assert.equal(status, 0);
    assert.equal(checkOf(report.clients.claude, "config").status, "warn");
    assert.match(checkOf(report.clients.claude, "config").message, /managed key/);
  }));

test("--doctor accepts an installed Claude plugin whose manifest is present", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const pluginDir = path.join(home, ".claude", "plugins", "cache", "skills", "juninmd-web", "1.0.0");
    fs.mkdirSync(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    fs.writeFileSync(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "juninmd-web", version: "2.18.1" }),
    );
    writeClaudeRegistry(home, {
      "juninmd-web@skills": [{ scope: "user", installPath: pluginDir, version: "2.18.1" }],
    });
    assert.equal(run(home, ["claude"]).status, 0);
    const { status, report } = doctorJson(home, ["claude"]);
    assert.equal(status, 0, JSON.stringify(report));
    assert.equal(report.clients.claude.status, "ok");
    assert.equal(checkOf(report.clients.claude, "plugins").status, "ok");
    assert.equal(checkOf(report.clients.claude, "skills").status, "ok");
  }));

test("--doctor reports a missing installed Claude plugin manifest", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const pluginDir = path.join(home, ".claude", "plugins", "cache", "skills", "juninmd-web", "1.0.0");
    fs.mkdirSync(pluginDir, { recursive: true });
    writeClaudeRegistry(home, {
      "juninmd-web@skills": [{ scope: "user", installPath: pluginDir, version: "2.18.1" }],
    });
    assert.equal(run(home, ["claude"]).status, 0);
    const { status, report } = doctorJson(home, ["claude"]);
    assert.equal(status, 1);
    const plugins = checkOf(report.clients.claude, "plugins");
    assert.equal(plugins.status, "error");
    assert.match(plugins.message, /plugin\.json is missing or invalid/);
    assert.match(plugins.hint, /claude plugin marketplace update skills/);
  }));

test("--doctor diagnoses Codex plugin registration and Antigravity plugin manifests", { skip: SKIP_LINKS }, () =>
  withHome((home) => {
    const codexDir = path.join(home, ".codex");
    fs.mkdirSync(codexDir, { recursive: true });
    fs.writeFileSync(
      path.join(codexDir, "config.toml"),
      '[plugins."juninmd-web@skills"]\nenabled = true\n',
    );
    assert.equal(run(home, ["codex"]).status, 0);
    fs.rmSync(path.join(home, ".codex", "skills"), { recursive: true, force: true });
    let result = doctorJson(home, ["codex"]);
    assert.equal(result.report.clients.codex.status, "ok", JSON.stringify(result.report.clients.codex.checks));
    assert.equal(checkOf(result.report.clients.codex, "plugins").status, "ok");

    const agyDir = path.join(home, ".gemini", "config", "plugins", "juninmd-web");
    fs.mkdirSync(agyDir, { recursive: true });
    result = doctorJson(home, ["agy"]);
    assert.equal(result.status, 1);
    const plugins = checkOf(result.report.clients.agy, "plugins");
    assert.equal(plugins.status, "error");
    assert.match(plugins.message, /missing a plugin manifest/);
  }));

test("--doctor can be called directly with an isolated home", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "doctor-direct-"));
  try {
    const report = doctor({ home, env: { CODEX_HOME: path.join(home, ".codex") }, clients: ["cursor"] });
    assert.equal(report.clients.cursor.status, "warn");
    assert.equal(checkOf(report.clients.cursor, "instructions").status, "ok");
    assert.match(checkOf(report.clients.cursor, "instructions").message, /skills-only client/);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("--json without --doctor is rejected", () =>
  withHome((home) => {
    const result = run(home, ["--json"]);
    assert.equal(result.status, 1);
    assert.match(result.out, /--json is only supported with --doctor/);
    assert.deepEqual(fs.readdirSync(home), []);
  }));
