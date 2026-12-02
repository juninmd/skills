// The security-ops audit validators are shipped scripts, not prose: an audit
// run depends on them exiting non-zero for a malformed findings or ledger file.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const tools = path.dirname(fileURLToPath(import.meta.url));
const scripts = path.join(tools, "..", "skills", "security-ops", "scripts");

function run(script, contents) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "security-audit-"));
  const file = path.join(directory, "input.json");
  fs.writeFileSync(file, contents);
  try {
    return { status: 0, output: execFileSync(process.execPath, [path.join(scripts, script), file], { encoding: "utf8" }) };
  } catch (error) {
    return { status: error.status, output: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}

const confirmed = {
  fingerprint: "f1",
  title: "t",
  description: "d",
  root_cause: "r",
  intended_behavior: "i",
  trace: { entrypoint: "a" },
  evidence: ["e"],
  conditions: [],
  execution: "x",
  remediation: "r",
  severity: "high",
  confidence: "high",
};
const needsValidation = {
  fingerprint: "f2",
  title: "t",
  description: "d",
  claimed_root_cause: "c",
  trace: { entrypoint: "a" },
  evidence: ["e"],
  blockers: ["b"],
  validation_plan: { local: "run it" },
};
const rejected = {
  fingerprint: "f3",
  title: "t",
  description: "d",
  claimed_root_cause: "c",
  trace: { entrypoint: "a" },
  evidence: ["e"],
  reason: "disproved",
};

test("findings validator accepts one record per verdict", () => {
  const result = run("validate-findings.mjs", JSON.stringify([confirmed, needsValidation, rejected]));
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /findings ok: 3 records/);
});

test("findings validator rejects mixed verdict fields and duplicate fingerprints", () => {
  const mixed = run("validate-findings.mjs", JSON.stringify([{ ...confirmed, blockers: ["b"] }]));
  assert.equal(mixed.status, 1);
  assert.match(mixed.output, /must not carry 'blockers'/);

  const duplicate = run("validate-findings.mjs", JSON.stringify([confirmed, confirmed]));
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.output, /duplicate fingerprint/);
});

test("findings validator rejects a needs_validation record without a plan", () => {
  const { validation_plan, ...withoutPlan } = needsValidation;
  const result = run("validate-findings.mjs", JSON.stringify([withoutPlan]));
  assert.equal(result.status, 1);
  assert.match(result.output, /no nonempty validation_plan/);
});

const unit = (id) => ({
  coverage_id: id,
  canonical_refs: {},
  surface: "s",
  boundary: "b",
  subsystem: "p",
  attack_class: "x",
  starting_paths: [],
  status: "planned",
});

test("ledger validator accepts unique sorted units", () => {
  const result = run("validate-coverage-ledger.mjs", JSON.stringify([unit("a"), unit("b")]));
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /2 units, ids unique and sorted/);
});

test("ledger validator rejects duplicate ids and unsorted units", () => {
  const duplicate = run("validate-coverage-ledger.mjs", JSON.stringify([unit("a"), unit("a")]));
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.output, /duplicate coverage_id/);

  const unsorted = run("validate-coverage-ledger.mjs", JSON.stringify([unit("b"), unit("a")]));
  assert.equal(unsorted.status, 1);
  assert.match(unsorted.output, /not sorted/);
});

test("ledger validator rejects a missing semantic field", () => {
  const { attack_class, ...broken } = unit("a");
  const result = run("validate-coverage-ledger.mjs", JSON.stringify([broken]));
  assert.equal(result.status, 1);
  assert.match(result.output, /missing 'attack_class'/);
});
