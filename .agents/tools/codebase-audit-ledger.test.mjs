// The codebase-audit ledger renderer is a shipped script: an audit run depends
// on it rejecting malformed findings and sorting real ones by severity.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "skills", "codebase-audit", "scripts", "render-ledger.mjs");

function withFile(t, contents, callback) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "codebase-audit-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, "findings.json");
  fs.writeFileSync(file, typeof contents === "string" ? contents : JSON.stringify(contents));
  return callback(file, directory);
}

function run(args) {
  const result = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

const finding = (overrides) => ({
  id: "F1",
  title: "Query in a loop",
  severity: "high",
  owner: "performance-engineering",
  area: "api",
  impact: "p95 latency grows with order count",
  remediation: "batch the lookup",
  evidence: ["src/orders.mjs:42"],
  ...overrides,
});

const critical = finding({
  id: "C1",
  title: "Token leaked in log",
  severity: "critical",
  owner: "security-ops",
  area: "auth",
  evidence: ["src/auth.mjs:10"],
});
const low = finding({
  id: "L1",
  title: "Missing label",
  severity: "low",
  owner: "observability",
  area: "ui",
  evidence: ["src/ui.mjs:3"],
});

test("accepts a valid findings array and renders critical before low", (t) => {
  withFile(t, [low, critical], (file) => {
    const check = run([file, "--check"]);
    assert.equal(check.status, 0, check.stderr);
    assert.match(check.stdout, /findings ok: 2 records/);

    const markdown = run([file]);
    assert.equal(markdown.status, 0, markdown.stderr);
    assert.match(markdown.stdout, /^# Codebase Audit Findings Ledger/);
    assert.match(markdown.stdout, /critical/);
    assert.match(markdown.stdout, /security-ops/);
    assert.ok(markdown.stdout.indexOf("C1") < markdown.stdout.indexOf("L1"), markdown.stdout);
  });
});

test("rejects malformed findings with meaningful errors", (t) => {
  const cases = [
    ["missing required field", [finding({ title: undefined })], /title/],
    ["invalid severity", [finding({ severity: "urgent" })], /severity/],
    ["unknown owner", [finding({ owner: "frontend-engineering" })], /owner/],
    ["duplicate id", [finding({ id: "D1" }), finding({ id: "D1" })], /duplicate id/],
    ["empty evidence", [finding({ evidence: [] })], /evidence/],
  ];
  for (const [name, data, pattern] of cases) {
    withFile(t, data, (file) => {
      const result = run([file, "--check"]);
      assert.equal(result.status, 1, name);
      assert.match(result.stderr, /^ERROR: /m, name);
      assert.match(result.stderr, pattern, name);
    });
  }
});

test("--help exits 0, while unknown flags and missing files exit 2", (t) => {
  const help = run(["--help"]);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage: node render-ledger\.mjs/);

  const unknown = run(["--bogus"]);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown option/);

  withFile(t, [], (_file, directory) => {
    const missing = run([path.join(directory, "missing.json")]);
    assert.equal(missing.status, 2);
    assert.match(missing.stderr, /cannot be read/);
  });
});

test("--json sorts by severity rank and defaults status to open", (t) => {
  const medium = finding({ id: "M1", severity: "medium", status: "fixed" });
  withFile(t, [low, medium, critical], (file) => {
    const result = run([file, "--json"]);
    assert.equal(result.status, 0, result.stderr);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.map((item) => item.id), ["C1", "M1", "L1"]);
    assert.deepEqual(parsed.map((item) => item.status), ["open", "fixed", "open"]);
  });
});
