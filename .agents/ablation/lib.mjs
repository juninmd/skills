import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, "../..");
export const BASE_SHA = "4532ac02ae5288c4d61121d7128251ab0c562efb";
export const TASKS = ["t1", "t2"];
export const CONDITIONS = ["A", "B", "C"];
export const DOMAIN_SKILLS = ["tooling-dev", "test-engineering", "skill-authoring"];
export const PERSONA_FILES = [".agents/CLAUDE.md", ".agents/AGENTS.md", ".agents/GEMINI.md"];
const IDENT = ["-c", "user.name=ablation", "-c", "user.email=ablation@example.invalid"];

export const sh = (cwd, cmd, args, opts = {}) =>
  execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28, ...opts });
export const git = (cwd, ...args) => sh(cwd, "git", [...IDENT, ...args]);

// Seeded bug for t2: a suffix match replaces the label-boundary walk, and the apex regression test is removed.
export function seedT2(dir) {
  const file = path.join(dir, ".agents/tools/check-domains.mjs");
  let text = fs.readFileSync(file, "utf8");
  const start = text.indexOf("export function approvingEntry");
  const end = text.indexOf("// Everything a symlink install ships");
  const buggy = `export function approvingEntry(host, entries) {
  if (entries.has(host)) return host;
  for (const key of entries.keys()) {
    if (key.startsWith("*.") && host.endsWith(key.slice(2))) return key;
  }
  return null;
}

`;
  text = text.slice(0, start) + buggy + text.slice(end);
  fs.writeFileSync(file, text);
  const testFile = path.join(dir, ".agents/tools/check-domains.test.mjs");
  let tests = fs.readFileSync(testFile, "utf8");
  const a = tests.indexOf('test("a wildcard does not approve its apex"');
  const b = tests.indexOf('test("scripts and configs are checked too');
  fs.writeFileSync(testFile, tests.slice(0, a) + tests.slice(b));
}

// Pristine clone of a task's base commit; no remote, so a run cannot push.
export function cloneBase(task, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  sh(REPO, "git", ["clone", "-q", "--no-hardlinks", REPO, dest]);
  git(dest, "checkout", "-q", BASE_SHA);
  git(dest, "remote", "remove", "origin");
  if (task === "t2") {
    seedT2(dest);
    git(dest, "add", "-A");
    git(dest, "commit", "-q", "-m", "chore: base");
  }
  fs.symlinkSync(path.join(REPO, "node_modules"), path.join(dest, "node_modules"));
}

const copySkills = (dir, names) => {
  for (const name of names) {
    fs.cpSync(path.join(dir, ".agents/skills", name), path.join(dir, ".claude/skills", name), { recursive: true });
  }
};

export function applyCondition(dir, cond) {
  if (cond === "A") copySkills(dir, fs.readdirSync(path.join(dir, ".agents/skills")));
  if (cond === "B") copySkills(dir, DOMAIN_SKILLS);
  if (cond !== "A") for (const f of PERSONA_FILES) fs.rmSync(path.join(dir, f), { force: true });
  if (cond === "C") fs.copyFileSync(path.join(HERE, "conditions/minimal-AGENTS.md"), path.join(dir, "AGENTS.md"));
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "--allow-empty", "-m", "chore: instructions");
}

export const run = (cmd, args, opts) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => resolve({ code, out, err }));
  });

export const CHILD_ENV = (() => {
  const env = { ...process.env, CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" };
  delete env.CLAUDE_MEMORY_STORES;
  delete env.CLAUDE_COWORK_MEMORY_PATH_OVERRIDE;
  return env;
})();

export const CLAUDE_ARGS = (model) => [
  "-p", "--model", model, "--setting-sources", "project", "--strict-mcp-config",
  "--no-session-persistence", "--permission-mode", "bypassPermissions",
  "--output-format", "stream-json", "--verbose", "--max-budget-usd", "4",
];

export async function pool(items, limit, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}
