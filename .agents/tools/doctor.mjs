// Read-only installation and discovery diagnostics for every supported client.
// Each check reports ok, warn, or error with an actionable remediation hint.
import fs from "node:fs";
import path from "node:path";
import { conflicts, installedRepoPlugins, marketplacePluginIds } from "./claude-plugin-guard.mjs";
import { checkManagedConfig } from "./merge-client-config.mjs";
import { loadPluginConfig } from "./generate-plugins.mjs";

const RANK = { ok: 0, warn: 1, error: 2 };
const worst = (statuses) => statuses.reduce((current, status) => (RANK[status] > RANK[current] ? status : current), "ok");
const makeCheck = (id, status, message, hint) => (hint ? { id, status, message, hint } : { id, status, message });

function listRepoSkills(skillsRoot) {
  if (!fs.existsSync(skillsRoot)) return [];
  return fs
    .readdirSync(skillsRoot)
    .filter((name) => fs.existsSync(path.join(skillsRoot, name, "SKILL.md")))
    .sort();
}

function contextSkills(name, config, repoSkills) {
  if (!config) return [];
  if (name === config.global.name) return repoSkills;
  return Object.values(config.contexts).find((context) => context.name === name)?.skills ?? [];
}

function diagnoseSkills({ client, spec, repo, repoSkillsRoot, repoSkills, pluginList, config }) {
  const hint = `node .agents/tools/install.mjs ${client}`;
  const skillsDir = spec.skills;
  if (!fs.existsSync(skillsDir)) {
    if (pluginList.length) return makeCheck("skills", "ok", `${pluginList.length} plugin(s) installed; no repo skill links (expected)`);
    return makeCheck("skills", "warn", `${skillsDir} is missing; no skills installed`, hint);
  }
  if (!fs.statSync(skillsDir).isDirectory()) {
    return makeCheck("skills", "error", `${skillsDir} is not a directory`, hint);
  }
  const repoRootAbs = path.resolve(repoSkillsRoot);
  const repoRootReal = fs.existsSync(repoSkillsRoot) ? fs.realpathSync(repoSkillsRoot) : repoRootAbs;
  const validRepo = [];
  const validDirs = [];
  const broken = [];
  const stale = [];
  const invalid = [];
  for (const name of fs.readdirSync(skillsDir).sort()) {
    if (name.startsWith(".")) continue;
    const entry = path.join(skillsDir, name);
    let stat;
    try {
      stat = fs.lstatSync(entry);
    } catch {
      broken.push(name);
      continue;
    }
    if (stat.isSymbolicLink()) {
      let resolved;
      let targetReal;
      try {
        resolved = path.resolve(path.dirname(entry), fs.readlinkSync(entry));
        targetReal = fs.realpathSync(entry);
      } catch {
        broken.push(name);
        continue;
      }
      if (!fs.existsSync(path.join(targetReal, "SKILL.md"))) {
        broken.push(name);
        continue;
      }
      const resolvedUnderRepo = resolved === repoRootAbs || resolved.startsWith(`${repoRootAbs}${path.sep}`);
      const targetUnderRepo = targetReal === repoRootReal || targetReal.startsWith(`${repoRootReal}${path.sep}`);
      if (resolvedUnderRepo || targetUnderRepo) {
        if (repoSkills.includes(name) && targetReal === path.join(repoRootReal, name)) validRepo.push(name);
        else stale.push(name);
      } else {
        validDirs.push(name);
      }
    } else if (stat.isDirectory()) {
      if (fs.existsSync(path.join(entry, "SKILL.md"))) validDirs.push(name);
      else invalid.push(name);
    } else {
      invalid.push(name);
    }
  }
  const pluginSkills = new Set(pluginList.flatMap((id) => contextSkills(id.split("@")[0], config, repoSkills)));
  const duplicates = validRepo.filter((name) => pluginSkills.has(name));
  const problems = [];
  if (broken.length) problems.push(`broken skill link(s): ${broken.join(", ")}`);
  if (stale.length) problems.push(`stale repo skill link(s): ${stale.join(", ")}`);
  if (invalid.length) problems.push(`entries without SKILL.md: ${invalid.join(", ")}`);
  if (duplicates.length) {
    problems.push(`${pluginList.join(", ")} and ${duplicates.length} repo skill link(s) load the same skills; remove one install method`);
  }
  if (broken.length || stale.length || duplicates.length) {
    return makeCheck("skills", "error", problems.join("; "), client === "claude" && duplicates.length ? "node .agents/tools/install.mjs --check" : hint);
  }
  if (invalid.length) return makeCheck("skills", "warn", problems.join("; "), hint);
  if (validRepo.length || validDirs.length) {
    const parts = [];
    if (validRepo.length) parts.push(`${validRepo.length} repo skill link(s)`);
    if (validDirs.length) parts.push(`${validDirs.length} installed skill dir(s)`);
    if (pluginList.length) parts.push(`${pluginList.length} plugin(s)`);
    return makeCheck("skills", "ok", parts.join(", "));
  }
  if (pluginList.length) return makeCheck("skills", "ok", `${pluginList.length} plugin(s) installed; no repo skill links (expected)`);
  return makeCheck("skills", "warn", `${skillsDir} has no installed skills`, hint);
}

