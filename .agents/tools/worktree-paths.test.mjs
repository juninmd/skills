import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
import { escapesRepository, worktreeDestination, worktreePathErrors } from "./worktree-paths.mjs";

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
  assert.equal(worktreeDestination("git worktree add ../wt-a -b slice-a"), "../wt-a");
  assert.equal(
    worktreeDestination('git worktree add --detach "$root/.worktrees/baseline-$SHA" "$SHA"'),
    "$root/.worktrees/baseline-$SHA",
  );
  assert.equal(
    worktreeDestination("git -c core.hooksPath=/dev/null worktree add --detach .worktrees/u-$HEAD $HEAD"),
    ".worktrees/u-$HEAD",
  );
  assert.equal(worktreeDestination("git worktree remove --force /srv/wt-a"), "/srv/wt-a");
  assert.equal(worktreeDestination("git worktree list"), null);
  assert.equal(worktreeDestination("echo worktree"), null);
});

test("paths outside the repository are detected", () => {
  for (const destination of [
    "../wt-a",
    "..\\wt-a",
    "/srv/wt-a",
    "C:\\wt-a",
    "~/wt-a",
    "${TMPDIR}/wt-a",
    "$(mktemp -d)",
    ".worktrees/../../wt-a",
  ]) {
    assert.equal(escapesRepository(destination), true, destination);
  }
  for (const destination of [".worktrees/slice-a", "$root/.worktrees/slice-a", "worktrees/legacy"]) {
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

test("a worktree under .worktrees/ passes, quoted or not", () => {
  const dir = skillWith({
    "SKILL.md": '```bash\ngit worktree add .worktrees/a -b a\ngit worktree add "$root/.worktrees/b" -b b\n```\n',
  });
  assert.deepEqual(worktreePathErrors(dir), []);
});

test("non-shell fences and non-worktree commands are ignored", () => {
  const dir = skillWith({ "SKILL.md": "```text\ngit worktree add ../x\n```\n\n```bash\ngit switch -c ../x\n```\n" });
  assert.deepEqual(worktreePathErrors(dir), []);
});
