// Reads the canonical skill catalog for the OpenCode plugin.
//
// OpenCode hands the plugin the raw directory tree, so this module owns the
// only interpretation of SKILL.md and agent frontmatter. It runs inside the
// OpenCode server, where repository devDependencies (such as `yaml`) are not
// resolvable, so it parses the subset of YAML this repository actually writes
// and fails loudly on anything else. The tests compare it against `yaml` for
// every file in the catalog.

import fs from "node:fs";
import path from "node:path";

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FIELD = /^([A-Za-z0-9_.-]+):(.*)$/;
const LIST_ENTRY = /^(\s*)-\s+(.*)$/;

function indentOf(line) {
  return line.length - line.trimStart().length;
}

function stripQuotes(value) {
  const text = value.trim();
  if (text.length < 2) return text;
  const first = text[0];
  const last = text.at(-1);
  if (first === last && (first === '"' || first === "'")) {
    const inner = text.slice(1, -1);
    return first === '"' ? inner.replace(/\\"/g, '"').replace(/\\\\/g, "\\") : inner.replace(/''/g, "'");
  }
  return text;
}

function foldLines(lines) {
  const parts = [];
  for (const line of lines) {
    if (!line.trim()) {
      parts.push("\n");
      continue;
    }
    if (parts.length && parts.at(-1) !== "\n") parts.push(" ");
    parts.push(line.trim());
  }
  return parts.join("");
}

function readBlockScalar(indicator, lines) {
  const indents = lines.filter((line) => line.trim()).map(indentOf);
  const indent = indents.length ? Math.min(...indents) : 0;
  const content = lines.map((line) => line.slice(indent));
  const text = indicator[0] === "|" ? content.join("\n") : foldLines(content);
  const chomp = indicator[1] ?? "";
  if (chomp === "-") return text.replace(/\n+$/, "");
  if (chomp === "+") return `${text}\n`;
  return `${text.replace(/\n+$/, "")}\n`;
}

function readNested(lines, source, key) {
  const first = lines.find((line) => line.trim());
  if (!first) return "";
  if (/^\s*-(\s|$)/.test(first)) {
    const items = [];
    let current;
    const entryIndent = indentOf(first);
    for (const line of lines) {
      if (!line.trim()) continue;
      const entry = LIST_ENTRY.exec(line);
      if (entry && indentOf(line) === entryIndent) {
        current = {};
        items.push(current);
        const pair = FIELD.exec(entry[2].trim());
        if (!pair) throw new Error(`${source}: unsupported list entry under ${key}`);
        current[pair[1]] = stripQuotes(pair[2]);
        continue;
      }
      const pair = FIELD.exec(line.trim());
      if (!pair || !current) throw new Error(`${source}: unsupported nested line under ${key}`);
      current[pair[1]] = stripQuotes(pair[2]);
    }
    return items;
  }
  const map = {};
  for (const line of lines) {
    if (!line.trim()) continue;
    const pair = FIELD.exec(line.trim());
    if (!pair) throw new Error(`${source}: unsupported nested line under ${key}`);
    map[pair[1]] = stripQuotes(pair[2]);
  }
  return map;
}

export function parseFrontmatter(text, source = "frontmatter") {
  const match = FRONTMATTER.exec(text);
  if (!match) throw new Error(`${source}: missing or invalid YAML frontmatter`);

  const lines = match[1].split(/\r?\n/);
  const metadata = {};
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith("#")) {
      index += 1;
      continue;
    }
    const field = FIELD.exec(line);
    if (!field) throw new Error(`${source}: unsupported frontmatter on line ${index + 1}`);

    const [, key, rawValue] = field;
    const value = rawValue.trim();
    index += 1;

    if (value === "" || /^[|>][+-]?$/.test(value) || /^[|>]/.test(value)) {
      if (value && !/^[|>][+-]?$/.test(value)) {
        throw new Error(`${source}: unsupported block indicator for ${key}`);
      }
      const nested = [];
      while (index < lines.length && (!lines[index].trim() || lines[index] !== lines[index].trimStart())) {
        nested.push(lines[index]);
        index += 1;
      }
      metadata[key] = value === "" ? readNested(nested, source, key) : readBlockScalar(value, nested);
      continue;
    }

    metadata[key] = stripQuotes(value);
  }

  return { metadata, body: text.slice(match[0].length) };
}

export function readSkill(file) {
  const text = fs.readFileSync(file, "utf8");
  const { metadata, body } = parseFrontmatter(text, file);
  const name = path.basename(path.dirname(file));

  if (metadata.name !== name) {
    throw new Error(`${file}: frontmatter name "${metadata.name}" does not match its folder`);
  }
  if (typeof metadata.description !== "string" || !metadata.description.trim()) {
    throw new Error(`${file}: missing description`);
  }

  return {
    id: name,
    name,
    description: metadata.description.trim(),
    path: path.resolve(file),
    content: body.trim(),
  };
}

export function readAgent(file) {
  const text = fs.readFileSync(file, "utf8");
  const { metadata, body } = parseFrontmatter(text, file);

  return {
    id: path.basename(file, ".md"),
    description: typeof metadata.description === "string" ? metadata.description.trim() : "",
    mode: metadata.mode === "primary" ? "primary" : "subagent",
    system: body.trim(),
    permissions: Array.isArray(metadata.permissions) ? metadata.permissions : undefined,
  };
}

function listMarkdown(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => path.join(directory, entry.name))
    .sort((left, right) => left.localeCompare(right));
}

export function loadCatalog(agentsRoot) {
  const skillsDirectory = path.join(agentsRoot, "skills");
  if (!fs.existsSync(skillsDirectory)) {
    throw new Error(`${agentsRoot}: no skills directory; point the plugin at a checkout of juninmd/skills`);
  }

  const skills = fs
    .readdirSync(skillsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => readSkill(path.join(skillsDirectory, entry.name, "SKILL.md")))
    .sort((left, right) => left.id.localeCompare(right.id));

  const agents = listMarkdown(path.join(agentsRoot, "clients", "opencode", "agents")).map(readAgent);

  return { skills, agents };
}

// Filters the catalog for the plugin ids in `options.plugins`. Empty means the
// global plugin; a context id narrows it to that context's skills.
export function selectSkills(skills, contexts, requested) {
  const globalName = contexts?.global ?? "juninmd";
  // Accept both contexts.json ({ global, plugins }) and a bare plugin map.
  const plugins = contexts?.plugins && typeof contexts.plugins === "object" ? contexts.plugins : contexts ?? {};
  const raw = requested == null ? [] : Array.isArray(requested) ? requested : [requested];
  const ids = raw.map((value) => String(value).trim().replace(/@skills$/, "")).filter(Boolean);
  if (ids.length === 0) return skills;
  if (ids.every((id) => id === globalName)) return skills;

  const selected = new Set();
  let hasContext = false;
  for (const id of ids) {
    if (id === globalName) continue;
    if (!Object.hasOwn(plugins, id)) {
      throw new Error(`Unknown plugin '${id}'; use ${[globalName, ...Object.keys(plugins)].join(", ")}.`);
    }
    hasContext = true;
    for (const skill of plugins[id]) selected.add(skill);
  }
  if (ids.includes(globalName) && hasContext) {
    throw new Error(`'${globalName}' is the global plugin and cannot be combined with context plugins; pick global XOR context.`);
  }
  return skills.filter((skill) => selected.has(skill.id));
}