function diagnoseInstructions({ client, spec, repo }) {
  const hint = `node .agents/tools/install.mjs ${client}`;
  if (!spec.files.length) return makeCheck("instructions", "ok", "no global instruction file (skills-only client)");
  const results = [];
  for (const [target, source] of spec.files) {
    const sourceExists = fs.existsSync(source);
    const sourceReal = sourceExists ? fs.realpathSync(source) : path.resolve(source);
    const sourceText = sourceExists ? fs.readFileSync(source, "utf8") : null;
    if (!fs.existsSync(target) && !isSymlink(target)) {
      results.push({ status: "warn", message: `${target} is missing`, hint });
      continue;
    }
    const stat = fs.lstatSync(target);
    if (stat.isSymbolicLink()) {
      let targetReal;
      try {
        targetReal = fs.realpathSync(target);
      } catch {
        results.push({ status: "error", message: `${target} is a broken symlink`, hint });
        continue;
      }
      if (sourceExists && targetReal === sourceReal) {
        results.push({ status: "ok", message: `${target} -> .agents/AGENTS.md` });
      } else {
        results.push({ status: "error", message: `${target} points to ${targetReal}, expected ${sourceReal}`, hint });
      }
      continue;
    }
    if (stat.isFile()) {
      const text = fs.readFileSync(target, "utf8");
      if (sourceText !== null && text === sourceText) {
        results.push({ status: "ok", message: `${target} matches .agents/AGENTS.md` });
        continue;
      }
      const trimmed = text.trim();
      if (trimmed.startsWith("@") && !trimmed.includes("\n")) {
        const imported = trimmed.slice(1);
        const resolved = path.isAbsolute(imported) ? imported : path.resolve(path.dirname(target), imported);
        let importedReal = null;
        try {
          importedReal = fs.realpathSync(resolved);
        } catch {
          // A missing import target is reported below.
        }
        if (sourceExists && importedReal === sourceReal) {
          results.push({ status: "ok", message: `${target} imports .agents/AGENTS.md` });
        } else {
          results.push({ status: "error", message: `${target} imports ${resolved}, expected .agents/AGENTS.md`, hint });
        }
        continue;
      }
      results.push({ status: "error", message: `${target} differs from .agents/AGENTS.md`, hint });
      continue;
    }
    results.push({ status: "error", message: `${target} is not a file or symlink`, hint });
  }
  const status = worst(results.map((result) => result.status));
  const hints = [...new Set(results.map((result) => result.hint).filter(Boolean))];
  return makeCheck("instructions", status, results.map((result) => result.message).join("; "), hints.join("; "));
}

function isSymlink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function pluginSource(repo, base, config) {
  if (base === "juninmd-skills") return repo;
  if (config && base === config.global.name) return path.join(repo, ".agents");
  if (config) {
    const found = Object.entries(config.contexts).find(([, context]) => context.name === base);
    if (found) return path.join(repo, "plugins", found[0]);
  }
  return null;
}

function manifestFor(client, source, repo) {
  if (client === "agy" && source !== repo) return path.join(source, ".antigravity-plugin", "plugin.json");
  if (source === repo) return path.join(source, "plugin.json");
  return path.join(source, ".claude-plugin", "plugin.json");
}

