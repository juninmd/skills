import assert from "node:assert/strict";
import test from "node:test";
import { checkPrEvidence } from "./check-pr-evidence.mjs";

const wrap = (e) => `## Summary\n- x\n\n## Evidence\n${e}\n\n## How to test\n- y\n`;

test("rejects body without Evidence section", () => {
  assert.equal(checkPrEvidence("## Summary\n- x").length, 1);
});

test("rejects untouched template (only comments)", () => {
  assert.ok(checkPrEvidence(wrap("<!-- Required -->")).length > 0);
});

test("rejects prose-only evidence", () => {
  assert.ok(checkPrEvidence(wrap("Tests pass, trust me, everything was verified locally.")).length > 0);
});

test("rejects local paths and raw branch URLs", () => {
  assert.ok(checkPrEvidence(wrap("![a](/tmp/shot.png)\n![b](https://raw.githubusercontent.com/o/r/b/a.png)")).length > 0);
});

test("accepts uploaded screenshot with context", () => {
  const e = "Surface: web, /home, 1280px\n![After](https://github.com/user-attachments/assets/1234-abcd)";
  assert.deepEqual(checkPrEvidence(wrap(e)), []);
});

const PRINT = "![Terminal: validate](https://github.com/user-attachments/assets/1234-abcd)";

test("terminal output needs its print, with or without a language tag", () => {
  for (const fence of ["```console", "```bash", "```", "```text"]) {
    const block = `${fence}\n$ pnpm run validate\nok\n\`\`\``;
    assert.match(checkPrEvidence(wrap(block)).join(), /needs a print/, fence);
    assert.deepEqual(checkPrEvidence(wrap(`${PRINT}\n\n${block}`)), [], fence);
  }
});

test("neither a badge nor an image pasted inside the block counts as the print", () => {
  const block = "```console\n$ x\nok\n```";
  const badge = "![Model](https://img.shields.io/badge/Model-x-0f766e)";
  assert.match(checkPrEvidence(wrap(`${block}\n${badge}`)).join(), /needs a print/);
  assert.match(checkPrEvidence(wrap(`\`\`\`console\n${PRINT}\n\`\`\``)).join(), /needs a print/);
});

test("tilde, list, quote, and CRLF blocks are terminal output too", () => {
  for (const block of ["~~~console\n$ x\n~~~", "- ```console\n  $ x\n  ```", "> ```console\n> $ x\n> ```", "```console\r\n$ x\r\n```"]) {
    const link = "Run: https://github.com/juninmd/skills/actions/runs/123";
    assert.match(checkPrEvidence(wrap(`${link}\n\n${block}`)).join(), /needs a print/, block);
  }
});

test("rendered excerpts and titled images are valid as they are", () => {
  assert.deepEqual(checkPrEvidence(wrap("````markdown\n# Title\n```js\nx\n```\n````")), []);
  assert.deepEqual(checkPrEvidence(wrap('![Terminal: validate output](https://github.com/user-attachments/assets/1 "After")')), []);
});

test("a contract payload stays valid as text, but does not excuse terminal output beside it", () => {
  const payload = '```json\n{ "id": "ord_789", "status": "pending" }\n```';
  assert.deepEqual(checkPrEvidence(wrap(payload)), []);
  assert.match(checkPrEvidence(wrap(`${payload}\n\n\`\`\`console\n$ curl x\n\`\`\``)).join(), /needs a print/);
});

test("accepts CI run link", () => {
  assert.deepEqual(
    checkPrEvidence(wrap("Gates green: https://github.com/juninmd/skills/actions/runs/123 (refactor, no behavior change)")),
    [],
  );
});

test("stops at next heading", () => {
  const body = "## Evidence\n\n## How to test\n```console\nx\n```";
  assert.ok(checkPrEvidence(body).length > 0);
});
