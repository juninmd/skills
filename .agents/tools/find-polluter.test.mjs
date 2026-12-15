import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { commandFor, parseArgs } from "../skills/test-engineering/scripts/find-polluter.mjs";

const script = fileURLToPath(new URL("../skills/test-engineering/scripts/find-polluter.mjs", import.meta.url));

// Three "test files": the second one leaks a directory, like a test that forgets its temp cleanup.
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "find-polluter-"));
  fs.writeFileSync(path.join(dir, "a.test.mjs"), "");
  fs.writeFileSync(path.join(dir, "b.test.mjs"), "import fs from 'node:fs'; fs.mkdirSync('leak');");
  fs.writeFileSync(path.join(dir, "c.test.mjs"), "process.exitCode = 1;");
  return dir;
}

const runIn = (cwd, args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: "utf8" });

test("names the one test that leaves the artifact, not the one that merely fails", (t) => {
  const dir = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const result = runIn(dir, ["--artifact", "leak", "--files", "a.test.mjs", "--files", "b.test.mjs", "--files", "c.test.mjs", "--", process.execPath, "{}"]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /^POLLUTER b\.test\.mjs/);
});

test("reports clean when no test creates the artifact", (t) => {
  const dir = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const result = runIn(dir, ["--artifact", "leak", "--files", "a.test.mjs", "--files", "c.test.mjs", "--", process.execPath]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^CLEAN 2 files/);
  assert.equal(fs.existsSync(path.join(dir, "leak")), false);
});

test("refuses to start when the artifact already exists, and leaves it untouched", (t) => {
  const dir = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "leak"));
  const result = runIn(dir, ["--artifact", "leak", "--files", "a.test.mjs", "--", process.execPath, "{}"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /exists before any test ran/);
  assert.equal(fs.existsSync(path.join(dir, "leak")), true);
});

test("a runner that cannot start is a usage error, not a clean result", (t) => {
  const dir = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const result = runIn(dir, ["--artifact", "leak", "--files", "a.test.mjs", "--", "no-such-runner-binary-x9", "{}"]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /runner did not start/);
});

test("rejects missing options instead of guessing", () => {
  assert.match(parseArgs(["--files", "x", "--", "node"]).error, /--artifact/);
  assert.match(parseArgs(["--artifact", "leak", "--", "node"]).error, /--files/);
  assert.match(parseArgs(["--artifact", "leak", "--files", "x"]).error, /after --/);
  assert.match(parseArgs(["--artifact", "--files", "x", "--", "node"]).error, /incomplete/);
});

test("substitutes the file at {} and appends it otherwise, without a shell", () => {
  assert.deepEqual(commandFor(["vitest", "run", "{}", "--silent"], "a b.test.ts"), { bin: "vitest", args: ["run", "a b.test.ts", "--silent"] });
  assert.deepEqual(commandFor(["pytest", "-q"], "t.py"), { bin: "pytest", args: ["-q", "t.py"] });
});
