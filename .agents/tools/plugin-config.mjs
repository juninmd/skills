// Reads and validates `.agents/plugins.yaml`, the hand-edited source of truth for
// every plugin this repository ships. No generated artifact is accepted as input.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parsePlainYaml } from "./plain-yaml.mjs";

// The installer runs on a fresh clone, before `pnpm install`, where the `yaml` package is missing.
const { parse } = await import("yaml").catch((error) => {
  if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
  return { parse: parsePlainYaml };
});

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CONFIG_FILE = path.join(".agents", "plugins.yaml");
const NAME_PATTERN = /^juninmd(-[a-z]+)?$/;

function fail(message) {
  throw new Error(`${CONFIG_FILE}: ${message}`);
}

function requireFields(value, fields, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be a mapping`);
  for (const field of fields) {
    if (value[field] === undefined || value[field] === null) fail(`${label} is missing '${field}'`);
  }
}

function validateKeywords(keywords, label) {
  if (!Array.isArray(keywords) || keywords.length < 5 || keywords.length > 12) {
    fail(`${label}.keywords must list 5 to 12 entries`);
  }
  if (keywords.some((keyword) => typeof keyword !== "string" || !/^[a-z0-9-]+$/.test(keyword))) {
    fail(`${label}.keywords must be lowercase words`);
  }
}

function validateText(entry, label, count) {
  const description = String(entry.description).replaceAll("{count}", String(count));
  if (!String(entry.displayName).trim() || String(entry.displayName).length > 32) {
    fail(`${label}.displayName must be 1 to 32 characters`);
  }
  if (!description.trim() || description.length > 200) {
    fail(`${label}.description must be 1 to 200 characters`);
  }
}

export function loadPluginConfig(root = REPO_ROOT) {
  const file = path.join(root, CONFIG_FILE);
  if (!fs.existsSync(file)) fail("file is missing; run from a checkout of juninmd/skills");
  let config;
  try {
    config = parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    fail(`invalid YAML: ${error.message}`);
  }
  requireFields(config, ["marketplace", "global", "contexts"], "the document");
  requireFields(config.marketplace, ["name", "description"], "marketplace");
  requireFields(config.global, ["name", "displayName", "description", "keywords"], "global");
  requireFields(config.contexts, [], "contexts");

  const count = Object.values(config.contexts).reduce(
    (total, context) => total + (Array.isArray(context?.skills) ? context.skills.length : 0),
    0,
  );
  const names = new Set();
  const entries = [["global", config.global, false], ...Object.entries(config.contexts).map(([key, entry]) => [key, entry, true])];
  for (const [label, entry, isContext] of entries) {
    const fields = ["name", "displayName", "description", "keywords", ...(isContext ? ["skills"] : [])];
    requireFields(entry, fields, isContext ? `contexts.${label}` : label);
    if (!NAME_PATTERN.test(entry.name)) fail(`${label}.name '${entry.name}' must match ${NAME_PATTERN}`);
    if (names.has(entry.name)) fail(`plugin name '${entry.name}' is used twice`);
    names.add(entry.name);
    validateKeywords(entry.keywords, label);
    validateText(entry, label, count);
  }
  if (config.global.name !== "juninmd") fail("global.name must be 'juninmd' so the global id stays juninmd@skills");
  for (const key of Object.keys(config.contexts)) {
    if (!/^[a-z]+$/.test(key)) fail(`context key '${key}' must be lowercase letters`);
  }
  return config;
}
