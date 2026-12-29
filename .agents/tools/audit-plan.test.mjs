import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AUDITS, classify, lineSignals, parseNameStatus } from "../skills/finishing-dev/scripts/audit-plan.mjs";

const script = fileURLToPath(new URL("../skills/finishing-dev/scripts/audit-plan.mjs", import.meta.url));
const ids = (entries) => classify(entries).audits.map((a) => a.id);
// Built at runtime so this file does not trip the very markers it tests.
const ONLY = ["it", "only"].join(".");
const SKIP = ["test", "skip"].join(".");
const signalText = (signals) => signals.map((s) => `${s.level}:${s.text}`).join("\n");

test("a docs-only change asks for docs checks, not a regression gate or smoke run", () => {
  assert.deepEqual(ids([{ status: "M", path: "README.md" }]), ["docs"]);
});

test("runtime code always gets a base-vs-head regression gate and a smoke run", () => {
  assert.deepEqual(ids([{ status: "M", path: "src/math.ts" }, { status: "M", path: "src/math.test.ts" }]), ["regression", "smoke"]);
});

test("each high-risk surface routes to the audit that owns it", () => {
  const audits = ids([
    { status: "M", path: "api/openapi.yaml" },
    { status: "A", path: "db/migrations/0002_add_email.sql" },
    { status: "M", path: "pnpm-lock.yaml" },
    { status: "M", path: "src/auth/session.ts" },
    { status: "M", path: ".github/workflows/ci.yml" },
    { status: "M", path: "web/Button.tsx" },
    { status: "M", path: "src/orders/repository.ts" },
    { status: "M", path: "src/webhooks/stripe.ts" },
    { status: "M", path: "src/telemetry.ts" },
  ]);
  for (const id of ["contracts", "migrations", "dependencies", "security", "ci-infra", "ui", "performance", "resilience", "observability"]) assert.ok(audits.includes(id), id);
});

test("resilience paths route to backend-systems and unrelated paths stay clean", () => {
  for (const path of [
    "src/webhooks/stripe.ts", "src/lib/http-client.ts", "src/api/client.ts", "integrations/slack.ts",
    "src/external/payments.ts", "src/jobs/email.ts", "src/worker/process.ts", "src/retry.ts",
    "src/circuit-breaker.ts", "src/idempotency.ts",
  ]) {
    assert.ok(ids([{ status: "M", path }]).includes("resilience"), path);
  }
  for (const path of ["src/jobseeker.ts", "src/utils.ts"]) assert.ok(!ids([{ status: "M", path }]).includes("resilience"), path);
});

test("observability paths route to observability and unrelated paths stay clean", () => {
  for (const path of [
    "src/logger.ts", "src/logging/config.ts", "src/telemetry.ts", "src/metrics.ts", "ops/alerts.yml",
    "src/tracing.ts", "src/llm/usage.ts", "src/ai/cost.ts", "src/token-usage.ts",
  ]) {
    assert.ok(ids([{ status: "M", path }]).includes("observability"), path);
  }
  for (const path of ["src/main.ts", "src/domain/order.ts", "src/email.ts", "src/detail.ts", "src/geometric.ts", "src/parametric.ts", "src/blogger.ts"]) {
    assert.ok(!ids([{ status: "M", path }]).includes("observability"), path);
  }
});

test("upload handling triggers the security audit", () => {
  for (const path of ["src/uploads/avatar.ts", "src/files/multipart.ts", "src/middleware/multer.ts", "src/upload.ts"]) {
    assert.ok(ids([{ status: "M", path }]).includes("security"), path);
  }
});

test("catalogue evidence names concrete checks and consistent owners", () => {
  const evidence = Object.fromEntries(AUDITS.map((audit) => [audit.id, audit.evidence]));
  for (const phrase of ["authorization per resource and IDOR", "SSRF", "CORS", "security headers", "webhook signature and anti-replay", "rate limit", "SQLi and XSS", "upload validation", "secrets in frontend, logs or git"]) assert.ok(evidence.security.includes(phrase), phrase);
  for (const phrase of ["before/after measurement", "N+1", "pagination or limit", "indexes", "memory leaks", "payload size", "CPU-bound vs I/O"]) assert.ok(evidence.performance.includes(phrase), phrase);
  for (const phrase of ["known CVEs", "lockfile integrity", "advisory", "provenance", "changelog"]) assert.ok(evidence.dependencies.includes(phrase), phrase);
  for (const phrase of ["timeouts", "backoff and jitter", "circuit breaker", "idempotency keys", "transaction and race"]) assert.ok(evidence.resilience.includes(phrase), phrase);
  for (const phrase of ["logs without secrets or PII", "structured and async logs", "alerts that fire on real signals", "golden signals", "cost and token budgets"]) assert.ok(evidence.observability.includes(phrase), phrase);
  assert.equal(AUDITS.find((audit) => audit.id === "resilience").owner, "backend-systems");
  assert.equal(AUDITS.find((audit) => audit.id === "observability").owner, "observability");
});

test("a nested index file is not a public entry point, a package root one is", () => {
  assert.ok(!ids([{ status: "M", path: "web/components/index.ts" }]).includes("contracts"));
  assert.ok(ids([{ status: "M", path: "packages/sdk/src/index.ts" }]).includes("contracts"));
});

