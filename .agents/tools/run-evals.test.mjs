import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { listSkills } from "./skill-metadata.mjs";
import { buildIndex, rankSkills, descriptionCollisions, routableDescription, stem, tokenize } from "./skill-router.mjs";
import { evaluate, parseCliArgs } from "./run-evals.mjs";

const SKILLS = [
  {
    name: "sql-authoring",
    description:
      "Write and tune SQL. Use for PostgreSQL and MySQL queries, joins, window functions, CTEs, and index design.",
  },
  {
    name: "webapp-testing",
    description:
      "Drive a real browser. Use for Playwright end-to-end flows, authentication journeys, and visual regression.",
  },
  {
    name: "release-management",
    description:
      "Ship a version. Use for conventional commits, changelog generation, release branches, and GitHub Releases.",
  },
];

const caseFile = (name, positive, negative) => ({
  file: `${name}.json`,
  data: { skill_name: name, trigger: { positive, negative } },
});

const FULL_CASES = [
  caseFile(
    "sql-authoring",
    [
      { prompt: "Write a window function query over orders" },
      { prompt: "Design the index for this PostgreSQL table" },
      { prompt: "Turn this into a SQL join with a CTE" },
    ],
    [
      { prompt: "Run the Playwright end-to-end suite", owner: "webapp-testing" },
      { prompt: "Generate the changelog for this release", owner: "release-management" },
    ],
  ),
  caseFile(
    "webapp-testing",
    [
      { prompt: "Drive the browser through the login journey" },
      { prompt: "Write a Playwright end-to-end test" },
      { prompt: "Add a visual regression check in the browser" },
    ],
    [
      { prompt: "Design the PostgreSQL index", owner: "sql-authoring" },
      { prompt: "Cut the release branch", owner: "release-management" },
    ],
  ),
  caseFile(
    "release-management",
    [
      { prompt: "Generate the changelog from conventional commits" },
      { prompt: "Cut a release branch and publish the GitHub Release" },
      { prompt: "Bump the version for this release" },
    ],
    [
      { prompt: "Write a SQL window function", owner: "sql-authoring" },
      { prompt: "Run the Playwright browser flow", owner: "webapp-testing" },
    ],
  ),
];

test("stemming clusters obvious inflections", () => {
  assert.equal(stem("migrations"), stem("migration"));
  assert.equal(stem("caching"), stem("cache"));
  assert.equal(stem("committed"), stem("commit"));
});

test("abbreviations collide with the word they stand for", () => {
  assert.equal(stem("repository"), stem("repo"));
  assert.equal(stem("repositories"), stem("repos"));
  assert.equal(stem("repositories"), stem("repository"));
  assert.equal(stem("kubernetes"), stem("k8s"));
  assert.equal(stem("databases"), stem("db"));
  assert.equal(stem("dependencies"), stem("deps"));
  assert.equal(stem("configuration"), stem("config"));
  assert.equal(stem("accessibility"), stem("a11y"));
});

test("a plural is stripped once, not twice", () => {
  // "databases" loses "es" in the suffix loop; taking the trailing "s" off the
  // result too would split it from "database".
  assert.equal(stem("databases"), stem("database"));
  assert.equal(stem("phases"), stem("phase"));
  // The -ing/-ed double-letter rule must not fire after an -es strip.
  assert.equal(stem("classes"), stem("class"));
  assert.equal(stem("processes"), stem("process"));
  // ...but it still does its own job.
  assert.equal(stem("committed"), stem("commit"));
  assert.equal(stem("skills"), stem("skill"));
});

test("tokenize drops stop words and splits hyphenated names", () => {
  assert.deepEqual(tokenize("Use the sql-authoring skill"), ["sql", "author", "skill"]);
});

test("tokenize strips accents instead of splitting words at them", () => {
  assert.deepEqual(tokenize("homologação e evidência"), ["homologacao", "evidencia"]);
  assert.deepEqual(tokenize("revisão de código"), ["revisao", "codigo"]);
});

