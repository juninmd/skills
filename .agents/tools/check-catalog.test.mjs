import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  CATALOG_END,
  CATALOG_START,
  renderCatalog,
  replaceCatalog,
  summarize,
  writeCatalog,
} from "./catalog.mjs";
import { checkCatalog } from "./check-catalog.mjs";

const skills = [
  {
    name: "sample-skill",
    metadata: {
      description: "Validate sample behavior. Use for metadata and catalog tests.",
    },
  },
];

test("renders a deterministic catalog from descriptions", () => {
  assert.match(renderCatalog(skills), /\| `sample-skill` \| metadata and catalog tests \|/);
});

test("replaces only the marked catalog block", () => {
  const readme = `Before\n${CATALOG_START}\nstale\n${CATALOG_END}\nAfter\n`;
  const result = replaceCatalog(readme, renderCatalog(skills));
  assert.match(result, /^Before/);
  assert.match(result, /sample-skill/);
  assert.match(result, /After\n$/);
});

test("rejects README files without catalog markers", () => {
  assert.throws(() => replaceCatalog("# README\n", renderCatalog(skills)), /markers/);
});

test("detects and repairs catalog drift end to end", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-catalog-"));
  const skillDirectory = path.join(root, ".agents", "skills", "sample-skill");
  fs.mkdirSync(skillDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(skillDirectory, "SKILL.md"),
    `---
name: sample-skill
description: Validate sample behavior. Use for metadata and catalog tests.
---

## Checklist
- [ ] Validate.
`,
  );
  fs.writeFileSync(
    path.join(root, "README.md"),
    `1 skills\n${CATALOG_START}\nstale\n${CATALOG_END}\n`,
  );

  assert.ok(checkCatalog(root).some((error) => error.includes("stale")));
  writeCatalog(root);
  assert.deepEqual(checkCatalog(root), []);
});

test("rejects a catalog over the skill ceiling", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-ceiling-"));
  for (const name of ["one-skill", "two-skill"]) {
    const directory = path.join(root, ".agents", "skills", name);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(
      path.join(directory, "SKILL.md"),
      `---
name: ${name}
description: Validate ${name}. Use for ceiling tests.
---
`,
    );
  }
  fs.writeFileSync(path.join(root, "README.md"), `2 skills
${CATALOG_START}
${CATALOG_END}
`);

  assert.ok(checkCatalog(root, 1).some((error) => error.includes("1-skill ceiling")));
  assert.ok(!checkCatalog(root, 2).some((error) => error.includes("ceiling")));
});

test("keeps trigger phrases out of the catalog summary", () => {
  const withTriggers = [{
    name: "sample-skill",
    metadata: { description: "Validate sample behavior. Use for metadata and catalog tests. Trigger on 'check the catalog', 'is it stale'." },
  }];
  assert.match(renderCatalog(withTriggers), /\| `sample-skill` \| metadata and catalog tests \|/);
});

test("summarizes the scope after a leading trigger clause", () => {
  assert.equal(
    summarize("Trigger on 'browser extension', 'manifest v3': content scripts, service workers, permissions. Not frontend-engineering."),
    "content scripts, service workers, permissions",
  );
});

test("does not truncate summaries at dots inside tokens", () => {
  assert.equal(summarize("Build and fix .NET services. Trigger on 'x'."), "Build and fix .NET services");
  assert.equal(summarize("Diagnose http.Server timeouts. Trigger on 'x'."), "Diagnose http.Server timeouts");
  assert.equal(summarize("Audit README.md conventions. Trigger on 'x'."), "Audit README.md conventions");
});

test("reports skills whose catalog summary is empty", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-empty-summary-"));
  const skillDirectory = path.join(root, ".agents", "skills", "sample-skill");
  fs.mkdirSync(skillDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(skillDirectory, "SKILL.md"),
    `---
name: sample-skill
description: "Trigger on 'x', 'y'."
---
`,
  );
  fs.writeFileSync(
    path.join(root, "README.md"),
    `1 skills\n${CATALOG_START}\n${CATALOG_END}\n`,
  );

  assert.ok(
    checkCatalog(root).some((error) =>
      error.includes(
        'catalog summary for sample-skill is empty; write the skill scope before or after the "Trigger on" clause in .agents/skills/sample-skill/SKILL.md, then run pnpm run catalog:generate',
      ),
    ),
  );
});

test("drops a leading routing phrase so the summary describes scope", () => {
  assert.equal(
    summarize("Use when building MCP servers: tool schemas, stdio. Trigger on 'build an MCP server'."),
    "Building MCP servers: tool schemas, stdio",
  );
  assert.equal(summarize("Use for golden eval sets, rubrics. Trigger on 'LLM evals'."), "golden eval sets, rubrics");
});

test("rejects a committed catalog row that starts with a routing phrase", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "skill-routing-phrase-"));
  const skillDirectory = path.join(root, ".agents", "skills", "sample-skill");
  fs.mkdirSync(skillDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(skillDirectory, "SKILL.md"),
    `---
name: sample-skill
description: Use when building sample things. Trigger on 'x'.
---
`,
  );
  fs.writeFileSync(path.join(root, "README.md"), `1 skills\n${CATALOG_START}\n${CATALOG_END}\n`);
  writeCatalog(root);
  assert.deepEqual(checkCatalog(root), []);
  const readme = path.join(root, "README.md");
  fs.writeFileSync(readme, fs.readFileSync(readme, "utf8").replace("| Building sample things |", "| Use when building sample things |"));
  assert.ok(checkCatalog(root).some((error) => error.includes("stale")));
  assert.ok(
    checkCatalog(root).some((error) =>
      error.includes("catalog summary for sample-skill starts with the routing phrase 'Use when'"),
    ),
  );
});
