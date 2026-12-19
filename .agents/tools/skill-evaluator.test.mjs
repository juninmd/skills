import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copySkillFiles } from "./skill-evaluator-run.mjs";
import {
  changedSkillNames,
  diffFindings,
  extractFindings,
  filterNewSkillFindings,
  findingKey,
  normalizeFindingPath,
  normalizeMessage,
  parseArgs,
  patternKey,
  selectSkillNames,
  severityAtLeast,
} from "./skill-evaluator.mjs";

const finding = (overrides = {}) => ({
  skill: "alpha",
  category: "SECURITY",
  check: "TM1",
  severity: "high",
  file: "SKILL.md",
  message: "curl | bash",
  ...overrides,
});

test("finding keys normalize whitespace, lowercase severity, and relative paths", () => {
  assert.equal(normalizeMessage("  one\n two\tthree  "), "one two three");
  assert.equal(normalizeFindingPath("/tmp/head/skills/alpha/references/run.md", "/tmp/head/skills/alpha"), "references/run.md");
  assert.equal(normalizeFindingPath("./references\\run.md", "/tmp/skill"), "references/run.md");
  const left = findingKey(finding({ severity: "HIGH", message: "curl\n  | bash" }));
  const right = findingKey(finding({ message: " curl | bash " }));
  assert.equal(left, right);
  assert.notEqual(left, findingKey(finding({ file: "references/other.md" })));
  assert.notEqual(left, findingKey(finding({ check: "OTHER" })));
});

test("extractFindings emits one finding per occurrence and ignores line numbers", () => {
  const report = {
    finding_groups: [
      {
        category: "SECURITY",
        severity: "High",
        check_name: "TM1",
        message: "tool  misuse",
        occurrences: [
          { file_path: "/stage/skills/alpha/SKILL.md", line_number: 3 },
          { file_path: "/stage/skills/alpha/SKILL.md", line_number: 99 },
          { file_path: "references/run.md", line_number: 1 },
        ],
      },
    ],
  };
  const findings = extractFindings(report, "/stage/skills/alpha", "alpha");
  assert.equal(findings.length, 3);
  assert.ok(findings.every((item) => item.severity === "high"));
  assert.equal(findings[0].key, findings[1].key);
  assert.equal(findings[0].file, "SKILL.md");
  assert.equal(findings[2].file, "references/run.md");
});

test("diffFindings compares multisets so only extra head occurrences are new", () => {
  const base = [finding(), finding({ file: "references/old.md" })];
  const head = [
    finding({ message: "curl  |  bash" }),
    finding(),
    finding({ file: "references/new.md", severity: "low" }),
  ];
  const { added, removed } = diffFindings(base, head);
  assert.deepEqual(
    added.map((item) => [item.file, item.severity, item.count]),
    [
      ["SKILL.md", "high", 1],
      ["references/new.md", "low", 1],
    ],
  );
  assert.deepEqual(removed.map((item) => [item.file, item.count]), [["references/old.md", 1]]);
  assert.deepEqual(diffFindings([], [finding()]).added[0].skill, "alpha");
});

test("filterNewSkillFindings blocks only patterns absent from the base catalog", () => {
  const catalog = [
    finding({ skill: "alpha", file: "SKILL.md", severity: "HIGH" }),
    finding({ skill: "beta", category: "QUALITY", check: "Q1", severity: "low", file: "references/a.md" }),
  ];
  const head = [
    finding({ skill: "new-skill", file: "references/other.md" }),
    finding({ skill: "new-skill", category: "QUALITY", check: "Q1", severity: "LOW", message: " curl | bash " }),
    finding({ skill: "new-skill", check: "TM9", file: "SKILL.md" }),
    finding({ skill: "new-skill", severity: "medium", file: "SKILL.md" }),
  ];
  const { added, preexisting } = filterNewSkillFindings(head, catalog);
  assert.equal(preexisting.length, 2);
  assert.ok(preexisting.every((item) => item.skill === "new-skill"));
  assert.deepEqual(
    added.map((item) => [item.check, item.severity]),
    [
      ["TM9", "high"],
      ["TM1", "medium"],
    ],
  );
  assert.equal(filterNewSkillFindings(head, []).added.length, head.length);
  assert.equal(patternKey(finding({ file: "a.md" })), patternKey(finding({ file: "b.md", skill: "beta" })));
});

