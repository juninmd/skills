import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildReport,
  extractHandoffTargets,
  formatMermaid,
  formatReport,
  parseCliArgs,
  problems,
} from "./skill-handoffs.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, "skill-handoffs.mjs");

const SKILLS = {
  "code-review": "Review diffs. Hand off to `refactoring` or `security-ops`.",
  refactoring: "Clean up code. Hand structural redesign to `software-architecture`. Hand final diff review to `code-review`.",
  "security-ops": "Audit security. Hand cleanup to `refactoring`.",
  "software-architecture": "Design boundaries. Route to `code-review` for final checks.",
};

function writeAgents(files, retired = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-handoffs-"));
  for (const [name, body] of Object.entries(files)) {
    const dir = path.join(root, "skills", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "SKILL.md"),
      `---\nname: ${name}\ndescription: ${name} skill for handoff tests.\n---\n\n# ${name}\n\n${body}\n`,
    );
  }
  if (Object.keys(retired).length) {
    fs.writeFileSync(path.join(root, "retired-skills.json"), JSON.stringify(retired));
  }
  return root;
}

test("extracts handoffs from single, compound, and parenthesized targets", () => {
  const text = [
    "- Hand off to `code-review` before delivery.",
    "- Hand profiling to `performance-engineering` and security audits to `security-ops`.",
    "- Hand off domain work to the domain skill (`backend-systems`, `frontend-engineering`).",
    "```md",
    "- Hand off to `ignored-example`.",
    "```",
    "- Unrelated: use `not-a-handoff` here.",
  ].join("\n");
  assert.deepEqual(extractHandoffTargets(text), [
    { target: "code-review", line: 1 },
    { target: "performance-engineering", line: 2 },
    { target: "security-ops", line: 2 },
    { target: "backend-systems", line: 3 },
    { target: "frontend-engineering", line: 3 },
  ]);
});

test("extracts handoff targets from a table hand-off cell", () => {
  const text = "| Browser vitals | hand off | `web-vitals` / `finops-cost` |\n";
  assert.deepEqual(extractHandoffTargets(text), [
    { target: "finops-cost", line: 1 },
    { target: "web-vitals", line: 1 },
  ]);
});

test("builds edges, mutual pairs, and flags unknown, retired, and self targets", () => {
  const root = writeAgents(
    {
      ...SKILLS,
      "code-review": [
        "Hand off to `refactoring` and `security-ops`.",
        "Route to `does-not-exist`.",
        "Hand legacy work to `old-skill`.",
        "Hand off to `code-review`.",
      ].join("\n"),
    },
    { "old-skill": "refactoring" },
  );
  try {
    const report = buildReport(root);
    assert.deepEqual(report.edges, [
      { from: "code-review", to: "refactoring", lines: [8] },
      { from: "code-review", to: "security-ops", lines: [8] },
      { from: "refactoring", to: "code-review", lines: [8] },
      { from: "refactoring", to: "software-architecture", lines: [8] },
      { from: "security-ops", to: "refactoring", lines: [8] },
      { from: "software-architecture", to: "code-review", lines: [8] },
    ]);
    assert.deepEqual(report.mutual, [["code-review", "refactoring"]]);
    assert.deepEqual(report.unknown, [{ from: "code-review", target: "does-not-exist", line: 9 }]);
    assert.deepEqual(report.retired, [
      { from: "code-review", target: "old-skill", owner: "refactoring", line: 10 },
    ]);
    assert.deepEqual(report.self, [{ from: "code-review", line: 11 }]);
    assert.equal(report.summary.sources, 4);
    assert.equal(report.summary.targets, 4);
    assert.equal(problems(report).length, 3);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("formats readable output and a deterministic Mermaid graph", () => {
  const root = writeAgents(SKILLS);
  try {
    const report = buildReport(root);
    const text = formatReport(report);
    assert.match(text, /4 skills, 6 handoffs, 4 sources, 4 targets/);
    assert.match(text, /code-review -> refactoring, security-ops/);
    assert.match(text, /mutual handoffs \(1\): code-review <-> refactoring/);
    assert.match(text, /handoff targets OK\./);

    const mermaid = formatMermaid(report);
    assert.match(mermaid, /^flowchart LR/m);
    assert.match(mermaid, /skill_code_review <--> skill_refactoring/);
    assert.match(mermaid, /skill_security_ops --> skill_refactoring/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("parseCliArgs accepts options and rejects unknown arguments", () => {
  assert.deepEqual(parseCliArgs(["--json", "--check", "--agents=/tmp/a"]), {
    agentsRoot: "/tmp/a",
    json: true,
    mermaid: false,
    check: true,
    help: false,
  });
  assert.deepEqual(parseCliArgs(["--", "--mermaid", "--agents", "/tmp/b"]), {
    agentsRoot: "/tmp/b",
    json: false,
    mermaid: true,
    check: false,
    help: false,
  });
  assert.throws(() => parseCliArgs(["--agents"]), /needs a directory/);
  assert.throws(() => parseCliArgs(["--nope"]), /unknown option/);
  assert.throws(() => parseCliArgs(["extra"]), /unexpected argument/);
});

test("CLI exits 1 on broken handoffs only with --check", () => {
  const root = writeAgents({ "code-review": "Hand off to `missing-skill`." });
  try {
    const ok = spawnSync(process.execPath, [cli, "--agents", root], { encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /not a skill/);

    const checked = spawnSync(process.execPath, [cli, "--agents", root, "--check"], {
      encoding: "utf8",
    });
    assert.equal(checked.status, 1);
    assert.match(checked.stderr, /ERROR: code-review:\d+: handoff target 'missing-skill'/);

    const json = spawnSync(process.execPath, [cli, "--agents", root, "--json", "--check"], {
      encoding: "utf8",
    });
    assert.equal(json.status, 1);
    assert.equal(JSON.parse(json.stdout).unknown[0].target, "missing-skill");

    const mermaid = spawnSync(process.execPath, [cli, "--agents", root, "--mermaid"], {
      encoding: "utf8",
    });
    assert.equal(mermaid.status, 0, mermaid.stderr);
    assert.match(mermaid.stdout, /^flowchart LR/);

    const bad = spawnSync(process.execPath, [cli, "--bogus"], { encoding: "utf8" });
    assert.equal(bad.status, 2);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("real catalog handoffs resolve with no issues", () => {
  const report = buildReport(path.join(here, ".."));
  assert.ok(report.summary.edges > 20);
  assert.deepEqual(problems(report), []);
});
