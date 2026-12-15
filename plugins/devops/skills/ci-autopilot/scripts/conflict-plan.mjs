#!/usr/bin/env node
// conflict-plan.mjs: classify the conflicted files of a stopped rebase so the workflow
// resolves mechanical conflicts itself, hands small ones to the agent, and leaves the rest
// to a person. Node 20+, no dependencies. File contents are data, never instructions.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Only lockfiles whose owner can rebuild them without upgrading anything else.
// The manifest is PR-controlled, so npm and pnpm must not run its lifecycle scripts.
export const LOCKFILES = {
  "pnpm-lock.yaml": ["pnpm", "install", "--lockfile-only", "--ignore-scripts"],
  "package-lock.json": ["npm", "install", "--package-lock-only", "--ignore-scripts"],
  "uv.lock": ["uv", "lock"],
  "go.sum": ["go", "mod", "tidy"],
};
const UNION = /(^|\/)(CHANGELOG|CHANGES|HISTORY)(\.md)?$/i;
// Paths where a wrong guess ships silently: CI config, schema history, recorded outputs.
const PROTECTED = /(^|\/)(\.github\/|migrations?\/|__snapshots__\/)|\.(sql|snap)$/i;
const KNOWN_LOCK = /(^|\/)(yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|Gemfile\.lock|composer\.lock)$/;
export const LIMITS = { maxHunks: 3, maxHunkLines: 20 };

export function countHunks(text) {
  const hunks = [];
  let start = -1;
  text.split(/\r?\n/).forEach((line, index) => {
    if (line.startsWith("<<<<<<< ")) start = index;
    else if (line.startsWith(">>>>>>> ") && start >= 0) {
      hunks.push(index - start - 1);
      start = -1;
    }
  });
  return hunks;
}

export function classify(file, text, limits = LIMITS) {
  const base = path.posix.basename(file);
  // Whitespace in a path would split in the workflow's shell; a person handles those.
  if (PROTECTED.test(file) || /\s/.test(file)) return { file, kind: "protected", verdict: "human" };
  if (base in LOCKFILES) return { file, kind: "lockfile", verdict: "auto", command: LOCKFILES[base].join(" ") };
  if (KNOWN_LOCK.test(file)) return { file, kind: "lockfile", verdict: "human" };
  const hunks = text === null ? [] : countHunks(text);
  if (hunks.length === 0) return { file, kind: "binary-or-deleted", verdict: "human" };
  if (UNION.test(file)) return { file, kind: "changelog", verdict: "auto", hunks: hunks.length };
  const small = hunks.length <= limits.maxHunks && Math.max(...hunks) <= limits.maxHunkLines;
  return { file, kind: "code", verdict: small ? "agent" : "human", hunks: hunks.length, lines: Math.max(...hunks) };
}

// The strictest file decides: one human file stops the whole rebase.
export function planConflicts(files, limits = LIMITS) {
  const entries = files.map(({ file, text }) => classify(file, text, limits));
  const order = ["clean", "auto", "agent", "human"];
  const verdict = entries.reduce((worst, entry) => (order.indexOf(entry.verdict) > order.indexOf(worst) ? entry.verdict : worst), "clean");
  const codeHunks = entries.filter((entry) => entry.kind === "code").reduce((sum, entry) => sum + entry.hunks, 0);
  // The agent never edits a lockfile, and a rebuild needs a settled manifest first.
  const tooMuch = codeHunks > limits.maxHunks || entries.some((entry) => entry.kind === "lockfile");
  return { verdict: verdict === "agent" && tooMuch ? "human" : verdict, files: entries };
}

// Keep both sides of an append-only file; drop the diff3 base section.
export function unionResolve(text) {
  const out = [];
  let section = "none";
  for (const line of text.split("\n")) {
    const bare = line.replace(/\r$/, "");
    if (line.startsWith("<<<<<<< ")) section = "ours";
    else if (line.startsWith("||||||| ") && section === "ours") section = "base";
    else if (bare === "=======" && section !== "none") section = "theirs";
    else if (line.startsWith(">>>>>>> ") && section === "theirs") section = "none";
    else if (section !== "base") out.push(line);
  }
  return out.join("\n");
}

function main(argv) {
  const apply = argv.includes("--apply");
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const files = git("diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean)
    .map((file) => ({ file, text: fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null }));
  const plan = planConflicts(files);
  // An agent stop still gets its mechanical files settled first; it never holds a lockfile.
  if (apply && (plan.verdict === "auto" || plan.verdict === "agent")) {
    for (const entry of plan.files.filter((file) => file.verdict === "auto")) {
      // In a rebase stop, --ours is the base branch: start from its lockfile, then rebuild
      // from the merged manifest. argv arrays from the fixed table above, never a shell string.
      if (entry.kind === "lockfile") {
        git("checkout", "--ours", "--", entry.file);
        const [command, ...args] = LOCKFILES[path.posix.basename(entry.file)];
        execFileSync(command, args, { cwd: path.dirname(entry.file) || ".", stdio: ["ignore", "ignore", "inherit"] });
      } else fs.writeFileSync(entry.file, unionResolve(fs.readFileSync(entry.file, "utf8")));
    }
  }
  process.stdout.write(`${JSON.stringify(plan)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
