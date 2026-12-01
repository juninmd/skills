import fs from "node:fs";
import path from "node:path";
import { shellFences } from "./shell-fences.mjs";
import { walkFiles } from "./walk-files.mjs";

// Worktrees belong inside the repository, under .worktrees/, so the checkout
// stays next to the project and the ignore rule covers it. A destination rooted
// anywhere else — a sibling directory, an absolute path, an environment
// temporary, or command substitution — is rejected whatever the prose says.
const ESCAPES = [
  /^\.\.$/, // the parent directory itself
  /^\.\.[\\/]/, // ../<repo>-<slug>, beside the repository
  /^[\\/]/, // /srv/wt, or a UNC share
  /^[A-Za-z]:/, // C:\wt, and drive-relative C:wt
  /^~/, // ~/wt
  /[\\/]\.\.[\\/]/, // .worktrees/../../wt
];

// A variable named after, or assigned from, a temporary or home directory roots
// the worktree outside the repository even when the name looks local.
const OUTSIDE_NAME = /^(?:TMPDIR|TEMP|TMP|HOME|USERPROFILE|PWD|XDG_[A-Z0-9_]+)$/;
const OUTSIDE_SOURCE = /\$\{?(?:TMPDIR|TEMP|TMP|HOME|USERPROFILE|PWD)\b|\bmktemp\b/;

// Flags that consume the next token, so it is not mistaken for the destination.
const VALUE_FLAGS = new Set(["-b", "-B", "--reason"]);

// Tokens that end a command, so a destination never leaks across two of them.
const SEPARATOR = new Set([";", "&&", "||", "|", "(", ")", "then", "do", "{"]);

function startsWithGit(tokens, index) {
  for (let position = index - 1; position >= 0; position -= 1) {
    if (tokens[position] === "git") return true;
    if (SEPARATOR.has(tokens[position])) return false;
  }
  return false;
}

export function worktreeDestinations(line) {
  const tokens = line.replace(/(^|\s)#.*$/, "").split(/\s+/).filter(Boolean);
  const destinations = [];
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index] !== "worktree") continue;
    const subcommand = tokens[index + 1];
    if (subcommand !== "add" && subcommand !== "remove") continue;
    if (!startsWithGit(tokens, index)) continue;
    for (let position = index + 2; position < tokens.length; position += 1) {
      const token = tokens[position];
      if (SEPARATOR.has(token)) break;
      if (token.startsWith("-")) {
        if (VALUE_FLAGS.has(token)) position += 1;
        continue;
      }
      destinations.push(token.replace(/^["']|["']$/g, ""));
      break;
    }
  }
  return destinations;
}

export function escapesRepository(destination) {
  return ESCAPES.some((pattern) => pattern.test(destination));
}

// Variables an earlier line in the same block points at a temporary directory,
// transitively: `path="${TMPDIR}/x"` then `wt="$path/y"`.
export function outsideVariables(code) {
  const assignments = code
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]);
  const outside = new Set();
  for (let pass = 0; pass <= assignments.length; pass += 1) {
    for (const [name, value] of assignments) {
      if (outside.has(name)) continue;
      const direct = OUTSIDE_SOURCE.test(value);
      const inherited = [...outside].some((other) => new RegExp(`\\$\\{?${other}\\b`).test(value));
      if (direct || inherited) outside.add(name);
    }
  }
  return outside;
}

function destinationEscapes(destination, outside) {
  if (destination.startsWith("$(")) return true;
  const variable = /^\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/.exec(destination);
  // A path variable is trusted unless it is named after, or built from, a temp
  // or home directory; the same block may define it above the command.
  if (variable) return OUTSIDE_NAME.test(variable[1]) || outside.has(variable[1]);
  return escapesRepository(destination);
}

export function worktreePathErrors(skillDirectory) {
  const skillName = path.basename(skillDirectory);
  const files = walkFiles([skillDirectory], { filter: (file) => file.endsWith(".md") });
  return files.flatMap((file) => {
    const where = path.relative(skillDirectory, file).split(path.sep).join("/");
    return shellFences(fs.readFileSync(file, "utf8")).flatMap((fence) => {
      const outside = outsideVariables(fence.code);
      return fence.code.split(/\r?\n/).flatMap((line, offset) =>
        worktreeDestinations(line)
          .filter((destination) => destinationEscapes(destination, outside))
          .map(
            (destination) =>
              `${skillName}: ${where}:${fence.line + offset + 1} worktree path '${destination}' is outside the repository; use .worktrees/<slug> from the repository root`,
          ),
      );
    });
  });
}
