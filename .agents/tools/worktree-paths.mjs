import fs from "node:fs";
import path from "node:path";
import { shellFences } from "./shell-fences.mjs";
import { walkFiles } from "./walk-files.mjs";

// Worktrees belong inside the repository, under .worktrees/, so the checkout
// stays next to the project and the ignore rule covers it. A destination rooted
// anywhere else — a sibling directory, an absolute path, or an environment
// temporary — is rejected whatever the surrounding prose says.
const ESCAPES = [
  /^\.\.[\\/]/, // ../<repo>-<slug>, beside the repository
  /^[\\/]/, // /srv/wt, or a UNC share
  /^[A-Za-z]:[\\/]/, // C:\wt
  /^~[\\/]/, // ~/wt
  /^\$[({]/, // ${TMPDIR}/wt, $(mktemp -d)
  /[\\/]\.\.[\\/]/, // .worktrees/../../wt
];

// Flags that consume the next token, so it is not mistaken for the destination.
const VALUE_FLAGS = new Set(["-b", "-B", "--reason"]);

export function worktreeDestination(line) {
  const tokens = line.replace(/(^|\s)#.*$/, "").split(/\s+/).filter(Boolean);
  const index = tokens.indexOf("worktree");
  if (index === -1) return null;
  const subcommand = tokens[index + 1];
  if (subcommand !== "add" && subcommand !== "remove") return null;
  for (let position = index + 2; position < tokens.length; position += 1) {
    const token = tokens[position];
    if (token.startsWith("-")) {
      if (VALUE_FLAGS.has(token)) position += 1;
      continue;
    }
    return token.replace(/^["']|["']$/g, "");
  }
  return null;
}

export function escapesRepository(destination) {
  return ESCAPES.some((pattern) => pattern.test(destination));
}

export function worktreePathErrors(skillDirectory) {
  const skillName = path.basename(skillDirectory);
  const files = walkFiles([skillDirectory], { filter: (file) => file.endsWith(".md") });
  return files.flatMap((file) => {
    const where = path.relative(skillDirectory, file).split(path.sep).join("/");
    return shellFences(fs.readFileSync(file, "utf8")).flatMap((fence) =>
      fence.code.split(/\r?\n/).flatMap((line, offset) => {
        const destination = worktreeDestination(line);
        if (destination === null || !escapesRepository(destination)) return [];
        return [
          `${skillName}: ${where}:${fence.line + offset + 1} worktree path '${destination}' is outside the repository; use .worktrees/<slug> from the repository root`,
        ];
      }),
    );
  });
}