test("ranking is deterministic and puts the owning skill first", () => {
  const index = buildIndex(SKILLS);
  const first = rankSkills("Write a window function query in PostgreSQL", index);
  const second = rankSkills("Write a window function query in PostgreSQL", index);
  assert.equal(first[0].name, "sql-authoring");
  assert.deepEqual(first, second);
});

test("a clean catalog produces no errors", () => {
  const report = evaluate(SKILLS, FULL_CASES);
  assert.deepEqual(report.errors, []);
  assert.equal(report.stats.rank1, 9);
  assert.equal(report.stats.rank1Rate, 1);
});

test("a skill without a case file fails coverage", () => {
  const report = evaluate(SKILLS, FULL_CASES.slice(0, 2));
  assert.ok(report.errors.some((error) => error.includes("missing routing evals")));
});

test("a case file whose skill_name disagrees with the file name fails", () => {
  const broken = [...FULL_CASES];
  broken[0] = { ...broken[0], data: { ...broken[0].data, skill_name: "not-a-skill" } };
  const report = evaluate(SKILLS, broken);
  assert.ok(report.errors.some((error) => error.includes("must equal the file name")));
});

test("too few prompts fails the schema gate", () => {
  const thin = [...FULL_CASES];
  thin[0] = caseFile(
    "sql-authoring",
    [{ prompt: "Write a window function query over orders" }],
    [{ prompt: "Run the Playwright suite", owner: "webapp-testing" }],
  );
  const report = evaluate(SKILLS, thin);
  assert.ok(report.errors.some((error) => error.includes("at least 3 positive")));
  assert.ok(report.errors.some((error) => error.includes("at least 2 negative")));
});

test("a positive prompt outside top_k is reported with its winner", () => {
  const drifted = [...FULL_CASES];
  drifted[0] = caseFile(
    "sql-authoring",
    [
      { prompt: "Write a window function query over orders" },
      { prompt: "Design the index for this PostgreSQL table" },
      { prompt: "Publish the GitHub Release from conventional commits", top_k: 1 },
    ],
    FULL_CASES[0].data.trigger.negative,
  );
  const report = evaluate(SKILLS, drifted);
  assert.ok(report.errors.some((error) => error.includes("winner was 'release-management'")));
});

test("a negative prompt the skill wins is reported", () => {
  const wrong = [...FULL_CASES];
  wrong[0] = caseFile("sql-authoring", FULL_CASES[0].data.trigger.positive, [
    { prompt: "Design the PostgreSQL index for this table", owner: "webapp-testing" },
    { prompt: "Cut the release branch", owner: "release-management" },
  ]);
  const report = evaluate(SKILLS, wrong);
  assert.ok(report.errors.some((error) => error.includes("must not win")));
});

test("a negative prompt whose declared owner does not win is reported", () => {
  const drifted = [...FULL_CASES];
  drifted[0] = caseFile("sql-authoring", FULL_CASES[0].data.trigger.positive, [
    // sql-authoring stays out of the way, so "must not win" does not fire — but
    // the skill the case says owns the prompt does not win it either.
    { prompt: "Run the Playwright suite", owner: "release-management" },
    { prompt: "Cut the release branch", owner: "release-management" },
  ]);
  const report = evaluate(SKILLS, drifted);
  assert.ok(report.errors.some((error) => error.includes("is declared to belong to")));
  assert.ok(!report.errors.some((error) => error.includes("must not win")));
});

test("a negative prompt naming an unknown owner fails", () => {
  const wrong = [...FULL_CASES];
  wrong[0] = caseFile("sql-authoring", FULL_CASES[0].data.trigger.positive, [
    { prompt: "Run the Playwright suite", owner: "no-such-skill" },
    { prompt: "Cut the release branch", owner: "release-management" },
  ]);
  const report = evaluate(SKILLS, wrong);
  assert.ok(report.errors.some((error) => error.includes("unknown skill")));
});

