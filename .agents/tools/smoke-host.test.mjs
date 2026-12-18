import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  SMOKE_MATRIX,
  REQUIRED_MODES,
  analyzeResult,
  detectHost,
  parseSkillMarkers,
  renderHostArgs,
  summarizeResults,
  validateMatrix,
} from "./smoke-host.mjs";

const script = fileURLToPath(new URL("./smoke-host.mjs", import.meta.url));
const repoRoot = path.resolve(path.dirname(script), "../..");

function createSkills(names) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "smoke-host-"));
  for (const name of names) {
    const dir = path.join(root, "skills", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "SKILL.md"), `---\nname: ${name}\ndescription: Test skill ${name}.\n---\n# ${name}\n`);
  }
  return root;
}

function matrixFor(names) {
  return names.flatMap((skill) => [
    { id: `${skill}-explicit`, skill, mode: "explicit", prompt: `/${skill} do the task` },
    { id: `${skill}-implicit`, skill, mode: "implicit", prompt: `Help with the ${skill} domain task` },
    {
      id: `${skill}-reentry`,
      skill,
      mode: "post-compaction",
      prompt: `After compaction continue the ${skill} task`,
    },
  ]);
}

const runCli = (...args) =>
  spawnSync(process.execPath, [script, ...args], { cwd: repoRoot, encoding: "utf8" });

test("the repository matrix is valid and covers every required mode", () => {
  assert.deepEqual(validateMatrix(), []);
  const skills = new Set(SMOKE_MATRIX.map((entry) => entry.skill));
  assert.ok(skills.size >= 3 && skills.size <= 5);
  for (const skill of skills) {
    for (const mode of REQUIRED_MODES) {
      assert.ok(SMOKE_MATRIX.some((entry) => entry.skill === skill && entry.mode === mode), `${skill}/${mode}`);
    }
  }
});