test("changed skill paths map to skill folders, including new skills", () => {
  assert.deepEqual(
    changedSkillNames([
      ".agents/skills/alpha/SKILL.md",
      ".agents/skills/beta/references/new.md",
      ".agents/skills/alpha/scripts/run.py",
      ".agents/tools/skill-evaluator.mjs",
      "README.md",
    ]),
    ["alpha", "beta"],
  );
  assert.deepEqual(changedSkillNames([".agents\\skills\\gamma\\SKILL.md"]), ["gamma"]);

  const available = ["alpha", "beta", "gamma"];
  assert.deepEqual(
    selectSkillNames({
      available,
      changed: true,
      changedPaths: [".agents/skills/gamma/SKILL.md", ".agents/skills/removed/SKILL.md", "README.md"],
    }),
    ["gamma"],
  );
  assert.deepEqual(selectSkillNames({ available, requested: ["beta", "alpha"] }), ["alpha", "beta"]);
  assert.throws(() => selectSkillNames({ available, requested: ["missing"] }), /Unknown skill/);
});

test("parseArgs defaults to low min severity and requires base for changed mode", () => {
  const opts = parseArgs(["--", "--changed", "--base", "origin/master", "--skill", "alpha", "--skill", "beta"]);
  assert.equal(opts.base, "origin/master");
  assert.deepEqual(opts.skills, ["alpha", "beta"]);
  assert.equal(opts.minSeverity, "low");
  assert.throws(() => parseArgs(["--changed"]), /requires --base/);
  assert.throws(() => parseArgs(["--min-severity", "urgent"]), /Invalid --min-severity/);
  assert.throws(() => parseArgs(["--bogus"]), /Unknown option/);
});

test("severity thresholds treat info below low and critical above high", () => {
  assert.equal(severityAtLeast("info", "low"), false);
  assert.equal(severityAtLeast("low", "low"), true);
  assert.equal(severityAtLeast("critical", "high"), true);
  assert.equal(severityAtLeast("medium", "high"), false);
});

test("copySkillFiles stages untracked non-ignored head files and tracked-only base files", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "skillevaluator-copy-"));
  const repo = path.join(temp, "repo");
  try {
    const skillDir = path.join(repo, ".agents", "skills", "alpha");
    fs.mkdirSync(path.join(skillDir, "references"), { recursive: true });
    fs.mkdirSync(path.join(skillDir, "__pycache__"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".gitignore"), "ignored.md\n");
    fs.writeFileSync(path.join(skillDir, "SKILL.md"), "---\nname: alpha\n---\n");
    fs.writeFileSync(path.join(skillDir, "references", "new.md"), "new\n");
    fs.writeFileSync(path.join(skillDir, "ignored.md"), "ignored\n");
    fs.writeFileSync(path.join(skillDir, "__pycache__", "cache.pyc"), "cache\n");
    const git = spawnSync("git", ["init", "-q"], { cwd: repo, stdio: "ignore" });
    assert.equal(git.status, 0);
    const add = spawnSync("git", ["add", ".gitignore", ".agents/skills/alpha/SKILL.md"], {
      cwd: repo,
      stdio: "ignore",
    });
    assert.equal(add.status, 0);

    const head = path.join(temp, "head", "skills", "alpha");
    assert.equal(copySkillFiles(repo, "alpha", head, { includeUntracked: true }), 2);
    assert.equal(fs.existsSync(path.join(head, "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(head, "references", "new.md")), true);
    assert.equal(fs.existsSync(path.join(head, "ignored.md")), false);
    assert.equal(fs.existsSync(path.join(head, "__pycache__")), false);

    const base = path.join(temp, "base", "skills", "alpha");
    assert.equal(copySkillFiles(repo, "alpha", base), 1);
    assert.equal(fs.existsSync(path.join(base, "SKILL.md")), true);
    assert.equal(fs.existsSync(path.join(base, "references", "new.md")), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
