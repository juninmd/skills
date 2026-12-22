import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkRules, rulesOf } from "../skills/qa-tester/scripts/spec-rules.mjs";

const DELTA = `## ADDED Requirements
### Requirement: Limite de tentativas
O sistema SHALL bloquear.

#### Scenario: Sexta tentativa
- **WHEN** a pessoa erra 6 vezes
- **THEN** vê "Aguarde"

#### Scenario: Depois da espera
- **THEN** entra

## REMOVED Requirements
### Requirement: Entrar sem senha
`;
const texts = (source, file) => rulesOf(source, file).map((r) => r.text);

test("every scenario of an OpenSpec change is a rule, and so is a removal with no scenario", () => {
  assert.deepEqual(rulesOf(DELTA, "spec.md"), [
    { line: 5, text: "Limite de tentativas / Sexta tentativa", change: "ADDED" },
    { line: 9, text: "Limite de tentativas / Depois da espera", change: "ADDED" },
    { line: 13, text: "Entrar sem senha", change: "REMOVED" },
  ]);
  assert.equal(rulesOf(DELTA.replaceAll("\n", "\r\n"), "spec.md").length, 3);
});

test("Spec Kit, Gherkin, and prose are read too; examples in code blocks are not rules", () => {
  assert.deepEqual(texts("1. **Given** a cart, **When** paid, **Then** closed\n- **FR-001**: System MUST save", "spec.md"), ["Given a cart, When paid, Then closed", "FR-001: System MUST save"]);
  assert.deepEqual(texts("# language: pt\nCenário: Pagar\n  Dado x\nScenario Outline: Many", "a.feature"), ["Pagar", "Many"]);
  assert.deepEqual(texts("- The app MUST answer\n```\nit MUST not count\n```\nmust is a word", "prd.md"), ["The app MUST answer"]);
});

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "specs-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "openspec"));
  fs.writeFileSync(path.join(root, "openspec/spec.md"), DELTA);
  return root;
}

test("a project with a specification cannot be reported without it", (t) => {
  const root = project(t);
  assert.match(checkRules({}, root).join(), /specs is missing/);
  assert.deepEqual(checkRules({ specs: "n/a: só o histórico arquivado" }, root), []);
});

test("a forgotten rule, a verdict without proof, and a broken rule without a finding are gaps", (t) => {
  const root = project(t);
  const rule = (line, more) => ({ rule: `openspec/spec.md:${line}`, status: "meets", seen: "mostrou", ...more });
  const check = (rules, findings) => checkRules({ specs: ["openspec/spec.md"], rules, findings }, root).join("\n");
  assert.equal(check([rule(5), rule(9), rule(13)]), "");
  assert.match(check([rule(5), rule(9)]), /spec\.md:13: rule without a verdict: Entrar sem senha/);
  assert.match(check([rule(5, { seen: "" }), rule(9), rule(13)]), /spec\.md:5: seen is missing/);
  const broken = [rule(5, { status: "breaks", finding: "B1" }), rule(9), rule(13)];
  assert.match(check(broken, [{ id: "B1", status: "fixed" }]), /breaks needs the finding/);
  assert.equal(check(broken, [{ id: "B1", status: "open" }]), "");
});
