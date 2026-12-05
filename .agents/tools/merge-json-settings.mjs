// Managed settings for a mutable JSON client file (Claude Code writes settings.json).
//
// JSON has no comments, so the Codex block pattern does not apply. Installer
// ownership is recorded in a sidecar listing the key paths it inserted and the
// value it wrote. A key the user edits becomes the user's key (it is never
// overwritten and uninstall leaves it), and the file is only serialized when a
// managed key actually changes. The file is never symlinked.

import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { writeConfigAtomic } from "./atomic-write.mjs";

export const SIDECAR_SUFFIX = ".juninmd-managed.json";

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const pathKey = (segments) => JSON.stringify(segments);
const UNSAFE_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);
const safePath = (path) => Array.isArray(path) && path.length > 0 && path.every((segment) => typeof segment === "string" && !UNSAFE_SEGMENTS.has(segment));
const isSymlink = (file) => {
  try { return fs.lstatSync(file).isSymbolicLink(); } catch { return false; }
};

// Only leaf paths are recorded; an object is a container we recurse into.
export function leafPaths(value, prefix = [], out = []) {
  if (isObject(value) && Object.keys(value).length > 0) {
    for (const [key, child] of Object.entries(value)) leafPaths(child, [...prefix, key], out);
  } else {
    out.push({ path: prefix, value });
  }
  return out;
}

export function getAtPath(root, segments) {
  let node = root;
  for (const key of segments) {
    if (!isObject(node) || !(key in node)) return { found: false };
    node = node[key];
  }
  return { found: true, value: node };
}

function parentAt(root, segments) {
  let node = root;
  for (const key of segments.slice(0, -1)) {
    if (!isObject(node[key])) return undefined;
    node = node[key];
  }
  return node;
}

export function deleteAtPath(root, segments) {
  const parent = parentAt(root, segments);
  if (!parent || !(segments.at(-1) in parent)) return false;
  delete parent[segments.at(-1)];
  return true;
}

function setAtPath(root, segments, value) {
  const parent = parentAt(root, segments);
  if (!parent) return false;
  parent[segments.at(-1)] = value;
  return true;
}

function setIfMissing(root, segments, value, created) {
  let node = root;
  for (let index = 0; index < segments.length - 1; index += 1) {
    const key = segments[index];
    if (!(key in node)) {
      node[key] = {};
      created.push(segments.slice(0, index + 1));
    }
    if (!isObject(node[key])) return false;
    node = node[key];
  }
  const last = segments.at(-1);
  if (last in node) return false;
  node[last] = value;
  return true;
}

export function readSidecar(file) {
  if (!fs.existsSync(file)) return { keys: [], containers: [], invalid: false };
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!isObject(data)) return { keys: [], containers: [], invalid: true };
    return {
      keys: (Array.isArray(data.keys) ? data.keys : []).filter((entry) => entry && safePath(entry.path) && "value" in entry),
      containers: (Array.isArray(data.containers) ? data.containers : []).filter(safePath),
      invalid: false,
    };
  } catch {
    return { keys: [], containers: [], invalid: true };
  }
}

function parseSettings(text, file) {
  let settings;
  try {
    settings = text.trim() ? JSON.parse(text) : {};
  } catch (error) {
    throw new Error(`${file} is not valid JSON: ${error.message}`);
  }
  if (!isObject(settings)) throw new Error(`${file} must contain a JSON object.`);
  return settings;
}

// The repo template becomes user content on symlink migration, so strip the
// leaves it owns; merge then re-adds them as managed keys. Containers emptied by
// that strip are removed so merge recreates (and later uninstalls) them.
export function stripJsonTemplate(text, template, file = "template") {
  const settings = parseSettings(text, file);
  const emptied = new Set();
  for (const { path: segments } of leafPaths(template)) {
    if (deleteAtPath(settings, segments)) {
      for (let index = 1; index < segments.length; index += 1) emptied.add(pathKey(segments.slice(0, index)));
    }
  }
  const paths = [...emptied].map((key) => JSON.parse(key)).sort((a, b) => b.length - a.length);
  for (const segments of paths) {
    const current = getAtPath(settings, segments);
    if (current.found && isObject(current.value) && Object.keys(current.value).length === 0) deleteAtPath(settings, segments);
  }
  return settings;
}