test("prompt matrix validation accepts a complete fixture", () => {
  const root = createSkills(["alpha-skill", "beta-skill", "gamma-skill"]);
  try {
    assert.deepEqual(validateMatrix(matrixFor(["alpha-skill", "beta-skill", "gamma-skill"]), { agentsRoot: root }), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("prompt matrix validation reports missing skills, modes, prompts, and invocation rules", () => {
  const root = createSkills(["alpha-skill", "beta-skill", "gamma-skill"]);
  try {
    const missingSkill = matrixFor(["alpha-skill", "beta-skill", "gamma-skill"]);
    const missing = validateMatrix(
      [...missingSkill.filter((entry) => entry.skill !== "gamma-skill"), ...matrixFor(["missing-skill"])],
      { agentsRoot: root },
    );
    assert.ok(missing.some((error) => error.includes("skill 'missing-skill' has no SKILL.md")));

    const noReentry = matrixFor(["alpha-skill", "beta-skill", "gamma-skill"]).filter(
      (entry) => entry.id !== "beta-skill-reentry",
    );
    const modes = validateMatrix(noReentry, { agentsRoot: root });
    assert.ok(modes.some((error) => error.includes("skill 'beta-skill' is missing a 'post-compaction' prompt")));

    const broken = matrixFor(["alpha-skill", "beta-skill", "gamma-skill"]);
    broken[0] = { ...broken[0], prompt: "alpha-skill do the task" };
    broken[1] = { ...broken[1], prompt: "/alpha-skill do the task" };
    broken[2] = { ...broken[2], prompt: "" };
    broken[3] = { ...broken[3], id: broken[0].id };
    const errors = validateMatrix(broken, { agentsRoot: root });
    assert.ok(errors.some((error) => error.includes("explicit prompt must invoke /alpha-skill")));
    assert.ok(errors.some((error) => error.includes("implicit prompt must not use /alpha-skill")));
    assert.ok(errors.some((error) => error.includes("prompt must not be empty")));
    assert.ok(errors.some((error) => error.includes("duplicate id")));

    const tooSmall = validateMatrix(matrixFor(["alpha-skill"]), { agentsRoot: root });
    assert.ok(tooSmall.some((error) => error.includes("matrix must cover 3-5 skills")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("--dry-run --json validates the matrix offline and emits parseable JSON", () => {
  const run = runCli("--dry-run", "--json");
  assert.equal(run.status, 0, run.stderr);
  const payload = JSON.parse(run.stdout);
  assert.equal(payload.mode, "dry-run");
  assert.equal(payload.offline, true);
  assert.equal(payload.valid, true);
  assert.deepEqual(payload.errors, []);
  assert.equal(payload.host, null);
  assert.equal(payload.cases.length, SMOKE_MATRIX.length);
  assert.ok(payload.cases.every((entry) => entry.id && entry.skill && entry.mode && entry.prompt));
});

test("--list works in text and JSON modes without executing a host", () => {
  const list = runCli("--list");
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /^software-architecture-reentry\tpost-compaction\tsoftware-architecture\t/m);

  const json = runCli("--list", "--json");
  assert.equal(json.status, 0, json.stderr);
  const payload = JSON.parse(json.stdout);
  assert.equal(payload.mode, "list");
  assert.equal(payload.offline, true);
  assert.equal(payload.valid, true);
  assert.deepEqual(payload.cases.map((entry) => entry.id), SMOKE_MATRIX.map((entry) => entry.id));
});

test("--dry-run text reports offline validation and --json reports invalid matrix errors", () => {
  const dry = runCli("--dry-run");
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /Smoke matrix valid/);
  assert.match(dry.stdout, /Offline dry run/);

  const broken = runCli("--dry-run", "--json", "--agents", path.join(os.tmpdir(), "missing-agents-root-for-smoke"));
  assert.equal(broken.status, 1);
  const payload = JSON.parse(broken.stdout);
  assert.equal(payload.valid, false);
  assert.ok(payload.errors.some((error) => error.includes("has no SKILL.md")));
});

test("parseSkillMarkers extracts declared skills, none declarations, and slash invocations", () => {
  const parsed = parseSkillMarkers(
    "Done.\nSKILL: frontend-engineering\nRan /code-review earlier.\nSKILL: none\nSKILL: none",
  );
  assert.deepEqual(parsed.markers, ["frontend-engineering"]);
  assert.equal(parsed.none, true);
  assert.deepEqual(parsed.slash, ["code-review"]);
  assert.deepEqual(parseSkillMarkers("no skills here"), { markers: [], none: false, slash: [] });
});

test("analyzeResult classifies passes, misses, timeouts, and host errors", () => {
  const pass = analyzeResult({
    skill: "frontend-engineering",
    mode: "implicit",
    transcript: "Built the states.\nSKILL: frontend-engineering",
  });
  assert.equal(pass.pass, true);
  assert.equal(pass.outcome, "pass");
  assert.equal(pass.evidence, "skill-marker");

  const wrong = analyzeResult({
    skill: "frontend-engineering",
    mode: "implicit",
    transcript: "SKILL: agent-engineering",
  });
  assert.equal(wrong.pass, false);
  assert.equal(wrong.outcome, "miss");
  assert.deepEqual(wrong.observed, ["agent-engineering"]);
  assert.match(wrong.reason, /instead of frontend-engineering/);

  const none = analyzeResult({ skill: "agent-engineering", mode: "implicit", transcript: "SKILL: none" });
  assert.equal(none.pass, false);
  assert.match(none.reason, /SKILL: none/);

  const slash = analyzeResult({
    skill: "software-architecture",
    mode: "explicit",
    transcript: "Loading /software-architecture\nBoundaries mapped.",
  });
  assert.equal(slash.pass, true);
  assert.equal(slash.evidence, "explicit-slash");

  const noSignal = analyzeResult({ skill: "code-review", mode: "implicit", transcript: "Looks fine." });
  assert.equal(noSignal.pass, false);
  assert.equal(noSignal.outcome, "miss");

  assert.equal(analyzeResult({ skill: "code-review", mode: "implicit", transcript: "", timedOut: true }).outcome, "timeout");
  assert.equal(analyzeResult({ skill: "code-review", mode: "implicit", transcript: "", exitCode: 2 }).outcome, "error");
  const errored = analyzeResult({
    skill: "code-review",
    mode: "implicit",
    transcript: "",
    error: new Error("spawn failed"),
  });
  assert.equal(errored.outcome, "error");
  assert.match(errored.reason, /spawn failed/);
});

test("summarizeResults counts outcomes and computes pass rate", () => {
  const summary = summarizeResults([
    { pass: true, outcome: "pass" },
    { pass: false, outcome: "miss" },
    { pass: false, outcome: "timeout" },
    { pass: false, outcome: "error" },
  ]);
  assert.deepEqual(summary, { total: 4, passed: 1, missed: 1, errors: 1, timeouts: 1, passRate: 0.25 });
});

test("host argument rendering and detection stay generic and testable", () => {
  assert.deepEqual(renderHostArgs(["-p", "{prompt}"], "hello"), ["-p", "hello"]);
  assert.deepEqual(renderHostArgs(["script.mjs"], "hello"), ["script.mjs", "hello"]);
  assert.deepEqual(renderHostArgs([], "hello"), ["hello"]);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "smoke-host-bin-"));
  try {
    const fake = path.join(root, "custom-host");
    fs.writeFileSync(fake, "#!/bin/sh\necho 'SKILL: code-review'\n");
    if (process.platform !== "win32") fs.chmodSync(fake, 0o755);
    const host = detectHost({ host: fake, hostArgs: ["--prompt", "{prompt}"], env: { PATH: "" } });
    assert.equal(host.name, "custom-host");
    assert.equal(host.executable, fake);
    assert.deepEqual(host.args, ["--prompt", "{prompt}"]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  const empty = detectHost({ env: { PATH: "", SMOKE_HOST: "" } });
  assert.equal(empty, null);
});
