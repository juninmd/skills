#!/usr/bin/env node
// Screen a GitHub pull request through the REST API, without fetching or running its code.
// Usage: node screen-pr.mjs <owner/repo> <number>
// Exit: 0 nothing flagged, 1 items to inspect, 2 usage error or incomplete read (never treat as clean).
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { readPullRequest } from "./read-pull.mjs";

const USAGE = "usage: screen-pr.mjs <owner/repo> <number>";
// Bidi, zero-width, control, filler and variation characters; U+2800 renders blank too.
const HIDDEN = /[\p{Cf}\p{Cc}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/gu;
const SPECIAL_MODES = { 100755: "executable", 120000: "symlink", 160000: "submodule" };

const hex = (char) => char.codePointAt(0).toString(16).toUpperCase();

export function findHidden(text) {
  return [...text.matchAll(HIDDEN)].map(([char]) => `U+${hex(char).padStart(4, "0")}`);
}

/** Quotes a name so that no control or bidi character reaches the terminal. */
function show(name) {
  return JSON.stringify(name).replace(HIDDEN, (char) => `\\u{${hex(char)}}`);
}

function addedLines(patch) {
  return patch.split("\n").filter((line) => line.startsWith("+"));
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
  for (const path of listed) {
    if (!changed.includes(path)) findings.push(`listed in the PR but unchanged in the trees: ${show(path)}`);
  }
  for (const path of changed) {
    if (!listed.has(path)) findings.push(`not in the PR file list: ${show(path)}`);
    const mode = head.get(path)?.mode;
    if (SPECIAL_MODES[mode] && (mode !== "100755" || base.get(path)?.mode !== mode)) {
      findings.push(`${SPECIAL_MODES[mode]}: ${show(path)}`);
    }
  }
  for (const file of files) {
    const path = show(file.filename);
    const source = base.get(file.previous_filename ?? file.filename);
    const sameContent = source !== undefined && source.sha === head.get(file.filename)?.sha;
    if (file.patch == null && file.status !== "removed" && !sameContent) {
      findings.push(`no patch shown (binary, empty or too large), read the blob: ${path}`);
    }
    const added = addedLines(file.patch ?? "");
    if (file.patch != null && file.additions > added.length) {
      findings.push(`patch shows ${added.length} of ${file.additions} added lines, read the blob: ${path}`);
    }
    // Tabs and CRLF endings are normal in code; a carriage return inside a line can hide a statement.
    const code = added.map((line) => line.replace(/\r$/, "").replaceAll("\t", "")).join("");
    const hidden = [...new Set([...findHidden(file.filename), ...findHidden(code)])];
    if (hidden.length) findings.push(`hidden characters ${hidden.join(" ")}: ${path}`);
  }
  return { changed: changed.length, findings };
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

// Skills are installed through links, so compare real paths.
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
