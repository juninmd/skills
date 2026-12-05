// TOML key reading and managed-block rendering for client config files.
//
// Only key identities are read; the template body is copied verbatim, so a
// parse never drops comments or reorders the user's tables. Multi-line strings
// and arrays are tracked so a value line cannot be mistaken for a table header.

export const BLOCK_BEGIN = "# BEGIN juninmd-skills managed config";
export const BLOCK_END = "# END juninmd-skills managed config";

// Codex runtime state stays in the user portion even when the template shows it.
const RUNTIME_TABLES = new Set(["plugins", "projects"]);

function unquote(part) {
  if (part.startsWith('"') && part.endsWith('"')) {
    try { return JSON.parse(part); } catch { return part.slice(1, -1); }
  }
  if (part.startsWith("'") && part.endsWith("'")) return part.slice(1, -1);
  return part;
}

// Quoted keys may contain dots, so a path is compared as JSON, never joined.
function splitKey(raw) {
  const parts = [];
  let current = "";
  let quote = null;
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    if (quote) {
      if (quote === '"' && char === "\\") { current += char + (raw[index + 1] ?? ""); index += 1; continue; }
      if (char === quote) quote = null;
      current += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === ".") {
      parts.push(unquote(current.trim()));
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(unquote(current.trim()));
  return parts.filter(Boolean);
}

const keyOf = (segments) => JSON.stringify(segments);
const KEY_PATH = /^(?:\s*(?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+)\s*\.)*\s*(?:"(?:[^"\\]|\\.)*"|'[^']*'|[A-Za-z0-9_-]+)\s*$/;

function headerPath(line) {
  const text = line.trim();
  if (!text.startsWith("[")) return null;
  const tuple = text.startsWith("[[");
  const open = tuple ? "[[" : "[";
  const close = tuple ? "]]" : "]";
  let quote = null;
  for (let index = open.length; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (quote === '"' && char === "\\") { index += 1; continue; }
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (text.startsWith(close, index)) {
      const inner = text.slice(open.length, index);
      return KEY_PATH.test(inner) ? splitKey(inner) : null;
    }
  }
  return null;
}

function assignmentIndex(line) {
  let quote = null;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quote) {
      if (quote === '"' && char === "\\") { index += 1; continue; }
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "=") {
      return index;
    } else if (char === "#") {
      return -1;
    }
  }
  return -1;
}

// Reads only key identities. Multi-line strings and arrays are skipped so a
// value line can never be mistaken for a table header.
export function tomlStructure(text) {
  const topKeys = new Set();
  const tables = new Set();
  const tablePaths = [];
  let table = null;
  let depth = 0;
  let string = null;
  let lineStart = true;
  let firstTable = null;
  for (let index = 0; index < text.length;) {
    const char = text[index];
    if (string) {
      if (string.length === 3) {
        if (string === '"""' && char === "\\") { index += 2; continue; }
        if (text.startsWith(string, index)) { string = null; index += 3; continue; }
      } else {
        if (string === '"' && char === "\\") { index += 2; continue; }
        if (char === string) string = null;
      }
      index += 1;
      continue;
    }
    if (char === "\n") { lineStart = true; index += 1; continue; }
    if (char === "#") { while (index < text.length && text[index] !== "\n") index += 1; continue; }
    if (char === " " || char === "\t" || char === "\r") { index += 1; continue; }
    if (lineStart && depth === 0) {
      lineStart = false;
      const end = text.indexOf("\n", index);
      const line = text.slice(index, end === -1 ? text.length : end);
      if (char === "[") {
        const found = headerPath(line);
        if (found) {
          table = found;
          if (firstTable === null) firstTable = index;
          tables.add(keyOf(found));
          tablePaths.push(found);
          index = end === -1 ? text.length : end;
          continue;
        }
      }
      if (!table) {
        const equals = assignmentIndex(line);
        if (equals !== -1) {
          const key = splitKey(line.slice(0, equals));
          if (key.length) {
            topKeys.add(keyOf(key));
            // `a.b = 1` also defines table `a`; a later `[a]` would be invalid TOML.
            for (let part = 1; part < key.length; part += 1) {
              tables.add(keyOf(key.slice(0, part)));
              tablePaths.push(key.slice(0, part));
            }
          }
          index += equals + 1;
          continue;
        }
      }
      index += 1;
      continue;
    }
    if (text.startsWith('"""', index)) { string = '"""'; index += 3; continue; }
    if (text.startsWith("'''", index)) { string = "'''"; index += 3; continue; }
    if (char === '"') { string = '"'; index += 1; continue; }
    if (char === "'") { string = "'"; index += 1; continue; }
    if (char === "[" || char === "{") depth += 1;
    else if (char === "]" || char === "}") depth = Math.max(0, depth - 1);
    index += 1;
  }
  return { topKeys, tables, tablePaths, firstTable };
}

function splitTemplate(text) {
  const preamble = [];
  const sections = [];
  let current = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const header = /^\s*\[/.test(line) ? headerPath(line) : null;
    if (header && header.length) {
      current = { path: header, lines: [line] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  return { preamble, sections };
}

function topLevelKey(line) {
  if (!line.trim() || line.trim().startsWith("#")) return null;
  const equals = assignmentIndex(line);
  if (equals === -1) return null;
  const key = splitKey(line.slice(0, equals));
  return key.length ? key : null;
}

export function renderManagedBlock(templateText, structure) {
  const { preamble, sections } = splitTemplate(templateText);
  const userTables = structure.tablePaths ?? [];
  const keptPreamble = preamble.filter((line) => {
    const key = topLevelKey(line);
    return !key || !structure.topKeys.has(keyOf(key));
  });
  const keptSections = sections.filter(({ path: table }) => {
    if (!table.length || RUNTIME_TABLES.has(table[0])) return false;
    if (structure.topKeys.has(keyOf(table))) return false;
    // A user subtable also defines its parents; re-declaring the parent is at best noise.
    return !userTables.some((user) => table.every((segment, index) => user[index] === segment));
  });
  const body = [...keptPreamble, ...keptSections.flatMap(({ lines }) => lines)].join("\n").trim();
  return [BLOCK_BEGIN, body, BLOCK_END].join("\n");
}

// On migration the resolved file is mostly the repo template; strip what the
// block will own so plugin/project additions remain the user's content. Runtime
// tables are kept even when Codex wrote them through the old symlink into the
// template itself, which is the bug this migration repairs.
export function stripTemplateText(text, templateText) {
  const managed = tomlStructure(templateText);
  const tablePaths = new Set(managed.tablePaths.filter((table) => !RUNTIME_TABLES.has(table[0])).map(keyOf));
  const templateComments = new Set(splitTemplate(templateText).preamble.map((line) => line.trim()).filter(Boolean));
  const { preamble, sections } = splitTemplate(text);
  const keptPreamble = preamble.filter((line) => {
    const key = topLevelKey(line);
    if (key && managed.topKeys.has(keyOf(key))) return false;
    return !(templateComments.has(line.trim()) && line.trim().startsWith("#"));
  });
  const keptSections = sections.filter(({ path: table }) => !tablePaths.has(keyOf(table)));
  return [...keptPreamble, ...keptSections.flatMap(({ lines }) => lines)].join("\n").trim();
}
