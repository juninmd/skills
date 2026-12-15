import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const scripts = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills", "ci-autopilot", "scripts");
const plan = await import(pathToFileURL(path.join(scripts, "conflict-plan.mjs")));
const guard = await import(pathToFileURL(path.join(scripts, "diff-guard.mjs")));

const hunk = (lines) => ["<<<<<<< HEAD", ...Array(lines).fill("a"), "=======", "b", ">>>>>>> fix"].join("\n");

test("lockfiles with a rebuild command and changelogs resolve without the agent", () => {
  const result = plan.planConflicts([
    { file: "pnpm-lock.yaml", text: hunk(2) },
    { file: "docs/CHANGELOG.md", text: hunk(1) },
  ]);
  assert.equal(result.verdict, "auto");
  assert.equal(result.files[0].command, "pnpm install --lockfile-only --ignore-scripts");
  for (const file of ["pnpm-lock.yaml", "package-lock.json"]) {
    assert.ok(plan.LOCKFILES[file].includes("--ignore-scripts"), `${file}: a PR-controlled manifest must not run lifecycle scripts`);
  }
});

test("a small code conflict goes to the agent, a large one to a person", () => {
  assert.equal(plan.planConflicts([{ file: "src/a.ts", text: hunk(5) }]).verdict, "agent");
  assert.equal(plan.planConflicts([{ file: "src/a.ts", text: hunk(21) }]).verdict, "human");
  const spread = [1, 2].map((n) => ({ file: `src/${n}.ts`, text: [hunk(1), hunk(1)].join("\n") }));
  assert.equal(plan.planConflicts(spread).verdict, "human", "hunk budget is per rebase stop, not per file");
  const withLock = [{ file: "package.json", text: hunk(1) }, { file: "pnpm-lock.yaml", text: hunk(1) }];
  assert.equal(plan.planConflicts(withLock).verdict, "human", "a lockfile rebuild needs a settled manifest");
});

test("one protected, binary, or unknown-lockfile conflict stops the whole stop", () => {
  for (const file of [".github/workflows/ci.yml", "db/migrations/001.sql", "src/__snapshots__/a.snap", "yarn.lock", "src/my file.ts"]) {
    const result = plan.planConflicts([{ file: "CHANGELOG.md", text: hunk(1) }, { file, text: hunk(1) }]);
    assert.equal(result.verdict, "human", file);
  }
  assert.equal(plan.planConflicts([{ file: "logo.png", text: null }]).verdict, "human");
  assert.equal(plan.planConflicts([]).verdict, "clean");
});

test("union resolution keeps both sides and drops the diff3 base", () => {
  const text = "# Log\r\n<<<<<<< HEAD\r\n- base entry\r\n||||||| parent\r\n- old\r\n=======\r\n- pr entry\r\n>>>>>>> fix\r\n";
  assert.equal(plan.unionResolve(text), "# Log\r\n- base entry\r\n- pr entry\r\n");
});

test("diff guard refuses gate bypasses, CI edits, deleted tests, and oversized repairs", () => {
  const diff = (file, body, extra = "") => `diff --git a/${file} b/${file}\n${extra}--- a/${file}\n+++ b/${file}\n@@ -1 +1 @@\n${body}\n`;
  assert.equal(guard.guardDiff(diff("src/a.ts", "-const a = 1;\n+const a = 2;")).ok, true);
  for (const bypass of ["+it.skip('x', () => {})", "+// eslint-disable-next-line", "+    @pytest.mark.skip", "+x = y  # type: ignore"]) {
    assert.equal(guard.guardDiff(diff("src/a.ts", bypass)).ok, false, bypass);
  }
  assert.equal(guard.guardDiff(diff(".github/workflows/ci.yml", "+    timeout-minutes: 5")).ok, false);
  assert.equal(guard.guardDiff(diff("src/a.test.ts", "-test('x')", "deleted file mode 100644\n")).ok, false);
  const big = Array.from({ length: 201 }, (_, i) => `+line ${i}`).join("\n");
  assert.match(guard.guardDiff(diff("src/a.ts", big)).reasons.join(), /repair budget/);
});

test("the CLI plans and applies a real rebase stop", { skip: spawnSync("git", ["--version"]).status !== 0 }, () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "ci-autopilot-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo, encoding: "utf8" });
  try {
    git("init", "-q", "-b", "main");
    fs.writeFileSync(path.join(repo, "CHANGELOG.md"), "# Log\n");
    git("add", "."), git("commit", "-qm", "init");
    git("switch", "-qc", "fix");
    fs.writeFileSync(path.join(repo, "CHANGELOG.md"), "# Log\n- fix entry\n");
    git("commit", "-qam", "fix");
    git("switch", "-q", "main");
    fs.writeFileSync(path.join(repo, "CHANGELOG.md"), "# Log\n- main entry\n");
    git("commit", "-qam", "main");
    git("switch", "-q", "fix");
    assert.notEqual(spawnSync("git", ["rebase", "main"], { cwd: repo }).status, 0);
    const out = execFileSync(process.execPath, [path.join(scripts, "conflict-plan.mjs"), "--apply"], { cwd: repo, encoding: "utf8" });
    assert.equal(JSON.parse(out).verdict, "auto");
    assert.equal(fs.readFileSync(path.join(repo, "CHANGELOG.md"), "utf8"), "# Log\n- main entry\n- fix entry\n");
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});
