import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import {
  escapesRepository,
  outsideVariables,
  worktreeDestinations,
  worktreePathErrors,
} from "./worktree-paths.mjs";

const roots = [];
after(() => {
  for (const root of roots) fs.rmSync(root, { recursive: true, force: true });
});

function skillWith(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "worktree-paths-"));
  roots.push(root);
  const dir = path.join(root, "sample-skill");
  for (const [relative, text] of Object.entries(files)) {
    const file = path.join(dir, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return dir;
}

test("the destination is read past flags and branch names", () => {
  assert.deepEqual(worktreeDestinations("git worktree add ../wt-a -b slice-a"), ["../wt-a"]);
  assert.deepEqual(
    worktreeDestinations('git worktree add --detach "$root/.worktrees/baseline-$SHA" "$SHA"'),
    ["$root/.worktrees/baseline-$SHA"],
  );
  assert.deepEqual(
    worktreeDestinations("git -c core.hooksPath=/dev/null worktree add --detach .worktrees/u-$HEAD $HEAD"),
    [".worktrees/u-$HEAD"],
  );
  assert.deepEqual(worktreeDestinations("git -C /repo worktree remove --force /srv/wt-a"), ["/srv/wt-a"]);
  assert.deepEqual(worktreeDestinations("git worktree list"), []);
  assert.deepEqual(worktreeDestinations("echo worktree"), []);
});

test("every command on a line is read, and only real git invocations count", () => {
  assert.deepEqual(
    worktreeDestinations("git worktree add .worktrees/a -b a && git worktree add ../b -b b"),
    [".worktrees/a", "../b"],
  );
  assert.deepEqual(worktreeDestinations("echo worktree && git worktree add ../x"), ["../x"]);
  assert.deepEqual(worktreeDestinations('echo "worktree add ../x"'), []);
});

test("paths outside the repository are detected", () => {
  for (const destination of ["..", "../wt-a", "..\\wt-a", "/srv/wt-a", "C:\\wt-a", "C:wt-a", "~/wt-a"]) {
    assert.equal(escapesRepository(destination), true, destination);
  }
  for (const destination of [".worktrees/slice-a", "worktrees/legacy", "$root/.worktrees/slice-a", "$path"]) {
    assert.equal(escapesRepository(destination), false, destination);
  }
});

test("a sibling worktree is reported with its file and line", () => {
  const dir = skillWith({
    "references/run.md": "# Run\n\n```bash\ngit worktree add ../wt-slice-a -b slice-a\n```\n",
  });
  const errors = worktreePathErrors(dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /sample-skill: references\/run\.md:4 worktree path '\.\.\/wt-slice-a' is outside/);
});

test("a CRLF checkout reports the same line", () => {
  const dir = skillWith({
    "SKILL.md": "text\r\n\r\n```bash\r\ngit worktree add ../wt-a -b a\r\n```\r\n",
  });
  const errors = worktreePathErrors(dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /SKILL\.md:4 worktree path '\.\.\/wt-a'/);
});

test("both commands on one fence line are reported", () => {
  const dir = skillWith({
    "SKILL.md": "```bash\ngit worktree add .worktrees/a -b a && git worktree add ../b -b b\n```\n",
  });
  const errors = worktreePathErrors(dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /SKILL\.md:2 worktree path '\.\.\/b'/);
});

test("a worktree under .worktrees/ passes through a variable or a literal", () => {
  const dir = skillWith({
    "SKILL.md":
      '```bash\nroot=$(git rev-parse --show-toplevel)\npath="$root/.worktrees/$SLUG"\ngit worktree add "$path" -b "$BRANCH"\ngit worktree add .worktrees/a -b a\ngit worktree add "${root}/.worktrees/b" -b b\n```\n',
  });
  assert.deepEqual(worktreePathErrors(dir), []);
});

test("a cleanup block may reuse a path variable defined above it", () => {
  const dir = skillWith({ "SKILL.md": '```bash\ngit worktree remove "$path"\ngit worktree prune\n```\n' });
  assert.deepEqual(worktreePathErrors(dir), []);
});

test("environment temporaries and command substitution are outside", () => {
  for (const destination of ["$HOME/wt-a", "$TMPDIR/wt-a", "${TMPDIR}/wt-a", "$(mktemp -d)"]) {
    const dir = skillWith({ "SKILL.md": `\`\`\`bash\ngit worktree add --detach "${destination}" HEAD\n\`\`\`\n` });
    const errors = worktreePathErrors(dir);
    assert.equal(errors.length, 1, destination);
  }
});

test("a variable assigned from a temporary directory is outside", () => {
  assert.deepEqual([...outsideVariables('path="${TMPDIR:-/tmp}/baseline-$SHA"\nwt="$path/x"')], ["path", "wt"]);
  const dir = skillWith({
    "SKILL.md":
      '```bash\npath="${TMPDIR:-/tmp}/baseline-$SHA"\ngit worktree add --detach "$path" "$SHA"\n```\n',
  });
  const errors = worktreePathErrors(dir);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /SKILL\.md:3 worktree path '\$path' is outside/);
});

test("non-shell fences and non-worktree commands are ignored", () => {
  const dir = skillWith({ "SKILL.md": "```text\ngit worktree add ../x\n```\n\n```bash\ngit switch -c ../x\n```\n" });
  assert.deepEqual(worktreePathErrors(dir), []);
});
