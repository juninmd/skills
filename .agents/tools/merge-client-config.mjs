// Managed install for mutable client config (Codex rewrites config.toml).
//
// A TOML parse/serialize round trip drops comments and reorders tables, and both
// Codex and the user add `[plugins.*]` / `[projects.*]` sections we must not
// disturb. So the repo template goes into a marked block: everything outside
// stays byte-stable, reruns replace the block in place, uninstall deletes it,
// and TOML is read only to decide which template keys would duplicate the user's
// own. Claude `settings.json` uses the same idea with a key-path sidecar.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import {
  SIDECAR_SUFFIX,
  getAtPath,
  leafPaths,
  mergeJsonSettings,
  readSidecar,
  stripJsonTemplate,
  uninstallJsonSettings,
} from "./merge-json-settings.mjs";
import {
  BLOCK_BEGIN,
  BLOCK_END,
  renderManagedBlock,
  stripTemplateText,
  tomlStructure,
} from "./merge-toml-format.mjs";
import { writeConfigAtomic } from "./atomic-write.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export { BLOCK_BEGIN, BLOCK_END, renderManagedBlock, stripTemplateText, tomlStructure };

const CONFIGS = {
  codex: { file: codexConfigPath, template: "clients/codex/config.toml", kind: "toml" },
  claude: { file: claudeSettingsPath, template: "clients/claude/settings.json", kind: "json" },
};

export function codexConfigPath(home = os.homedir(), env = process.env) {
  return path.join(env.CODEX_HOME || path.join(home, ".codex"), "config.toml");
}

export function claudeSettingsPath(home = os.homedir()) {
  return path.join(home, ".claude", "settings.json");
}

const isSymlink = (file) => {
  try { return fs.lstatSync(file).isSymbolicLink(); } catch { return false; }
};

function samePath(a, b) {
  try { return fs.realpathSync(a) === fs.realpathSync(b); } catch { return path.resolve(a) === path.resolve(b); }
}

function extractBlock(text) {
  const lines = text.split("\n");
  const begin = lines.findIndex((line) => line.trim() === BLOCK_BEGIN);
  const end = lines.findIndex((line) => line.trim() === BLOCK_END);
  if (begin === -1) return { found: false, broken: end !== -1, before: text, interior: "", after: "" };
  if (end < begin) return { found: false, broken: true, before: text, interior: "", after: "" };
  return {
    found: true,
    before: lines.slice(0, begin).join("\n"),
    interior: lines.slice(begin + 1, end).join("\n"),
    after: lines.slice(end + 1).join("\n"),
  };
}

function userPortion(...parts) {
  return parts
    .map((part) => String(part ?? "").replace(/^\n+/, "").replace(/\s+$/, ""))
    .filter((part) => part.trim().length > 0)
    .join("\n\n");
}

// Codex inserts new tables after the last parsed table, which is *inside* the
// managed block (before the END marker). Hoist anything that is not in the
// template out of the interior so a rerun and uninstall keep that state.
function userContent(extracted, templateText) {
  const preserved = extracted.found && extracted.interior
    ? stripTemplateText(extracted.interior, templateText)
    : "";
  return userPortion(extracted.before, preserved, extracted.after);
}

// A TOML file has no way back to the root table, so the block must sit after the
// user's root keys and before the first table: root template keys then stay root
// keys, and user tables still start fresh after the block.
function composeBlock(userText, structure, block) {
  const offset = structure.firstTable ?? userText.length;
  const head = userText.slice(0, offset).replace(/\s+$/, "");
  const tail = userText.slice(offset).replace(/^\n+/, "").replace(/\s+$/, "");
  const text = `${head}${head ? "\n\n" : ""}${block}\n${tail ? `\n${tail}` : ""}`;
  return text.endsWith("\n") ? text : `${text}\n`;
}

