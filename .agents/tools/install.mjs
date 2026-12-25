// Install this repo into Claude Code, Codex, Antigravity (agy), opencode, Cursor, and Copilot CLI via symlinks, so
// every client reads the canonical source and picks up edits without a reinstall.
// Instruction and command files are links; mutable client config (Codex config.toml, Claude settings.json) is merged
// into a real file with a marked block or a key-path sidecar, so the client can write its own state without touching
// the checkout. Claude skill links are skipped (and removed) while any plugin from this marketplace is installed.
//   node .agents/tools/install.mjs [claude|codex|agy|opencode|cursor|copilot|all]... [flags: --plugin <id> --list-plugins --check --doctor [--json] --dry-run --no-config --uninstall-config]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  conflicts,
  installedRepoPlugins,
  marketplacePluginIds,
  repoSkillLinks,
  unlinkRepoSkills,
} from "./claude-plugin-guard.mjs";
import { loadPluginConfig } from "./generate-plugins.mjs";
// The yaml-free reader: the installer runs on a fresh clone, before `pnpm install`.
import { readSkill } from "../../opencode/catalog.mjs";
import { link } from "./link-files.mjs";
import { checkClientConfigs, mergeClientConfig, uninstallClientConfigs } from "./merge-client-config.mjs";
import { diagnose, formatDoctorReport } from "./doctor.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const AGENTS_ROOT = path.join(REPO, ".agents");
const SKILLS_ROOT = path.join(AGENTS_ROOT, "skills");
const HOME = os.homedir();
const ENV = process.env;
const CODEX_HOME = ENV.CODEX_HOME || path.join(HOME, ".codex");
const WINDOWS = process.platform === "win32";
const CONFIG = loadPluginConfig(REPO);

// skills: where each skill directory is linked; files: [link, target] for instruction files.
export function clientSpecs(home = HOME, env = ENV, repo = REPO) {
  const agentsRoot = path.join(repo, ".agents");
  const instructions = path.join(agentsRoot, "AGENTS.md");
  const codexHome = env.CODEX_HOME || path.join(home, ".codex");
  return {
    claude: {
      skills: path.join(home, ".claude", "skills"),
      files: [[path.join(home, ".claude", "CLAUDE.md"), instructions]],
      // Slash commands and subagents: each .md in the source dir is linked into the target dir.
      dirs: [
        [path.join(home, ".claude", "commands"), path.join(agentsRoot, "clients", "claude", "commands")],
        [path.join(home, ".claude", "agents"), path.join(agentsRoot, "clients", "claude", "agents")],
      ],
    },
    codex: {
      skills: path.join(codexHome, "skills"),
      files: [[path.join(codexHome, "AGENTS.md"), instructions]],
    },
    agy: {
      skills: path.join(home, ".gemini", "config", "skills"),
      files: [[path.join(home, ".gemini", "GEMINI.md"), instructions]],
    },
    opencode: {
      skills: path.join(home, ".config", "opencode", "skills"),
      // opencode reads global instructions from ~/.config/opencode/AGENTS.md and agents from ~/.config/opencode/agents/.
      files: [[path.join(home, ".config", "opencode", "AGENTS.md"), instructions]],
      dirs: [[path.join(home, ".config", "opencode", "agents"), path.join(agentsRoot, "clients", "opencode", "agents")]],
    },
    // Skills only: neither client has a documented global instruction file to link.
    cursor: { skills: path.join(home, ".cursor", "skills"), files: [] },
    copilot: { skills: path.join(home, ".copilot", "skills"), files: [] },
  };
}
const CLIENTS = clientSpecs(HOME, ENV, REPO);

// Codex keeps the skill list (name, SKILL.md path, and description when
// omit_skill_descriptions = false) within 2% of the context window, or 8,000
// characters when the window is unknown, and shortens descriptions first.
// A large selection then loses each description's "Use when" and "Not for" cues.
// https://learn.chatgpt.com/docs/build-skills (Codex skills, metadata budget)
export const CODEX_SKILL_LIST_FALLBACK_CHARS = 8000;

export function codexSkillListChars(skills, root = SKILLS_ROOT, codexHome = CODEX_HOME) {
  return skills.reduce((sum, name) => {
    const description = readSkill(path.join(root, name, "SKILL.md")).description;
    return sum + name.length + path.join(codexHome, "skills", name, "SKILL.md").length + description.length;
  }, 0);
}

export function codexBudgetNote(skills, root = SKILLS_ROOT, codexHome = CODEX_HOME) {
  const chars = codexSkillListChars(skills, root, codexHome);
  if (chars <= CODEX_SKILL_LIST_FALLBACK_CHARS) return null;
  return `note    codex: the skill list for ${skills.length} skills is about ${chars} characters; when the model's context window is unknown Codex keeps ${CODEX_SKILL_LIST_FALLBACK_CHARS} and shortens descriptions first. Set [skills] max_context_tokens (up to 10000) or prefer a context plugin (--plugin core, web, ...).`;
}

