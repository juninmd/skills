import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  auditEvals,
  auditFromDisk,
  formatAudit,
  normalizePrompt,
  parseCliArgs,
} from "./audit-evals.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = path.join(here, "audit-evals.mjs");

function entry(skill, positive = [], negative = []) {
  return {
    file: `${skill}.json`,
    data: { skill_name: skill, trigger: { positive, negative } },
  };
}

function createAgents(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "eval-audit-"));
  for (const [name, contents] of Object.entries(files)) {
    const target = path.join(root, "evals", name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, typeof contents === "string" ? contents : JSON.stringify(contents));
  }
  fs.mkdirSync(path.join(root, "skills", "sql-authoring"), { recursive: true });
  fs.mkdirSync(path.join(root, "skills", "ci-healing"), { recursive: true });
  return root;
}

test("normalizePrompt ignores case, accents, and punctuation so boundaries collide reliably", () => {
  assert.equal(normalizePrompt("  Homologue essa MUDANÇA!  "), "homologue essa mudanca");
  assert.equal(normalizePrompt("CI is red -- fix it?"), "ci is red fix it");
});

test("clean corpus passes and counts prompts and owners", () => {
  const report = auditEvals(
    [
      entry("sql-authoring", ["tune a slow postgres query"], [{ prompt: "fix red ci", owner: "ci-healing" }]),
      entry("ci-healing", ["fix red ci builds"], [{ prompt: "tune a slow postgres query", owner: "sql-authoring" }]),
    ],
    { skillNames: ["sql-authoring", "ci-healing"] },
  );
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.stats, {
    files: 2,
    prompts: 4,
    positives: 2,
    negatives: 2,
    negativeOwners: 2,
  });
  assert.match(formatAudit(report), /Audit OK/);
});

test("duplicate prompts in the same skill and kind are flagged", () => {
  const report = auditEvals(
    [entry("sql-authoring", ["Tune a slow query", "tune a slow query!"])],
    { skillNames: ["sql-authoring"] },
  );
  assert.equal(report.errors.length, 1);
  assert.match(report.errors[0], /duplicate positive prompt/);
});

test("a prompt positive for two skills is a conflict", () => {
  const report = auditEvals(
    [
      entry("sql-authoring", ["tune a slow query"]),
      entry("ci-healing", ["Tune a slow query"]),
    ],
    { skillNames: ["sql-authoring", "ci-healing"] },
  );
  assert.ok(report.errors.some((error) => /positive for multiple skills: sql-authoring, ci-healing/.test(error)));
});

test("negative prompts require a known owner distinct from the declaring skill", () => {
  const report = auditEvals(
    [
      entry("sql-authoring", ["tune a slow query"], [
        { prompt: "fix red ci" },
        { prompt: "deploy containers", owner: "sql-authoring" },
        { prompt: "write docs", owner: "ghost-skill" },
      ]),
    ],
    { skillNames: ["sql-authoring", "ci-healing"] },
  );
  assert.ok(report.errors.some((error) => /must name its owning skill/.test(error)));
  assert.ok(report.errors.some((error) => /names its own skill/.test(error)));
  assert.ok(report.errors.some((error) => /owner 'ghost-skill' is not a known skill/.test(error)));
});

test("a boundary cannot claim a prompt that is positive for another skill", () => {
  const report = auditEvals(
    [
      entry("sql-authoring", [], [{ prompt: "write migration docs", owner: "ci-healing" }]),
      entry("ci-healing", ["fix red ci"]),
      entry("docs", ["write migration docs"]),
    ],
    { skillNames: ["sql-authoring", "ci-healing", "docs"] },
  );
  assert.ok(
    report.errors.some((error) =>
      /boundary claims "write migration docs" belongs to 'ci-healing', but it is positive for 'docs'/.test(error),
    ),
  );
});

