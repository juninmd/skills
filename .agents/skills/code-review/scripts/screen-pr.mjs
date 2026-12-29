#!/usr/bin/env node
// Screen a GitHub pull request through the REST API, without fetching or running its code.
// Usage: node screen-pr.mjs <owner/repo> <number>
// Exit: 0 nothing flagged, 1 items to inspect, 2 usage error or incomplete read (never treat as clean).
import { pathToFileURL } from "node:url";
import { getJson } from "./gh-api.mjs";

const USAGE = "usage: screen-pr.mjs <owner/repo> <number>";
const PAGE_SIZE = 100;
const MAX_PAGES = 30; // the API lists at most 3000 files
// Bidi, zero-width, control, filler and variation characters; U+2800 renders blank too.
const HIDDEN = /[\p{Cf}\p{Cc}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/gu;
const SPECIAL_MODES = { 100755: "executable", 120000: "symlink", 160000: "submodule" };

export function findHidden(text) {
  return [...text.matchAll(HIDDEN)]
    .map(([char]) => char)
    .filter((char) => !"\t\r\n".includes(char))
    .map((char) => `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
}

function indexTree(tree) {
  if (tree.truncated !== false || !Array.isArray(tree.tree)) throw new Error("incomplete: git tree is truncated or missing");
  return new Map(tree.tree.filter((entry) => entry.type !== "tree").map((entry) => [entry.path, entry]));
}

/** Compares both full trees with the file list the pull request shows; returns the items to inspect. */
export function screen({ changedFiles, files, baseTree, headTree }) {
  if (files.length !== changedFiles) throw new Error(`incomplete: read ${files.length} of ${changedFiles} files`);
  const base = indexTree(baseTree);
  const head = indexTree(headTree);
  const findings = [];
  const changed = [...new Set([...base.keys(), ...head.keys()])].filter((path) => {
    const [before, after] = [base.get(path), head.get(path)];
    return before?.sha !== after?.sha || before?.mode !== after?.mode;
  });
  const listed = new Set(files.flatMap((file) => [file.filename, file.previous_filename].filter(Boolean)));
  for (const path of changed) {
    if (!listed.has(path)) findings.push(`not in the PR file list: ${JSON.stringify(path)}`);
    const mode = head.get(path)?.mode;
    if (SPECIAL_MODES[mode] && (mode !== "100755" || base.get(path)?.mode !== mode)) {
      findings.push(`${SPECIAL_MODES[mode]}: ${JSON.stringify(path)}`);
    }
  }
  for (const file of files) {
    const path = JSON.stringify(file.filename);
    const source = base.get(file.previous_filename ?? file.filename);
    const sameContent = source !== undefined && source.sha === head.get(file.filename)?.sha;
    if (file.patch == null && file.status !== "removed" && !sameContent) {
      findings.push(`no patch shown (binary, empty or too large), read the blob: ${path}`);
    }
    const added = (file.patch ?? "").split("\n").filter((line) => line.startsWith("+")).join("\n");
    const hidden = [...new Set([...findHidden(file.filename), ...findHidden(added)])];
    if (hidden.length) findings.push(`hidden characters ${hidden.join(" ")}: ${path}`);
  }
  return { changed: changed.length, findings };
}

export function readPullRequest(repo, number, get = getJson) {
  const pull = get(`repos/${repo}/pulls/${number}`);
  const head = pull.head.sha;
  const base = get(`repos/${repo}/compare/${pull.base.sha}...${head}?per_page=1`).merge_base_commit.sha;
  const files = [];
  for (let page = 1; page <= MAX_PAGES && files.length < pull.changed_files; page++) {
    const batch = get(`repos/${repo}/pulls/${number}/files?per_page=${PAGE_SIZE}&page=${page}`);
    if (!batch.length) break;
    files.push(...batch);
  }
  const tree = (sha) => get(`repos/${repo}/git/trees/${sha}?recursive=1`);
  const input = { changedFiles: pull.changed_files, files, baseTree: tree(base), headTree: tree(head) };
  if (get(`repos/${repo}/pulls/${number}`).head.sha !== head) throw new Error("incomplete: head moved during the screen");
  return { base, head, input };
}

function main([repo, number, ...rest]) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? "") || !/^[1-9]\d*$/.test(number ?? "") || rest.length) {
    console.error(USAGE);
    return 2;
  }
  try {
    const { base, head, input } = readPullRequest(repo, number);
    const { changed, findings } = screen(input);
    console.log(`base ${base}\nhead ${head}\n${changed} changed paths in the trees, ${input.files.length} files in the PR`);
    for (const finding of findings) console.log(`INSPECT ${finding}`);
    if (!findings.length) console.log("nothing flagged; still read every hunk, tests were not run");
    return findings.length ? 1 : 0;
  } catch (error) {
    console.error(`INCOMPLETE, not a clean result: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