export function listSkills(root = SKILLS_ROOT) {
  return fs.readdirSync(root).filter((name) => fs.existsSync(path.join(root, name, "SKILL.md"))).sort();
}

function pluginRows() {
  const total = Object.values(CONFIG.contexts).reduce((count, context) => count + context.skills.length, 0);
  return [
    {
      id: `${CONFIG.global.name}@${CONFIG.marketplace.name}`,
      displayName: CONFIG.global.displayName,
      count: `All ${total} skills`,
      description: CONFIG.global.description.replaceAll("{count}", String(total)),
      skills: listSkills(),
      global: true,
    },
    ...Object.entries(CONFIG.contexts).map(([key, context]) => ({
      id: `${context.name}@${CONFIG.marketplace.name}`,
      displayName: context.displayName,
      count: String(context.skills.length),
      description: context.description,
      skills: context.skills,
      key,
      global: false,
    })),
  ];
}

// Resolves `juninmd`, `juninmd-web`, `juninmd-web@skills`, or the key `web`.
function resolveSelection(requested) {
  if (!requested.length) return { global: true, skills: listSkills() };
  const contexts = new Map(Object.entries(CONFIG.contexts).flatMap(([key, context]) => [
    [key, context],
    [context.name, context],
  ]));
  const selected = new Set();
  let global = false;
  const valid = [CONFIG.global.name, ...Object.values(CONFIG.contexts).map((context) => context.name)];
  for (const raw of requested) {
    const id = raw.trim().replace(/@skills$/, "");
    if (id === CONFIG.global.name) {
      global = true;
      continue;
    }
    const context = contexts.get(id);
    if (!context) throw new Error(`Unknown plugin '${raw}'; use ${valid.join(", ")}.`);
    for (const skill of context.skills) selected.add(skill);
  }
  if (global && selected.size > 0) {
    throw new Error(`'${CONFIG.global.name}' is the global plugin and cannot be combined with context plugins; pick global XOR context.`);
  }
  return { global, skills: global ? listSkills() : [...selected] };
}

export function pruneStale(skillsDir, dryRun, log, skillsRoot = SKILLS_ROOT) {
  if (!fs.existsSync(skillsDir)) return;
  const root = path.resolve(skillsRoot);
  for (const name of fs.readdirSync(skillsDir)) {
    const entry = path.join(skillsDir, name);
    if (!fs.lstatSync(entry).isSymbolicLink()) continue;
    const target = path.resolve(path.dirname(entry), fs.readlinkSync(entry));
    const insideRoot = target === root || target.startsWith(`${root}${path.sep}`);
    if (insideRoot && !fs.existsSync(path.join(target, "SKILL.md"))) {
      log(`prune   ${entry} (retired skill)`);
      if (!dryRun) fs.rmSync(entry, { recursive: false, force: true });
    }
  }
}

export function install(clients, { dryRun = false, config = true, requested = [], log = console.log } = {}) {
  const allSkills = listSkills();
  const selection = resolveSelection(requested);
  const stale = allSkills.filter((name) => !selection.skills.includes(name));
  const failures = [];
  const viaPlugin = [];
  for (const client of clients) {
    const spec = CLIENTS[client];
    if (!spec) throw new Error(`Unknown client '${client}'; use ${Object.keys(CLIENTS).join(", ")} or all`);
    log(`# ${client}`);
    pruneStale(spec.skills, dryRun, log);
    if (client === "codex") {
      const note = codexBudgetNote(selection.skills);
      if (note) log(note);
    }
    const installed = client === "claude" ? installedRepoPlugins(HOME, REPO, ENV) : { claude: [] };
    if (installed.claude.length > 0) {
      viaPlugin.push(client);
      unlinkRepoSkills(spec.skills, SKILLS_ROOT, allSkills, { dryRun, log });
      log(`skip    skill links: ${installed.claude.join(", ")} installed (claude plugin uninstall ${installed.claude[0]} to switch back)`);
    } else {
      // Switching contexts converges: remove repo links outside the selection first.
      unlinkRepoSkills(spec.skills, SKILLS_ROOT, stale, { dryRun, log });
      for (const name of selection.skills) link(path.join(spec.skills, name), path.join(SKILLS_ROOT, name), "dir", dryRun, log);
    }
    for (const [targetDir, sourceDir] of spec.dirs ?? []) {
      if (!fs.existsSync(sourceDir)) continue;
      for (const file of fs.readdirSync(sourceDir).filter((name) => name.endsWith(".md")).sort()) {
        try {
          link(path.join(targetDir, file), path.join(sourceDir, file), "file", dryRun, log);
        } catch (error) {
          failures.push(`${path.join(targetDir, file)}: ${error.message}`);
        }
      }
    }
    for (const [target, source] of spec.files) {
      if (!config && !source.endsWith("AGENTS.md")) continue;
      try {
        link(target, source, "file", dryRun, log);
      } catch (error) {
        failures.push(`${target}: ${error.message}`);
      }
    }
    if (config) {
      try {
        mergeClientConfig(client, { home: HOME, env: ENV, dryRun, log });
      } catch (error) {
        failures.push(`${client} config: ${error.message}`);
      }
    }
  }
  return { skills: selection.skills.length, failures, viaPlugin };
}