export function mergeToml(file, { templateText, initialText, dryRun = false, log = console.log }) {
  const existing = initialText ?? (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
  const extracted = extractBlock(existing);
  if (extracted.broken) {
    log(`warn    ${file}: managed block markers are incomplete; leaving the file alone`);
    return { changed: false, skipped: true };
  }
  const { found } = extracted;
  const userText = userContent(extracted, templateText);
  const structure = tomlStructure(userText);
  const next = composeBlock(userText, structure, renderManagedBlock(templateText, structure));
  if (found && next === existing) {
    log(`ok      ${file}`);
    return { changed: false };
  }
  log(`merge   ${file}`);
  if (dryRun) return { changed: true };
  // dry-run leaves an existing symlink in place; never write through one.
  if (isSymlink(file)) throw new Error(`${file} is still a symlink; refusing to write through it.`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeConfigAtomic(file, next);
  return { changed: true };
}

export function uninstallToml(file, { templateText = "", dryRun = false, log = console.log } = {}) {
  if (!fs.existsSync(file) && !isSymlink(file)) {
    log(`ok      ${file}`);
    return { changed: false };
  }
  if (isSymlink(file)) {
    log(`warn    ${file}: still a symlink; rerun node .agents/tools/install.mjs codex to migrate it first`);
    return { changed: false };
  }
  const existing = fs.readFileSync(file, "utf8");
  const extracted = extractBlock(existing);
  if (extracted.broken) {
    log(`warn    ${file}: managed block markers are incomplete; leaving the file alone`);
    return { changed: false, skipped: true };
  }
  if (!extracted.found) {
    log(`ok      ${file}`);
    return { changed: false };
  }
  const rest = userContent(extracted, templateText);
  const next = rest ? `${rest.replace(/\s+$/, "")}\n` : "";
  log(`uninstall ${file}`);
  if (!dryRun) writeConfigAtomic(file, next);
  return { changed: true };
}

function backupPath(file) {
  const base = `${file}.juninmd-symlink.bak`;
  if (!fs.existsSync(base)) return base;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${base}-${stamp}`;
}

function backupText(target, content, kind) {
  if (kind === "toml") return `# old symlink target: ${target}\n${content}`;
  // JSON has no comments, so keep the target and the raw copy inside one valid JSON document.
  return `${JSON.stringify({ juninmdOldSymlinkTarget: target, content }, null, 2)}\n`;
}

function migrateSymlink(file, templateFile, convert, { dryRun, log, kind }) {
  const target = fs.readlinkSync(file);
  const resolved = path.resolve(path.dirname(file), target);
  let content;
  try {
    content = fs.readFileSync(resolved, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") {
      log(`warn    ${file}: symlink target ${target} is unreadable; leaving it alone`);
      return null;
    }
    content = ""; // a broken symlink has no content to preserve
  }
  const fromRepo = samePath(resolved, templateFile);
  const text = convert(content, fromRepo);
  const backup = backupPath(file);
  log(`symlink ${file} -> ${target}`);
  log(`backup  ${file} -> ${backup}`);
  log(`migrate ${file} (regular file; old symlink target ${target})`);
  if (!fromRepo) log(`warn    ${file}: the symlink did not point at this repo; its content was copied and backed up`);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(backup, backupText(target, content, kind), { mode: 0o600 });
    fs.rmSync(file, { force: true });
  }
  return { text };
}

export function mergeClientConfig(client, { home = os.homedir(), env = process.env, repo = REPO, dryRun = false, log = console.log } = {}) {
  const spec = CONFIGS[client];
  if (!spec) return { skipped: true };
  const file = spec.file(home, env);
  const templateFile = path.join(repo, ".agents", spec.template);
  const templateText = fs.readFileSync(templateFile, "utf8");
  let initialText;
  if (isSymlink(file)) {
    const migrated = migrateSymlink(
      file,
      templateFile,
      spec.kind === "toml"
        ? (content, fromRepo) => (fromRepo ? stripTemplateText(content, templateText) : content)
        : (content, fromRepo) => (fromRepo ? JSON.stringify(stripJsonTemplate(content, JSON.parse(templateText)), null, 2) : content),
      { dryRun, log, kind: spec.kind },
    );
    if (!migrated) return { changed: false, skipped: true };
    initialText = migrated.text;
  }
  if (spec.kind === "toml") return mergeToml(file, { templateText, initialText, dryRun, log });
  return mergeJsonSettings({
    file,
    template: JSON.parse(templateText),
    initialText,
    sidecar: `${file}${SIDECAR_SUFFIX}`,
    dryRun,
    log,
  });
}

export function uninstallClientConfig(client, { home = os.homedir(), env = process.env, repo = REPO, dryRun = false, log = console.log } = {}) {
  const spec = CONFIGS[client];
  if (!spec) return { skipped: true };
  const file = spec.file(home, env);
  if (spec.kind === "toml") {
    const templateText = fs.readFileSync(path.join(repo, ".agents", spec.template), "utf8");
    return uninstallToml(file, { templateText, dryRun, log });
  }
  return uninstallJsonSettings({ file, sidecar: `${file}${SIDECAR_SUFFIX}`, dryRun, log });
}

export function uninstallClientConfigs(clients, options = {}) {
  for (const client of clients) {
    if (CONFIGS[client]) uninstallClientConfig(client, options);
  }
}

export function checkClientConfigs({ home = os.homedir(), env = process.env } = {}) {
  const problems = [];
  for (const [client, spec] of Object.entries(CONFIGS)) {
    const file = spec.file(home, env);
    if (isSymlink(file)) {
      problems.push(`${file} is still a symlink from an old install; rerun node .agents/tools/install.mjs ${client} to migrate it to a managed block.`);
    }
  }
  return problems;
}

// Read-only diagnostic for the installer's managed config block.
export function checkManagedConfig(client, { home = os.homedir(), env = process.env, repo = REPO } = {}) {
  const spec = CONFIGS[client];
  if (!spec) return { status: "ok", message: "no managed config for this client" };
  const file = spec.file(home, env);
  const hint = `node .agents/tools/install.mjs ${client}`;
  if (isSymlink(file)) {
    return { status: "error", message: `${file} is still a symlink from an old install`, hint };
  }
  if (!fs.existsSync(file)) {
    return { status: "warn", message: `${file} is missing`, hint };
  }
  const templateFile = path.join(repo, ".agents", spec.template);
  const templateText = fs.readFileSync(templateFile, "utf8");
  if (spec.kind === "toml") {
    const existing = fs.readFileSync(file, "utf8");
    const extracted = extractBlock(existing);
    if (extracted.broken) {
      return { status: "error", message: `${file}: managed block markers are incomplete`, hint };
    }
    if (!extracted.found) {
      return { status: "warn", message: `${file}: managed block is missing`, hint };
    }
    const userText = userContent(extracted, templateText);
    const structure = tomlStructure(userText);
    const expected = composeBlock(userText, structure, renderManagedBlock(templateText, structure));
    if (expected !== existing) {
      return { status: "warn", message: `${file}: managed block differs from .agents/${spec.template}`, hint };
    }
    return { status: "ok", message: `${file}: managed block matches .agents/${spec.template}` };
  }
  const sidecar = `${file}${SIDECAR_SUFFIX}`;
  if (!fs.existsSync(sidecar)) {
    return { status: "warn", message: `${sidecar} is missing; managed settings are not installed`, hint };
  }
  const previous = readSidecar(sidecar);
  if (previous.invalid) {
    return { status: "error", message: `${sidecar} is unreadable`, hint };
  }
  let settings;
  try {
    settings = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return { status: "error", message: `${file} is not valid JSON: ${error.message}`, hint };
  }
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return { status: "error", message: `${file} must contain a JSON object`, hint };
  }
  const template = JSON.parse(templateText);
  const templateValues = new Map(leafPaths(template).map(({ path: segments, value }) => [JSON.stringify(segments), value]));
  for (const entry of previous.keys) {
    const current = getAtPath(settings, entry.path);
    if (!current.found || !isDeepStrictEqual(current.value, entry.value)) {
      return { status: "warn", message: `${file}: managed key ${JSON.stringify(entry.path)} is missing or changed`, hint };
    }
    const expected = templateValues.get(JSON.stringify(entry.path));
    if (expected !== undefined && !isDeepStrictEqual(entry.value, expected)) {
      return { status: "warn", message: `${file}: managed key ${JSON.stringify(entry.path)} is stale`, hint };
    }
  }
  return { status: "ok", message: `${file}: managed settings present (${previous.keys.length} key(s))` };
}
