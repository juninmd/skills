// Inventory of agent-facing text, plus a size budget on the always-loaded root file.
//
// Prose an agent loads on every run competes with the task for context, and a
// blinded ablation (.agents/ablation) found no score gain from it. Rules a check
// can enforce live in a check; the budget keeps prose from growing back.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const ROOT_BUDGET_BYTES = 2500;

const KINDS = [
  ["root-instructions", /^AGENTS\.md$/],
  ["installed-instructions", /^\.agents\/(AGENTS|CLAUDE|GEMINI)\.md$/],
  ["skill", /^\.agents\/skills\/[^/]+\/SKILL\.md$/],
  ["reference", /^\.agents\/skills\/[^/]+\/references\//],
  ["ablation", /^\.agents\/ablation\//],
  ["docs", /^docs\//],
  ["readme", /^README\.md$/],
];

export const classify = (file) => KINDS.find(([, pattern]) => pattern.test(file))?.[0] ?? "other";

export function inventory(cwd = process.cwd()) {
  const files = execFileSync("git", ["ls-files", "-z", "--", "*.md"], { cwd, encoding: "utf8", maxBuffer: 1 << 26 })
    .split("\0")
    .filter((file) => file && !file.startsWith("plugins/"));
  return files
    // Unstaged deletions remain in the Git index but are absent from the inventory.
    .filter((file) => fs.existsSync(path.join(cwd, file)))
    .map((file) => ({ file, kind: classify(file), bytes: fs.statSync(path.join(cwd, file)).size }))
    .sort((a, b) => b.bytes - a.bytes);
}

export function summarize(rows) {
  const byKind = {};
  for (const { kind, bytes } of rows) {
    byKind[kind] ??= { files: 0, bytes: 0 };
    byKind[kind].files += 1;
    byKind[kind].bytes += bytes;
  }
  return byKind;
}

export function checkBudget(rows) {
  const root = rows.find((row) => row.kind === "root-instructions");
  if (root && root.bytes > ROOT_BUDGET_BYTES) {
    return [`AGENTS.md is ${root.bytes} bytes, over the ${ROOT_BUDGET_BYTES}-byte budget; move enforceable rules into a check`];
  }
  return [];
}

function main() {
  const rows = inventory();
  if (process.argv.includes("--json")) return console.log(JSON.stringify(rows, null, 2));
  for (const [kind, { files, bytes }] of Object.entries(summarize(rows))) console.log(`${kind}\t${files} files\t${bytes} bytes`);
  const errors = checkBudget(rows);
  if (errors.length) {
    console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
    if (process.argv.includes("--check")) process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