export function check({ log = console.log } = {}) {
  const ids = marketplacePluginIds(REPO);
  const installed = installedRepoPlugins(HOME, REPO, ENV);
  const problems = conflicts(installed, ids);
  problems.push(...checkClientConfigs({ home: HOME, env: ENV }));
  const pluginSkills = installed.claude.flatMap((id) => {
    const name = id.split("@")[0];
    if (name === CONFIG.global.name) return listSkills();
    return Object.values(CONFIG.contexts).find((context) => context.name === name)?.skills ?? [];
  });
  for (const [client, spec] of Object.entries(CLIENTS)) {
    const plugins = client in installed ? (Array.isArray(installed[client]) ? installed[client] : []) : [];
    const links = repoSkillLinks(spec.skills, SKILLS_ROOT);
    log(`${client} plugins: ${plugins.length ? plugins.join(", ") : "none"}`);
    log(`${client} repo skills: ${links.length ? `${links.length} linked` : "none"}`);
    const duplicates = links.filter((name) => pluginSkills.includes(name));
    if (client === "claude" && duplicates.length > 0) {
      problems.push(
        `Claude Code: ${installed.claude.join(", ")} installed and ${duplicates.length} repo skill link(s) load the same skills; remove one install method.`,
      );
    }
  }
  for (const message of problems) log(`conflict  ${message}`);
  return problems;
}

export function doctor({ home = HOME, env = ENV, repo = REPO, clients = Object.keys(CLIENTS) } = {}) {
  const specs = clientSpecs(home, env, repo);
  return diagnose({ clients, specs, home, env, repo });
}

const KNOWN_OPTIONS = ["--dry-run", "--no-config", "--list-plugins", "--check", "--doctor", "--json", "--uninstall-config"];

// Positional clients plus every --plugin id; parse once so a flag value is never read as a client.
function parseArgs(args) {
  const positionals = [];
  const requested = [];
  const options = new Set();
  const split = (value) => value.split(",").map((id) => id.trim()).filter(Boolean);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--plugin") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) throw new Error("--plugin needs a plugin id, for example juninmd-web.");
      requested.push(...split(value));
      index += 1;
    } else if (arg.startsWith("--plugin=")) {
      requested.push(...split(arg.slice("--plugin=".length)));
    } else if (arg.startsWith("--")) {
      options.add(arg);
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, requested, options };
}

function printPlugins(log = console.log) {
  for (const row of pluginRows()) {
    log(`${row.id.padEnd(26)} ${row.displayName.padEnd(26)} ${row.count.padEnd(16)} ${row.description}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const config = !args.includes("--no-config");
  let parsed;
  try {
    parsed = parseArgs(args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  const { positionals, requested, options } = parsed;
  const clients = !positionals.length || positionals.includes("all") ? Object.keys(CLIENTS) : positionals;
  // Reject typos before any write: `--dryrun` must never fall through to a real install.
  const unknownOption = [...options].find((option) => !KNOWN_OPTIONS.includes(option));
  if (unknownOption) {
    console.error(`Unknown option '${unknownOption}'; use ${[...KNOWN_OPTIONS, "--plugin <id>"].join(" or ")}.`);
    process.exitCode = 1;
    return;
  }
  const unknownClient = clients.find((client) => !CLIENTS[client]);
  if (unknownClient) {
    console.error(`Unknown client '${unknownClient}'; use ${[...Object.keys(CLIENTS), "all"].join(", ")}.`);
    process.exitCode = 1;
    return;
  }
  if (args.includes("--list-plugins")) return printPlugins();
  if (options.has("--json") && !options.has("--doctor")) {
    console.error("--json is only supported with --doctor.");
    process.exitCode = 1;
    return;
  }
  if (options.has("--doctor")) {
    try {
      const report = doctor({ clients });
      if (options.has("--json")) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      else console.log(formatDoctorReport(report));
      process.exitCode = report.status === "error" ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
    return;
  }
  if (args.includes("--check")) {
    process.exitCode = check().length ? 1 : 0;
    return;
  }
  if (args.includes("--uninstall-config")) {
    try {
      uninstallClientConfigs(clients, { home: HOME, env: ENV, dryRun, log: console.log });
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
    return;
  }
  try {
    resolveSelection(requested);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  try {
    const { skills, failures, viaPlugin } = install(clients, { dryRun, config, requested });
    const linked = clients.filter((client) => !viaPlugin.includes(client));
    if (linked.length) console.log(`${dryRun ? "Planned" : "Linked"} ${skills} skills into ${linked.join(", ")}.`);
    if (viaPlugin.length) console.log(`${viaPlugin.join(", ")}: skills come from a Claude Code plugin; no skill links kept.`);
    if (failures.length) {
      console.error(failures.map((line) => `FAILED  ${line}`).join("\n"));
      if (WINDOWS) console.error("File symlinks on Windows need Developer Mode or an elevated shell; rerun there to link the instruction files.");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