test("conflicting negative owners and positive/negative inside one skill are errors", () => {
  const report = auditEvals(
    [
      entry("sql-authoring", ["fix red ci"], [{ prompt: "fix red ci", owner: "ci-healing" }]),
      entry("ci-healing", [], [{ prompt: "FIX red ci", owner: "sql-authoring" }]),
    ],
    { skillNames: ["sql-authoring", "ci-healing"] },
  );
  assert.ok(report.errors.some((error) => /both positive and negative for 'sql-authoring'/.test(error)));
  assert.ok(report.errors.some((error) => /conflicting negative owners: ci-healing, sql-authoring/.test(error)));
});

test("malformed JSON, shape, top_k, and empty prompts are reported", () => {
  const report = auditEvals(
    [
      { file: "broken.json", parseError: "Unexpected token" },
      { file: "wrong.json", data: { skill_name: "other", trigger: { positive: [], negative: [] } } },
      { file: "shape.json", data: { skill_name: "shape", trigger: [] } },
      entry("sql-authoring", [{ prompt: "tune query", top_k: 0 }, { prompt: "   " }, "!!!"], []),
      { file: "lists.json", data: { skill_name: "lists", trigger: { positive: "no", negative: [] } } },
      entry("sql-authoring", ["duplicate file"]),
    ],
    { skillNames: ["sql-authoring", "shape", "lists"] },
  );
  assert.ok(report.errors.some((error) => /broken\.json: invalid JSON/.test(error)));
  assert.ok(report.errors.some((error) => /wrong\.json: skill_name 'other' must equal/.test(error)));
  assert.ok(report.errors.some((error) => /shape\.json: trigger must be an object/.test(error)));
  assert.ok(report.errors.some((error) => /lists\.json: trigger\.positive must be an array/.test(error)));
  assert.ok(report.errors.some((error) => /top_k must be an integer from 1 to 5/.test(error)));
  assert.ok(report.errors.some((error) => /prompt must be a non-empty string/.test(error)));
  assert.ok(report.errors.some((error) => /prompt has no searchable tokens/.test(error)));
  assert.ok(report.errors.some((error) => /listed twice/.test(error)));
});

test("CLI reports JSON, exits 1 on findings, and exits 2 on bad usage", () => {
  const root = createAgents({
    "sql-authoring.json": {
      skill_name: "sql-authoring",
      trigger: { positive: ["tune a slow query"], negative: [{ prompt: "fix red ci" }] },
    },
  });
  const failed = spawnSync(process.execPath, [cli, "--json", root], { encoding: "utf8" });
  assert.equal(failed.status, 1);
  const report = JSON.parse(failed.stdout);
  assert.ok(report.errors.some((error) => /must name its owning skill/.test(error)));

  const cleanRoot = createAgents({
    "sql-authoring.json": {
      skill_name: "sql-authoring",
      trigger: {
        positive: ["tune a slow query"],
        negative: [{ prompt: "fix red ci", owner: "ci-healing" }],
      },
    },
  });
  const clean = spawnSync(process.execPath, [cli, cleanRoot], { encoding: "utf8" });
  assert.equal(clean.status, 0);
  assert.match(clean.stdout, /Audit OK/);

  const usage = spawnSync(process.execPath, [cli, "--bogus"], { encoding: "utf8" });
  assert.equal(usage.status, 2);
});

test("parseCliArgs accepts a root, --json, --help, and rejects extras", () => {
  assert.deepEqual(parseCliArgs(["fixtures", "--json"]), {
    agentsRoot: "fixtures",
    json: true,
    help: false,
  });
  assert.equal(parseCliArgs(["--help"]).help, true);
  assert.throws(() => parseCliArgs(["--nope"]), /unknown option/);
  assert.throws(() => parseCliArgs(["a", "b"]), /unexpected argument/);
});

test("the repository eval corpus passes the audit", () => {
  const report = auditFromDisk(new URL("..", import.meta.url).pathname);
  assert.deepEqual(report.errors, []);
  assert.ok(report.stats.prompts >= 600);
});