test("a contract change with no docs edit must be justified", () => {
  const { signals } = classify([{ status: "M", path: "proto/user.proto" }, { status: "M", path: "proto/user_test.go" }]);
  assert.match(signalText(signals), /justify:contract surface changed/);
  const withDocs = classify([{ status: "M", path: "proto/user.proto" }, { status: "M", path: "CHANGELOG.md" }]).signals;
  assert.doesNotMatch(signalText(withDocs), /contract surface/);
});

test("deleting a test or changing code with no test edit must be justified", () => {
  const text = signalText(classify([{ status: "M", path: "src/a.py" }, { status: "D", path: "tests/test_a.py" }]).signals);
  assert.match(text, /justify:test files deleted: tests\/test_a\.py/);
  assert.match(text, /justify:runtime code changed but no test file/);
});

test("a requirements pin is runtime: it gets the regression gate, not a docs check", () => {
  assert.deepEqual(ids([{ status: "M", path: "requirements.txt" }]), ["regression", "smoke", "dependencies"]);
});

test("a real secret file blocks, its committed example does not", () => {
  for (const key of ["id_rsa", "home/.ssh/id_ed25519", "id_ecdsa"]) assert.match(signalText(classify([{ status: "A", path: key }]).signals), /blocker:secret-bearing/, key);
  assert.match(signalText(classify([{ status: "A", path: "config/.env.production" }]).signals), /blocker:secret-bearing file/);
  assert.doesNotMatch(signalText(classify([{ status: "A", path: ".env.example" }]).signals), /secret-bearing/);
  assert.doesNotMatch(signalText(classify([{ status: "D", path: "certs/server.pem" }]).signals), /secret-bearing/);
});

test("focused tests, breakpoints and conflict markers block; skips need a reason", () => {
  const diff = [
    "+++ b/src/a.test.ts", `+  ${ONLY}('x', () => {})`, "+  debugger;", `+  ${SKIP}('y', () => {})`,
    "+++ b/src/b.py", "+<<<<<<< HEAD", `-  ${ONLY}('removed lines do not count')`,
  ].join("\n");
  const text = signalText(lineSignals(diff));
  assert.match(text, /blocker:focused test .*src\/a\.test\.ts/);
  assert.match(text, /blocker:debugger breakpoint added: src\/a\.test\.ts/);
  assert.match(text, /blocker:merge conflict marker added: src\/b\.py/);
  assert.match(text, /justify:test skipped: src\/a\.test\.ts/);
  assert.match(signalText(lineSignals(`+++ b/x.spec.js\n+${"f"}it('a', () => {})`)), /blocker:focused test/);
  // Production and docs lines that only look like test markers must not block a PR.
  assert.equal(lineSignals(`+++ b/src/train.py\n+model.${"f"}it(X, y)\n+  ${ONLY}('not a test file')`).length, 0);
  assert.equal(lineSignals(`+++ b/tests/test_train.py\n+    model.${"f"}it(X, y)`).length, 0);
  assert.equal(lineSignals(`+++ b/README.md\n+  ${ONLY}('x')\n+debugger;`).length, 0);
  assert.equal(lineSignals("+  const debuggerEnabled = true;\n+=======\n+ // <<<<<<<< not a marker").length, 0);
});

test("renames keep the new path and statuses survive NUL separation", () => {
  assert.deepEqual(parseNameStatus("M\0a.ts\0R087\0old.ts\0new.ts\0D\0gone.ts\0"), [
    { status: "M", path: "a.ts" }, { status: "R", path: "new.ts" }, { status: "D", path: "gone.ts" },
  ]);
});

test("CLI diffs committed, unstaged and untracked work against the merge base", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-plan-"));
  const git = (...args) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args], { stdio: "pipe" });
  try {
    git("init", "-q", "-b", "main");
    fs.writeFileSync(path.join(dir, "app.js"), "export const a = 1;\n");
    git("add", "."); git("commit", "-q", "-m", "base");
    git("checkout", "-q", "-b", "feature");
    fs.writeFileSync(path.join(dir, "app.js"), "export const a = 2;\n");
    git("commit", "-q", "-am", "change");
    fs.writeFileSync(path.join(dir, "app.test.js"), `${ONLY}('a', () => {});\n`);
    const run = spawnSync(process.execPath, [script, "--base", "main"], { cwd: dir, encoding: "utf8" });
    assert.equal(run.status, 1, run.stderr);
    assert.match(run.stdout, /\| regression \|/);
    assert.match(run.stdout, /BLOCKER: focused test .*app\.test\.js/);
    fs.mkdirSync(path.join(dir, "sub"));
    fs.symlinkSync(dir, path.join(dir, "loop"));
    const fallback = spawnSync(process.execPath, [script, "--json"], { cwd: path.join(dir, "sub"), encoding: "utf8" });
    const plan = JSON.parse(fallback.stdout);
    assert.equal(plan.audits[0].id, "regression", fallback.stderr);
    assert.match(signalText(plan.signals), /blocker:focused test .*app\.test\.js/);
    const bad = spawnSync(process.execPath, [script, "--base", "no-such-ref"], { cwd: dir, encoding: "utf8" });
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /cannot diff against no-such-ref/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
