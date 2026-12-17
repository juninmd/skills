// Tracked text is LF. A CRLF checkout rewrites every line on the next save, which
// is how cspell.json produced a 2,000-line diff twice. .gitattributes sets
// eol=lf; this check fails the commit that still contains the CR bytes.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const BINARY_EXT = new Set([
  "png",
  "gif",
  "jpg",
  "jpeg",
  "webp",
  "ico",
  "woff",
  "woff2",
  "pdf",
  "gz",
  "zip",
  "pyc",
  "ttf",
  "otf",
  "mp4",
  "webm",
]);

export function lineEndingError(file, buffer) {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (BINARY_EXT.has(ext) || buffer.includes(0)) return null;
  if (!buffer.includes(0x0d)) return null;
  return `${file}: contains CRLF. Convert the file to LF. .gitattributes sets eol=lf; a CRLF resave rewrites every line.`;
}

export function findLineEndingErrors(files) {
  return files.flatMap(({ file, buffer }) => {
    const error = lineEndingError(file, buffer);
    return error ? [error] : [];
  });
}

function trackedFiles(cwd) {
  const listed = execFileSync("git", ["ls-files", "-z"], { cwd, encoding: "buffer", maxBuffer: 1 << 26 });
  return listed
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .map((file) => ({ file, buffer: fs.readFileSync(path.join(cwd, file)) }));
}

function main() {
  const args = process.argv.slice(2);
  let files;
  if (args[0] === "--stdin") {
    const name = args[1] ?? "(stdin)";
    files = [{ file: name, buffer: fs.readFileSync(0) }];
  } else if (args.length) {
    files = args.map((file) => ({ file, buffer: fs.readFileSync(file) }));
  } else {
    files = trackedFiles(process.cwd());
  }
  const errors = findLineEndingErrors(files);
  if (errors.length) {
    console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
    process.exit(1);
  }
  console.log(`${files.length} text file${files.length === 1 ? "" : "s"} use LF.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
