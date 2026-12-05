import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { mergeClientConfig, uninstallClientConfig } from "./merge-client-config.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(TOOLS, "../..");
const SKIP = process.platform === "win32" && "symlinks need Developer Mode on Windows";

function withHome(fn) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "merge-json-"));
  try {
    return fn(home);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

const settingsPath = (home) => path.join(home, ".claude", "settings.json");

function merge(home, client = "claude") {
  return mergeClientConfig(client, { home, env: {}, repo: REPO, log: () => {} });
}

function uninstall(home, client = "claude") {
  return uninstallClientConfig(client, { home, env: {}, log: () => {} });
}

function symlink(target, link) {
  fs.mkdirSync(path.dirname(link), { recursive: true });
  fs.symlinkSync(target, link, "file");
}

test("a Claude settings symlink becomes a regular file with managed keys", { skip: SKIP }, () => withHome((home) => {
  const target = path.join(home, "old-claude.json");
  fs.writeFileSync(target, JSON.stringify({ model: "mine" }, null, 2));
  const file = settingsPath(home);
  symlink(target, file);
  merge(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  const settings = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(settings.model, "mine");
  assert.equal(settings.env.CLAUDE_CODE_SUBAGENT_MODEL, "sonnet");
  assert.ok(fs.existsSync(`${file}.juninmd-managed.json`));
  assert.ok(fs.existsSync(target), "the old target is copied, never renamed");
  const backups = fs.readdirSync(path.dirname(file)).filter((name) => name.startsWith("settings.json.juninmd-symlink.bak"));
  assert.equal(backups.length, 1);
  const backup = JSON.parse(fs.readFileSync(path.join(path.dirname(file), backups[0]), "utf8"));
  assert.equal(backup.juninmdOldSymlinkTarget, target);
  assert.equal(JSON.parse(backup.content).model, "mine");
}));

test("Claude settings keep user keys and uninstall removes only managed ones", () => withHome((home) => {
  const file = settingsPath(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ model: "mine", enabledPlugins: { "x@y": true }, env: { KEEP: "1" } }, null, 2));

  merge(home);
  let settings = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(settings.model, "mine");
  assert.equal(settings.enabledPlugins["x@y"], true);
  assert.equal(settings.env.KEEP, "1");
  assert.equal(settings.env.CLAUDE_CODE_SUBAGENT_MODEL, "sonnet");
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
  assert.ok(fs.existsSync(`${file}.juninmd-managed.json`));

  uninstall(home);
  settings = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(settings, { model: "mine", enabledPlugins: { "x@y": true }, env: { KEEP: "1" } });
  assert.ok(!fs.existsSync(`${file}.juninmd-managed.json`));
}));

test("a user edit to a managed Claude key is never overwritten or removed", () => withHome((home) => {
  merge(home);
  const file = settingsPath(home);
  const settings = JSON.parse(fs.readFileSync(file, "utf8"));
  settings.model = "user-choice";
  fs.writeFileSync(file, JSON.stringify(settings, null, 2));
  merge(home);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).model, "user-choice");
  uninstall(home);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).model, "user-choice");
}));

test("a malformed sidecar is left in place, never silently discarded", () => withHome((home) => {
  const file = settingsPath(home);
  const sidecar = `${file}.juninmd-managed.json`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "{}\n");
  fs.writeFileSync(sidecar, "{oops");
  merge(home);
  uninstall(home);
  assert.equal(fs.readFileSync(sidecar, "utf8"), "{oops");
  assert.equal(fs.readFileSync(file, "utf8"), "{}\n");
}));

test("uninstall refuses to write through a symlinked Claude settings file", { skip: SKIP }, () => withHome((home) => {
  const target = path.join(home, "old-claude.json");
  fs.writeFileSync(target, JSON.stringify({ model: "mine" }, null, 2));
  const before = fs.readFileSync(target, "utf8");
  const file = settingsPath(home);
  symlink(target, file);
  uninstall(home);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(target, "utf8"), before);
}));
