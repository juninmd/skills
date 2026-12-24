import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildScorecard,
  formatScorecard,
  parseCliArgs,
} from "./skill-scorecard.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, "skill-scorecard.mjs");

const SKILLS = {
  "sql-authoring":
    "Write and tune SQL. Use for PostgreSQL and MySQL queries, joins, window functions, CTEs, and index design.",
  "webapp-testing":
    "Drive a real browser. Use for Playwright end-to-end flows, authentication journeys, and visual regression.",
  "release-management":
    "Ship a version. Use for conventional commits, changelog generation, release branches, and GitHub Releases.",
};

function writeAgents(skills, evals) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-scorecard-"));
  for (const [name, description] of Object.entries(skills)) {
    const dir = path.join(root, "skills", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "SKILL.md"),
      `---\nname: ${name}\ndescription: ${description}\n---\n\n# ${name}\n`,
    );
  }
  for (const [name, data] of Object.entries(evals)) {
    const file = path.join(root, "evals", `${name}.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
  }
  return root;
}

const EVALS = {
  "sql-authoring": {
    skill_name: "sql-authoring",
    trigger: {
      positive: [
        { prompt: "Write a window function query over orders", top_k: 1 },
        { prompt: "Generate the changelog for this release", top_k: 1 },
      ],
      negative: [
        { prompt: "Run the Playwright end-to-end suite", owner: "webapp-testing" },
        { prompt: "Write a window function query over orders", owner: "webapp-testing" },
        { prompt: "Generate the changelog for this release", owner: "webapp-testing" },
      ],
    },
  },
};

test("parseCliArgs accepts flags, equals forms, and a skill after --", () => {
  assert.deepEqual(parseCliArgs(["sql-authoring"]), {
    agentsRoot: ".agents",
    neighbors: 3,
    json: false,
    help: false,
    skill: "sql-authoring",
  });
  const parsed = parseCliArgs([
    "--json",
    "--neighbors=5",
    "--agents=/tmp/demo",
    "--",
    "sql-authoring",
  ]);
  assert.equal(parsed.json, true);
  assert.equal(parsed.neighbors, 5);
  assert.equal(parsed.agentsRoot, "/tmp/demo");
  assert.equal(parsed.skill, "sql-authoring");
  assert.equal(parseCliArgs(["--help"]).help, true);
  assert.equal(parseCliArgs(["--json", "--", "--literal"]).skill, "--literal");
  assert.throws(() => parseCliArgs([]), /skill name is required/);
  assert.throws(() => parseCliArgs(["one", "two"]), /unexpected argument/);
  assert.throws(() => parseCliArgs(["--neighbors", "0", "x"]), /--neighbors must be an integer/);
  assert.throws(() => parseCliArgs(["--neighbors=21", "x"]), /--neighbors must be an integer/);
  assert.throws(() => parseCliArgs(["--neighbors", "x"]), /--neighbors must be an integer/);
  assert.throws(() => parseCliArgs(["--nope", "x"]), /unknown option/);
});

test("scorecard reports positive ranks, boundary outcomes, and neighbours", () => {
  const root = writeAgents(SKILLS, EVALS);
  try {
    const report = buildScorecard(root, "sql-authoring", { neighbors: 2 });
    assert.equal(report.skill, "sql-authoring");
    assert.equal(report.description, SKILLS["sql-authoring"]);

    assert.equal(report.positives.length, 2);
    const [own, foreign] = report.positives;
    assert.equal(own.rank, 1);
    assert.equal(own.winner, "sql-authoring");
    assert.equal(own.status, own.fragile ? "warn" : "pass");
    assert.ok(own.score > 0);
    assert.equal(foreign.rank > 1, true);
    assert.equal(foreign.status, "fail");
    assert.equal(foreign.withinTopK, false);

    const [owned, stillWins, wrongOwner] = report.negatives;
    assert.equal(owned.status, "pass");
    assert.equal(owned.winner, "webapp-testing");
    assert.equal(stillWins.status, "fail");
    assert.equal(stillWins.stillWins, true);
    assert.equal(wrongOwner.status, "fail");
    assert.equal(wrongOwner.ownerMismatch, true);
    assert.equal(wrongOwner.winner, "release-management");

    assert.equal(report.neighbors.length, 2);
    assert.ok(report.neighbors.every((row) => row.name !== "sql-authoring"));
    assert.ok(report.neighbors[0].similarity >= report.neighbors[1].similarity);

    assert.deepEqual(report.summary, {
      positives: 2,
      rank1: 1,
      fragile: report.positives.filter((row) => row.fragile).length,
      withinTopK: 1,
      negatives: 3,
      boundaryPasses: 1,
    });

    const text = formatScorecard(report);
    assert.match(text, /^scorecard: sql-authoring/m);
    assert.match(text, /routing: 1\/2 positive prompts rank first/);
    assert.match(text, /negative boundaries: 1\/3 stay with the declared owner/);
    assert.match(text, /sql-authoring still wins \(owner webapp-testing\)/);
    assert.match(text, /release-management wins, expected webapp-testing/);
    assert.match(text, /nearest description neighbours \(top 2\)/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("near-identical descriptions flag a collision and a fragile win", () => {
  const root = writeAgents(
    {
      alpha: "Audit database query plans and index design for slow PostgreSQL reads.",
      beta: "Audit database query plans and index design for slow PostgreSQL reads.",
    },
    {
      alpha: {
        skill_name: "alpha",
        trigger: {
          positive: [{ prompt: "audit database query plans", top_k: 1 }],
          negative: [{ prompt: "audit query plans", owner: "beta" }],
        },
      },
    },
  );
  try {
    const report = buildScorecard(root, "alpha", { neighbors: 1 });
    assert.equal(report.neighbors.length, 1);
    assert.equal(report.neighbors[0].name, "beta");
    assert.equal(report.neighbors[0].status, "error");
    assert.equal(report.positives[0].fragile, true);
    assert.equal(report.positives[0].status, "warn");
    assert.match(formatScorecard(report), /fragile margin .* over beta/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("scorecard rejects unknown skills, invalid evals, and bad inputs", () => {
  const root = writeAgents(
    SKILLS,
    {
      "sql-authoring": {
        skill_name: "sql-authoring",
        trigger: { positive: [{ prompt: "" }], negative: [] },
      },
      "webapp-testing": {
        skill_name: "webapp-testing",
        trigger: { positive: [], negative: [] },
      },
    },
  );
  try {
    assert.throws(() => buildScorecard(root, "ghost"), /no skill named 'ghost'/);
    assert.throws(() => buildScorecard(root, "release-management"), /missing routing evals/);
    assert.throws(() => buildScorecard(root, "sql-authoring"), /positive prompt must be a non-empty string/);
    assert.throws(() => buildScorecard(root, "webapp-testing", { neighbors: 0 }), RangeError);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("CLI prints human and JSON scorecards and exits 2 on input errors", () => {
  const root = writeAgents(SKILLS, EVALS);
  try {
    const json = spawnSync(
      process.execPath,
      [cli, "--agents", root, "--json", "--neighbors", "1", "sql-authoring"],
      { encoding: "utf8" },
    );
    assert.equal(json.status, 0, json.stderr);
    const report = JSON.parse(json.stdout);
    assert.equal(report.skill, "sql-authoring");
    assert.equal(report.neighbors.length, 1);

    const human = spawnSync(process.execPath, [cli, "--agents", root, "sql-authoring"], {
      encoding: "utf8",
    });
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stdout, /scorecard: sql-authoring/);

    const help = spawnSync(process.execPath, [cli, "--help"], { encoding: "utf8" });
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /Usage: node \.agents\/tools\/skill-scorecard\.mjs/);

    const missing = spawnSync(process.execPath, [cli, "--agents", root, "ghost"], {
      encoding: "utf8",
    });
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /no skill named 'ghost'/);

    const noArg = spawnSync(process.execPath, [cli], { encoding: "utf8" });
    assert.equal(noArg.status, 2);
    assert.match(noArg.stderr, /a skill name is required/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("buildScorecard reads the real repository catalog", () => {
  const report = buildScorecard(path.join(here, ".."), "code-review", { neighbors: 2 });
  assert.equal(report.skill, "code-review");
  assert.ok(report.positives.length >= 3);
  assert.ok(report.negatives.length >= 2);
  assert.equal(report.neighbors.length, 2);
  assert.match(formatScorecard(report), /scorecard: code-review/);
});