test("an unreachable skill is reported", () => {
  const shadowed = [
    ...SKILLS,
    { name: "sql-authoring-duplicate", description: SKILLS[0].description },
  ];
  const cases = [
    ...FULL_CASES,
    caseFile(
      "sql-authoring-duplicate",
      [
        { prompt: "Write a window function query over orders" },
        { prompt: "Design the index for this PostgreSQL table" },
        { prompt: "Turn this into a SQL join with a CTE" },
      ],
      [
        { prompt: "Run the Playwright suite", owner: "webapp-testing" },
        { prompt: "Cut the release branch", owner: "release-management" },
      ],
    ),
  ];
  const report = evaluate(shadowed, cases);
  assert.ok(report.errors.some((error) => error.includes("unreachable")));
});

test("near-duplicate descriptions are flagged as a collision", () => {
  const duplicated = [
    ...SKILLS,
    { name: "sql-writing", description: SKILLS[0].description },
  ];
  const collisions = descriptionCollisions(duplicated);
  assert.equal(collisions[0].left, "sql-authoring");
  assert.equal(collisions[0].right, "sql-writing");
  assert.ok(collisions[0].similarity > 0.99, `expected a near-1 score, got ${collisions[0].similarity}`);
});

test("invalid JSON in a case file is reported, not thrown", () => {
  const report = evaluate(SKILLS, [
    ...FULL_CASES,
    { file: "broken.json", parseError: "Unexpected token" },
  ]);
  assert.ok(report.errors.some((error) => error.includes("invalid JSON")));
});

test("a Not boundary is not indexed, so it cannot attract the sibling it names", () => {
  assert.equal(
    routableDescription("Build pages. Trigger on 'build this page'. Not frontend-engineering."),
    "Build pages. Trigger on 'build this page'.",
  );
  const skills = listSkills(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "skills")).map((skill) => ({
    name: skill.name,
    description: String(skill.metadata.description ?? "").trim(),
  }));
  const ranked = rankSkills("use frontend engineering", buildIndex(skills));
  assert.equal(
    ranked[0].name,
    "frontend-engineering",
    `won by ${ranked[0].name}; the Not clause on frontend-ui-audit was counting as a match`,
  );
});

test("CLI parsing keeps flag values out of the agents path", () => {
  const options = parseCliArgs(["--check", "--min-rank1", "95", ".agents"]);
  assert.equal(options.agentsRoot, ".agents");
  assert.equal(options.check, true);
  assert.equal(options.minRank1, 95);
  assert.equal(parseCliArgs(["--min-rank1=80", "custom"]).minRank1, 80);
});

test("CLI parsing rejects a missing or invalid threshold instead of disabling it", () => {
  for (const argv of [
    ["--min-rank1"],
    ["--min-rank1", "--check"],
    ["--min-rank1", "abc"],
    ["--min-rank1=0"],
    ["--min-rank1=101"],
    ["--min-rank1="],
    ["--min-rank1", "95", "--unknown"],
  ]) {
    assert.throws(() => parseCliArgs(argv), /--min-rank1|unknown option/, argv.join(" "));
  }
});

test("a positive ranked second inside top_k warns instead of passing silently", () => {
  const catalog = [
    {
      name: "invoice-audit",
      description:
        "Audit invoices and billing ledgers. Use for invoice reconciliation, duplicate charges, and refund review.",
    },
    {
      name: "ledger-export",
      description:
        "Export accounting data. Use for CSV exports of ledgers, bank feeds, and tax periods.",
    },
  ];
  const cases = [
    caseFile("invoice-audit", [
      { prompt: "Reconcile the invoice ledger for refunds" },
      { prompt: "Check duplicate charges on invoices" },
      { prompt: "Export the ledger CSV for tax" },
    ], []),
  ];
  const report = evaluate(catalog, cases);
  const row = report.results.find((result) => result.prompt === "Export the ledger CSV for tax");
  assert.equal(row.rank, 2, "fixture must put the owner second");
  assert.ok(report.warnings.some((warning) => warning.includes("ranks 2, not first")));
  assert.equal(report.errors.filter((error) => error.includes("ranks")).length, 0);
});
