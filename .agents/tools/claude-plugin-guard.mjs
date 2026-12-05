// Keeps each client on one install method for this repository: the global plugin
// XOR one or more context plugins, and never a plugin plus repo skill symlinks.
// Context plugins combine freely; mixing global with a context loads most skills
// twice (`security-ops` and `juninmd:security-ops`).
import fs from "node:fs";
import path from "node:path";

export function pluginId(repo) {
  const marketplace = JSON.parse(fs.readFileSync(path.join(repo, ".claude-plugin", "marketplace.json"), "utf8"));
  const plugin = JSON.parse(fs.readFileSync(path.join(repo, ".agents", ".claude-plugin", "plugin.json"), "utf8"));
  return `${plugin.name}@${marketplace.name}`;
}

export function marketplacePluginIds(repo) {
  const marketplace = JSON.parse(fs.readFileSync(path.join(repo, ".claude-plugin", "marketplace.json"), "utf8"));
  const plugin = JSON.parse(fs.readFileSync(path.join(repo, ".agents", ".claude-plugin", "plugin.json"), "utf8"));
  const suffix = `@${marketplace.name}`;
  const names = (marketplace.plugins ?? []).map((entry) => entry?.name).filter(Boolean);
  return {
    global: `${plugin.name}${suffix}`,
    contexts: names.filter((name) => name !== plugin.name).map((name) => `${name}${suffix}`),
  };
}

export function isPluginInstalled(home, id) {
  const registry = path.join(home, ".claude", "plugins", "installed_plugins.json");
  if (!fs.existsSync(registry)) return false;
  const installs = JSON.parse(fs.readFileSync(registry, "utf8")).plugins?.[id];
  return Array.isArray(installs) && installs.length > 0;
}

// Simple TOML line parser for Codex `[plugins."id"]` sections; no dependency needed.
function codexPlugins(settingsDir, ids) {
  const file = path.join(settingsDir, "config.toml");
  if (!fs.existsSync(file)) return [];
  const wanted = new Set(ids);
  const found = new Set();
  const disabled = new Set();
  let current = null;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const header = line.match(/^\[plugins\."([^"]+)"\]$/);
    if (header) {
      current = header[1];
      if (wanted.has(current)) found.add(current);
      continue;
    }
    if (/^\[/.test(line)) {
      current = null;
      continue;
    }
    if (current && /^enabled\s*=\s*false$/i.test(line)) disabled.add(current);
  }
  return [...found].filter((id) => !disabled.has(id));
}

// Directories under ~/.gemini/config/plugins/ that match one of our plugin names.
function agyPlugins(home, names) {
  // `agy plugin install https://github.com/juninmd/skills` (repo root) installs the root manifest `juninmd-skills`, which is also every skill.
  names = names.includes("juninmd") ? [...names, "juninmd-skills"] : names;
  const root = path.join(home, ".gemini", "config", "plugins");
  if (!fs.existsSync(root)) return [];
  return names.filter((name) => {
    try {
      return fs.statSync(path.join(root, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

export function installedRepoPlugins(home, repo, env = {}) {
  const ids = marketplacePluginIds(repo);
  const all = [ids.global, ...ids.contexts];
  const names = all.map((id) => id.split("@")[0]);
  const codexHome = env.CODEX_HOME || path.join(home, ".codex");
  return {
    claude: all.filter((id) => isPluginInstalled(home, id)),
    codex: codexPlugins(codexHome, all),
    agy: agyPlugins(home, names),
  };
}

export function conflicts(installed, ids) {
  const messages = [];
  const contexts = new Set(ids.contexts);
  const globalName = ids.global.split("@")[0];
  const contextNames = new Set(ids.contexts.map((id) => id.split("@")[0]));
  for (const [client, list] of [["Claude Code", installed.claude], ["Codex", installed.codex]]) {
    const global = list.includes(ids.global);
    const context = list.filter((id) => contexts.has(id));
    if (global && context.length > 0) {
      messages.push(
        `${client}: '${ids.global}' is the global plugin and conflicts with ${context.join(", ")}; keep global XOR context plugins.`,
      );
    }
  }
  if ((installed.agy.includes(globalName) || installed.agy.includes(`${globalName}-skills`)) && installed.agy.some((name) => contextNames.has(name))) {
    messages.push(
      `Antigravity: '${globalName}' is the global plugin and conflicts with ${installed.agy.filter((name) => contextNames.has(name)).join(", ")}; keep global XOR context plugins.`,
    );
  }
  return messages;
}

// Removes only links that resolve to this repo's skills; real directories and foreign links stay.
export function unlinkRepoSkills(skillsDir, skillsRoot, skills, { dryRun = false, log = console.log } = {}) {
  const root = fs.realpathSync(skillsRoot);
  let removed = 0;
  for (const name of skills) {
    const entry = path.join(skillsDir, name);
    let stat;
    try { stat = fs.lstatSync(entry); } catch { continue; }
    if (!stat.isSymbolicLink()) continue;
    let target;
    try { target = fs.realpathSync(entry); } catch { continue; }
    if (target !== path.join(root, name)) continue;
    log(`unlink  ${entry}`);
    // A junction or symlink is removed without following it; the repo skill is untouched.
    if (!dryRun) fs.rmSync(entry, { recursive: false, force: true });
    removed += 1;
  }
  return removed;
}

// Repo skill links currently installed for one client (through a junction too).
export function repoSkillLinks(skillsDir, skillsRoot) {
  if (!fs.existsSync(skillsDir)) return [];
  const root = fs.realpathSync(skillsRoot);
  const links = [];
  for (const name of fs.readdirSync(skillsDir)) {
    const entry = path.join(skillsDir, name);
    let stat;
    try { stat = fs.lstatSync(entry); } catch { continue; }
    if (!stat.isSymbolicLink()) continue;
    try {
      if (fs.realpathSync(entry) === path.join(root, name)) links.push(name);
    } catch {
      // A broken link is not one of ours.
    }
  }
  return links.sort();
}
