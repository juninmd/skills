// Symlink (or Windows junction) install primitive shared by every client.
import fs from "node:fs";
import path from "node:path";

const WINDOWS = process.platform === "win32";

// Claude Code and Gemini read `@path` imports, so an import stub tracks the repo like a symlink would.
const importStub = (target) => `@${target.replace(/\\/g, "/")}\n`;

function linkState(link, target) {
  let stat;
  try { stat = fs.lstatSync(link); } catch { return "missing"; }
  if (stat.isSymbolicLink()) {
    return path.resolve(path.dirname(link), fs.readlinkSync(link)) === path.resolve(target) ? "ok" : "stale";
  }
  if (stat.isFile() && fs.readFileSync(link, "utf8") === importStub(target)) return "ok";
  return "real";
}

function backupName(file) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
  return `${file}.bak-${stamp}`;
}

// Only Claude Code and Gemini honor `@path` imports; Codex AGENTS.md has no include syntax.
const IMPORT_CAPABLE = new Set(["CLAUDE.md", "GEMINI.md"]);

export function link(linkPath, target, kind, dryRun, log) {
  const link = linkPath;
  const state = linkState(link, target);
  if (state === "ok") return log(`ok      ${link}`);
  let backup;
  if (state === "real") {
    backup = backupName(link);
    log(`backup  ${link} -> ${backup}`);
    if (!dryRun) fs.renameSync(link, backup);
  } else if (state === "stale") {
    log(`relink  ${link}`);
    if (!dryRun) fs.rmSync(link, { recursive: false, force: true });
  } else {
    log(`link    ${link} -> ${target}`);
  }
  if (dryRun) return;
  fs.mkdirSync(path.dirname(link), { recursive: true });
  try {
    // Junctions need no privilege on Windows; file symlinks need Developer Mode or an elevated shell.
    fs.symlinkSync(target, link, kind === "dir" ? (WINDOWS ? "junction" : "dir") : "file");
  } catch (error) {
    if (error.code === "EPERM" && IMPORT_CAPABLE.has(path.basename(link))) {
      fs.writeFileSync(link, importStub(target));
      return log(`import  ${link} (symlink denied; wrote an @import stub instead)`);
    }
    if (backup) fs.renameSync(backup, link); // leave the client exactly as it was
    throw error;
  }
}