function readClaudeRegistry(home) {
  const file = path.join(home, ".claude", "plugins", "installed_plugins.json");
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function diagnosePlugins({ client, repo, home, pluginList, ids, config, marketplaceError }) {
  if (marketplaceError) {
    return makeCheck("plugins", "error", "plugin marketplace manifests are missing or invalid", "pnpm run plugins:generate");
  }
  if (!pluginList.length) return makeCheck("plugins", "ok", "no plugins installed");
  const errors = [];
  const warnings = [];
  const hints = new Set();
  const installedShape = { claude: [], codex: [], agy: [] };
  if (client in installedShape) installedShape[client] = pluginList;
  for (const message of conflicts(installedShape, ids)) {
    errors.push(message);
    hints.add("node .agents/tools/install.mjs --check");
  }
  const registry = client === "claude" ? readClaudeRegistry(home) : null;
  for (const item of pluginList) {
    const base = item.split("@")[0];
    const source = pluginSource(repo, base, config);
    if (!source) {
      errors.push(`unknown plugin '${item}'`);
      hints.add("pnpm run plugins:generate");
      continue;
    }
    const manifestPath = manifestFor(client, source, repo);
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
      if (manifest.name !== base) {
        errors.push(`${manifestPath}: plugin name '${manifest.name}' does not match '${base}'`);
        hints.add("pnpm run plugins:generate");
      }
    } catch (error) {
      errors.push(`${manifestPath} is missing or invalid for '${item}': ${error.message}`);
      hints.add("pnpm run plugins:generate");
    }
    if (client === "claude") {
      const entries = registry?.plugins?.[item];
      if (!Array.isArray(entries) || entries.length === 0) {
        errors.push(`${item} is not registered in ~/.claude/plugins/installed_plugins.json`);
        hints.add("claude plugin marketplace update skills");
      } else {
        for (const entry of entries) {
          if (typeof entry?.installPath !== "string" || !entry.installPath) {
            warnings.push(`${item}: registry entry has no installPath; installed manifest could not be verified`);
            hints.add("claude plugin marketplace update skills");
            continue;
          }
          const installedManifest = path.join(entry.installPath, ".claude-plugin", "plugin.json");
          try {
            const manifest = JSON.parse(fs.readFileSync(installedManifest, "utf8"));
            if (manifest.name !== base) {
              errors.push(`${installedManifest}: plugin name '${manifest.name}' does not match '${base}'`);
              hints.add("claude plugin marketplace update skills");
            }
          } catch (error) {
            errors.push(`${installedManifest} is missing or invalid for '${item}': ${error.message}`);
            hints.add("claude plugin marketplace update skills");
          }
        }
      }
    }
    if (client === "agy") {
      const dir = path.join(home, ".gemini", "config", "plugins", item);
      const candidates = [
        path.join(dir, "plugin.json"),
        path.join(dir, ".antigravity-plugin", "plugin.json"),
        path.join(dir, ".claude-plugin", "plugin.json"),
      ];
      if (!candidates.some((file) => fs.existsSync(file))) {
        errors.push(`${dir} is missing a plugin manifest`);
        hints.add("pnpm run plugins:generate");
      }
    }
  }
  if (errors.length) return makeCheck("plugins", "error", errors.join("; "), [...hints].join("; "));
  if (warnings.length) return makeCheck("plugins", "warn", warnings.join("; "), [...hints].join("; "));
  return makeCheck("plugins", "ok", `${pluginList.length} plugin(s) registered with manifest(s) present`);
}

export function diagnose({ clients, specs, home, env, repo }) {
  const config = (() => {
    try {
      return loadPluginConfig(repo);
    } catch {
      return null;
    }
  })();
  const repoSkillsRoot = path.join(repo, ".agents", "skills");
  const repoSkills = listRepoSkills(repoSkillsRoot);
  let ids = null;
  let installed = null;
  let marketplaceError = null;
  try {
    ids = marketplacePluginIds(repo);
    installed = installedRepoPlugins(home, repo, env);
  } catch (error) {
    marketplaceError = error.message;
  }
  const report = { version: 1, status: "ok", clients: {} };
  for (const client of clients) {
    const spec = specs[client];
    const pluginList = installed?.[client] ?? [];
    const checks = [
      diagnoseSkills({ client, spec, repo, repoSkillsRoot, repoSkills, pluginList, config }),
      diagnoseInstructions({ client, spec, repo }),
      diagnosePlugins({ client, repo, home, pluginList, ids, config, marketplaceError }),
    ];
    const managed = checkManagedConfig(client, { home, env, repo });
    checks.push(makeCheck("config", managed.status, managed.message, managed.hint));
    const status = worst(checks.map((entry) => entry.status));
    report.clients[client] = { status, checks };
    report.status = worst([report.status, status]);
  }
  return report;
}

export function formatDoctorReport(report) {
  const lines = [];
  for (const [client, data] of Object.entries(report.clients)) {
    lines.push(`# ${client} (${data.status})`);
    for (const entry of data.checks) {
      lines.push(`${entry.status.padEnd(7)} ${entry.id}: ${entry.message}`);
      if (entry.hint) lines.push(`        hint: ${entry.hint}`);
    }
  }
  lines.push(`status: ${report.status}`);
  return lines.join("\n");
}