export function mergeJsonSettings({ file, template, initialText, sidecar = `${file}${SIDECAR_SUFFIX}`, dryRun = false, log = console.log }) {
  const source = initialText ?? (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
  const settings = parseSettings(source, file);
  const before = JSON.stringify(settings);
  const previous = readSidecar(sidecar);
  if (previous.invalid) {
    log(`warn    ${sidecar}: unreadable managed-key sidecar; leaving it and ${file} alone`);
    return { changed: false, skipped: true };
  }
  const owned = new Map(previous.keys.map((entry) => [pathKey(entry.path), entry]));
  const created = [];
  const managed = [];

  for (const { path: segments, value } of leafPaths(template)) {
    const current = getAtPath(settings, segments);
    const mine = owned.get(pathKey(segments));
    if (current.found) {
      // Only a value still equal to ours is ours to refresh; anything else is the user's.
      if (mine && isDeepStrictEqual(current.value, mine.value)) {
        setAtPath(settings, segments, value);
        managed.push({ path: segments, value });
      }
    } else if (setIfMissing(settings, segments, value, created)) {
      managed.push({ path: segments, value });
    }
  }

  // A key we inserted and the template dropped stops being managed.
  const templatePaths = new Set(leafPaths(template).map(({ path }) => pathKey(path)));
  for (const entry of previous.keys) {
    if (templatePaths.has(pathKey(entry.path))) continue;
    const current = getAtPath(settings, entry.path);
    if (current.found && isDeepStrictEqual(current.value, entry.value)) deleteAtPath(settings, entry.path);
  }

  const containers = [...new Map([...previous.containers, ...created].map((segments) => [pathKey(segments), segments])).values()]
    .filter((segments) => getAtPath(settings, segments).found)
    .sort((a, b) => pathKey(a).localeCompare(pathKey(b)));
  const sidecarNext = { keys: managed.sort((a, b) => pathKey(a.path).localeCompare(pathKey(b.path))), containers };
  const sidecarText = `${JSON.stringify(sidecarNext, null, 2)}\n`;
  const sidecarExists = fs.existsSync(sidecar);
  const sidecarChanged = managed.length > 0
    ? !sidecarExists || fs.readFileSync(sidecar, "utf8") !== sidecarText
    : sidecarExists;
  const changed = JSON.stringify(settings) !== before;

  if (!changed && !sidecarChanged) {
    log(`ok      ${file}`);
    return { changed: false };
  }
  log(`merge   ${file}`);
  if (dryRun) return { changed: true };
  if (isSymlink(file)) throw new Error(`${file} is still a symlink; refusing to write through it.`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (changed) writeConfigAtomic(file, `${JSON.stringify(settings, null, 2)}\n`);
  if (managed.length > 0) writeConfigAtomic(sidecar, sidecarText);
  else if (sidecarExists) fs.rmSync(sidecar, { force: true });
  return { changed: true };
}

export function uninstallJsonSettings({ file, sidecar = `${file}${SIDECAR_SUFFIX}`, dryRun = false, log = console.log }) {
  if (isSymlink(file)) {
    log(`warn    ${file}: still a symlink; rerun node .agents/tools/install.mjs claude to migrate it first`);
    return { changed: false };
  }
  const previous = readSidecar(sidecar);
  if (previous.invalid) {
    log(`warn    ${sidecar}: unreadable managed-key sidecar; leaving it and ${file} alone`);
    return { changed: false, skipped: true };
  }
  if (!previous.keys.length) {
    if (!fs.existsSync(sidecar)) {
      log(`ok      ${file}`);
      return { changed: false };
    }
    log(`uninstall ${file}`);
    if (!dryRun) fs.rmSync(sidecar, { force: true });
    return { changed: true };
  }
  if (!fs.existsSync(file)) {
    log(`uninstall ${file}`);
    if (!dryRun) fs.rmSync(sidecar, { force: true });
    return { changed: true };
  }
  const settings = parseSettings(fs.readFileSync(file, "utf8"), file);
  const before = JSON.stringify(settings);
  for (const entry of previous.keys) {
    const current = getAtPath(settings, entry.path);
    if (current.found && isDeepStrictEqual(current.value, entry.value)) deleteAtPath(settings, entry.path);
  }
  // Drop containers we created once they are empty, deepest first.
  for (const segments of [...previous.containers].sort((a, b) => b.length - a.length)) {
    const current = getAtPath(settings, segments);
    if (current.found && isObject(current.value) && Object.keys(current.value).length === 0) deleteAtPath(settings, segments);
  }
  log(`uninstall ${file}`);
  if (!dryRun) {
    if (JSON.stringify(settings) !== before) writeConfigAtomic(file, `${JSON.stringify(settings, null, 2)}\n`);
    fs.rmSync(sidecar, { force: true });
  }
  return { changed: true };
}
