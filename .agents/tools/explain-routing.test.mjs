import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildIndex, explainRanking, rankSkills } from "./skill-router.mjs";
import { explainFromDisk, formatExplanation, parseCliArgs } from "./explain-routing.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, "explain-routing.mjs");

const skills = [
  {
    name: "sql-authoring",
    description: "Tune PostgreSQL queries. Use for SQL joins, indexes, and slow query plans.",
  },
  {
    name: "ci-healing",
    description: "Fix failing CI workflows. Use for red pipelines, reruns, and build caches.",
  },
];

test("explanation keeps rankSkills order and sums its per-term contributions to the score", () => {
  const index = buildIndex(skills);
  const prompt = "PostgreSQL queries missingword";
  const ranking = rankSkills(prompt, index);
  const explanation = explainRanking(prompt, index);

  assert.deepEqual(
    explanation.ranked.map((row) => row.name),
    ranking.slice(0, 5).map((row) => row.name),
  );
  for (const row of explanation.ranked) {
    const expected = ranking.find((candidate) => candidate.name === row.name).score;
    assert.ok(Math.abs(row.score - expected) < 1e-9);
    const total = row.terms.reduce((sum, term) => sum + term.contribution, 0);
    assert.ok(Math.abs(total - row.score) < 1e-9);
  }
  assert.deepEqual(explanation.unmatched, ["missingword"]);
});

test("repeated prompt terms are counted and the margin names the runner-up", () => {
  const index = buildIndex(skills);
  const explanation = explainRanking("SQL SQL", index, { top: 1 });
  const ranking = rankSkills("SQL SQL", index);

  assert.equal(explanation.ranked.length, 1);
  const winner = explanation.ranked[0];
  assert.equal(winner.name, "sql-authoring");
  assert.equal(winner.terms[0].count, 2);
  assert.equal(winner.next, ranking[1].name);
  assert.ok(Math.abs(winner.margin - (ranking[0].score - ranking[1].score)) < 1e-9);
});

test("ranking explanation rejects an invalid top value", () => {
  const index = buildIndex(skills);
  assert.throws(() => explainRanking("SQL", index, { top: 0 }), RangeError);
  assert.throws(() => explainRanking("SQL", index, { top: 1.5 }), RangeError);
});

test("formatExplanation shows terms, vocabulary gap, and a no-match message", () => {
  const index = buildIndex(skills);
  const explanation = explainRanking("PostgreSQL queries keeps pipeline", index);
  const text = formatExplanation(explanation);

  assert.match(text, /unmatched: keep /);
  assert.match(text, /1\. sql-authoring  score/);
  assert.match(text, /postgresql\s+x1\s+tf=1\s+\+\d/);
  assert.match(text, /margin .* over ci-healing/);

  const miss = formatExplanation(explainRanking("zzzz", index));
  assert.match(miss, /no skill scored above 0/);
});

test("parseCliArgs accepts flags, equals forms, and prompts after --", () => {
  assert.deepEqual(parseCliArgs(["fix the build"]), {
    agentsRoot: ".agents",
    top: 3,
    json: false,
    help: false,
    prompt: "fix the build",
  });
  const parsed = parseCliArgs(["--json", "--top=2", "--agents=/tmp/demo", "--", "--literal", "prompt"]);
  assert.equal(parsed.json, true);
  assert.equal(parsed.top, 2);
  assert.equal(parsed.agentsRoot, "/tmp/demo");
  assert.equal(parsed.prompt, "--literal prompt");
  assert.equal(parseCliArgs(["--help"]).help, true);
  const wrapped = parseCliArgs(["--", "--top", "2", "--json", "fix build"]);
  assert.equal(wrapped.top, 2);
  assert.equal(wrapped.json, true);
  assert.equal(wrapped.prompt, "fix build");

  assert.throws(() => parseCliArgs([]), /prompt is required/);
  assert.throws(() => parseCliArgs(["--top", "0", "x"]), /--top must be an integer/);
  assert.throws(() => parseCliArgs(["--top", "21", "x"]), /--top must be an integer/);
  assert.throws(() => parseCliArgs(["--nope", "x"]), /unknown option/);
});

test("CLI reports the vocabulary gap and rejects an empty prompt", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "explain-routing-"));
  try {
    for (const skill of skills) {
      const dir = path.join(root, "skills", skill.name);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, "SKILL.md"),
        `---\nname: ${skill.name}\ndescription: ${skill.description}\n---\n\n# ${skill.name}\n`,
      );
    }
    const run = spawnSync(process.execPath, [cli, "--agents", root, "--json", "SQL index"], {
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
    const output = JSON.parse(run.stdout);
    assert.equal(output.ranked[0].name, "sql-authoring");
    assert.equal(output.unmatched.length, 0);

    const human = spawnSync(process.execPath, [cli, "--agents", root, "SQL index"], {
      encoding: "utf8",
    });
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stdout, /1\. sql-authoring/);

    const empty = spawnSync(process.execPath, [cli, "   "], { encoding: "utf8" });
    assert.equal(empty.status, 2);
    assert.match(empty.stderr, /a prompt is required/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("explainFromDisk reads the real skill frontmatter", () => {
  const result = explainFromDisk(path.join(here, ".."), "pull request failing checks");
  assert.equal(typeof result.ranked[0].name, "string");
  assert.equal(result.prompt, "pull request failing checks");
});
