import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { readPullRequest } from "../skills/code-review/scripts/read-pull.mjs";
import { findHidden, screen } from "../skills/code-review/scripts/screen-pr.mjs";

const SCRIPT = fileURLToPath(new URL("../skills/code-review/scripts/screen-pr.mjs", import.meta.url));
const blob = (path, sha, mode = "100644") => ({ path, sha, mode, type: mode === "160000" ? "commit" : "blob" });
const tree = (...entries) => ({ truncated: false, tree: entries });
const run = (files, baseTree, headTree) => screen({ changedFiles: files.length, files, baseTree, headTree }).findings;

test("an ordinary edit is not flagged", () => {
  const files = [{ filename: "a.js", status: "modified", patch: "@@\n-a\n+b\té" }];
  assert.deepEqual(run(files, tree(blob("a.js", "1")), tree(blob("a.js", "2"))), []);
});

test("a changed path the pull request does not list is flagged", () => {
  const files = [{ filename: "a.js", status: "modified", patch: "+b" }];
  const found = run(files, tree(blob("a.js", "1")), tree(blob("a.js", "2"), blob("evil.js", "3")));
  assert.deepEqual(found, ['not in the PR file list: "evil.js"']);
});

test("a pure rename is matched through its previous name", () => {
  const files = [{ filename: "new.js", previous_filename: "old.js", status: "renamed" }];
  assert.deepEqual(run(files, tree(blob("old.js", "1")), tree(blob("new.js", "1"))), []);
});

test("symlinks, submodules, new executable bits and unseen content are flagged", () => {
  const files = [
    { filename: "link", status: "added", patch: "+/etc" },
    { filename: "sub", status: "added", patch: "+Subproject" },
    { filename: "run.sh", status: "modified" },
    { filename: "x.png", status: "added" },
  ];
  const head = tree(blob("link", "1", "120000"), blob("sub", "2", "160000"), blob("run.sh", "3", "100755"), blob("x.png", "4"));
  const found = run(files, tree(blob("run.sh", "3")), head);
  assert.deepEqual(found.map((item) => item.split(":")[0]).sort(), [
    "executable", "no patch shown (binary, empty or too large), read the blob", "submodule", "symlink",
  ]);
});

test("hidden characters are caught in added lines and file names, not in removed lines", () => {
  for (const code of [0x202e, 0x200b, 0x2028, 0x3164, 0xffa0, 0x1160, 0x2800, 0xfe0f, 0xe0041]) {
    assert.equal(findHidden(`a${String.fromCodePoint(code)}b`).length, 1, code.toString(16));
  }
  const [base, head] = [tree(blob("a", "1"), blob("b\u200b", "1")), tree(blob("a", "2"), blob("b\u200b", "2"))];
  const files = [
    { filename: "a", status: "modified", patch: "-\u202e\n+ok" },
    { filename: "b\u200b", status: "modified", patch: "+\u202e" },
  ];
  assert.deepEqual(run(files, base, head), ['hidden characters U+200B U+202E: "b\\u{200B}"']);
});

test("a carriage return inside a line is flagged, a CRLF ending is not", () => {
  const scan = (patch) => run([{ filename: "a", status: "modified", patch }], tree(blob("a", "1")), tree(blob("a", "2")));
  assert.deepEqual(scan("+// ok\r\n+\tb\r"), []);
  assert.deepEqual(scan("+// ok\rrun()"), ['hidden characters U+000D: "a"']);
});

test("a deceptive file name is flagged and printed escaped", () => {
  const name = "a\r\n\u009b\u202eb";
  const found = run([{ filename: name, status: "added", patch: "+x" }], tree(), tree(blob(name, "1")));
  assert.deepEqual(found, ['hidden characters U+000D U+000A U+009B U+202E: "a\\r\\n\\u{9B}\\u{202E}b"']);
});

test("a listed file the trees do not show as changed, or a cut patch, is flagged", () => {
  const same = tree(blob("a", "1"));
  assert.deepEqual(run([{ filename: "a", status: "modified", patch: "+x" }], same, same), ['listed in the PR but unchanged in the trees: "a"']);
  const cut = [{ filename: "a", status: "modified", patch: "+x", additions: 500 }];
  assert.deepEqual(run(cut, same, tree(blob("a", "2"))), ['patch shows 1 of 500 added lines, read the blob: "a"']);
});

test("the command also runs through a linked skill directory", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "screen-pr-"));
  try {
    const link = path.join(dir, "code-review");
    fs.symlinkSync(path.resolve(path.dirname(SCRIPT), ".."), link, process.platform === "win32" ? "junction" : "dir");
    assert.equal(spawnSync(process.execPath, [path.join(link, "scripts/screen-pr.mjs")]).status, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("an incomplete read throws instead of looking clean", () => {
  const input = { changedFiles: 0, files: [], baseTree: tree(), headTree: tree() };
  assert.throws(() => screen({ ...input, changedFiles: 1 }), /incomplete/);
  assert.throws(() => screen({ ...input, baseTree: { truncated: true, tree: [] }, headTree: { truncated: true, tree: [] } }), /incomplete/);
  assert.throws(() => screen({ ...input, headTree: { message: "Not Found" } }), /incomplete/);
});

function fakeApi({ files, heads = ["h", "h"] }) {
  return (path, query) => {
    if (path.includes("files")) return files.slice((query.page - 1) * query.per_page, query.page * query.per_page);
    if (path.includes("compare")) return { merge_base_commit: { sha: "m" } };
    if (path.includes("trees")) return tree();
    return { changed_files: 150, base: { sha: "b" }, head: { sha: heads.shift() } };
  };
}

test("every page of files is read, and a head that moves meanwhile is rejected", () => {
  const files = Array.from({ length: 150 }, (_, i) => ({ filename: `f${i}` }));
  assert.equal(readPullRequest("o/r", 1, fakeApi({ files })).input.files.length, 150);
  assert.throws(() => readPullRequest("o/r", 1, fakeApi({ files, heads: ["h", "moved"] })), /head moved/);
});

test("bad arguments exit 2 before any request", () => {
  for (const args of [[], ["owner/repo"], ["owner/repo", "1;id"], ["../x/y", "1"]]) {
    assert.equal(spawnSync(process.execPath, [SCRIPT, ...args]).status, 2, args.join(" "));
  }
});
