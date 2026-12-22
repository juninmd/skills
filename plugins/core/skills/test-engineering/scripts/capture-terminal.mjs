#!/usr/bin/env node
// Run a command for real and save its terminal output as a PNG, exit code included.
// Usage: node capture-terminal.mjs --out <file.png> [--tail <lines>] -- <command> [args...]
// Exit: 0 image written (even when the command failed), 2 usage error, command not startable (on Windows cmd.exe reports it as exit 1), or no browser.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const USAGE = "usage: capture-terminal.mjs --out <file.png> [--tail <lines>] -- <command> [args...]";
const ON_WINDOWS = process.platform === "win32";
const COLORS = ["#6e7681", "#ff7b72", "#3fb950", "#d29922", "#58a6ff", "#bc8cff", "#39c5cf", "#f0f6fc"];
const STYLE = `*{box-sizing:border-box}body{margin:0;padding:32px;background:#0d1117;zoom:2}
pre{margin:0;padding:20px;border:1px solid #30363d;border-radius:10px;background:#010409;color:#c9d1d9;
font:14px/1.5 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.cmd{color:#3fb950;font-weight:700}.note{color:#8b949e}.bad{color:#ff7b72;font-weight:700}`;

/** argv -> { out, tail, command } or { error } */
export function parseArgs(argv) {
  const split = argv.indexOf("--");
  if (split === -1 || split === argv.length - 1) return { error: "the command goes after --" };
  const options = { out: "", tail: 0, command: argv.slice(split + 1) };
  const own = argv.slice(0, split);
  for (let i = 0; i < own.length; i += 2) {
    const value = own[i + 1];
    if (own[i] === "--out" && value?.endsWith(".png")) options.out = value;
    else if (own[i] === "--tail" && /^[1-9]\d*$/.test(value ?? "")) options.tail = Number(value);
    else return { error: `unknown or incomplete option '${own[i]}'` };
  }
  return options.out ? options : { error: "--out <file.png> is required" };
}

const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const SGR = /\x1b\[[0-9;]*m/;
const SGR_ALL = new RegExp(SGR, "g");
const OTHER_ESCAPES = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[(?![0-9;]*m)[0-?]*[ -/]*[@-~]|\x1b[()*+][0-9A-Za-z]|\x1b[=>78DEHMc]/g;

/** What stays on screen after carriage returns: the last visible rewrite, with the colors set before it */
function settleLine(line) {
  const rewrites = line.split("\r");
  const last = rewrites.findLastIndex((text) => text.replace(SGR_ALL, "") !== "");
  if (last < 1) return rewrites.join("");
  return (rewrites.slice(0, last).join("").match(SGR_ALL) ?? []).join("") + rewrites.slice(last).join("");
}

/** Terminal text with SGR colors -> safe HTML; every other escape sequence is dropped */
export function ansiToHtml(text) {
  let color = "";
  let bold = false;
  const apply = (codes) => {
    for (const code of codes.split(";").map(Number)) {
      if (code === 0) [color, bold] = ["", false];
      else if (code === 1) bold = true;
      else if (code === 22) bold = false;
      else if (code === 39) color = "";
      else if (code >= 30 && code <= 37) color = COLORS[code - 30];
      else if (code >= 90 && code <= 97) color = COLORS[code - 90];
      else if (code === 38 || code === 48) return; // 256-color and RGB arguments are not SGR codes
    }
  };
  const settled = text.replace(OTHER_ESCAPES, "").split("\n").map(settleLine).join("\n");
  return settled
    .split(/(\x1b\[[0-9;]*m)/)
    .map((part, index) => {
      if (index % 2) {
        apply(part.slice(2, -1));
        return "";
      }
      if (!part || (!color && !bold)) return escapeHtml(part);
      return `<span style="${color && `color:${color};`}${bold ? "font-weight:700" : ""}">${escapeHtml(part)}</span>`;
    })
    .join("");
}

const shown = (arg) => (/^[\w@%+=:,./\\-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, "'\\''")}'`);
/** cmd.exe keeps spaces and > & | literal inside double quotes */
export const quoteForCmd = (arg) => `"${arg.replace(/"/g, '""')}"`;
const spawnPortable = (file, args, options) =>
  ON_WINDOWS ? spawnSync([file, ...args].map(quoteForCmd).join(" "), { ...options, shell: true }) : spawnSync(file, args, options);

/** Command, output, and exit code -> HTML page; a cut is always stated in the image */
export function renderPage({ command, output, status, tail = 0 }) {
  const lines = output.replace(/\s+$/, "").split("\n");
  const cut = tail > 0 && lines.length > tail ? lines.length - tail : 0;
  const note = cut ? `<span class="note">[${cut} earlier lines not shown]</span>\n` : "";
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><pre><span class="cmd">$ ${escapeHtml(command.map(shown).join(" "))}</span>
${note}${ansiToHtml(lines.slice(cut).join("\n"))}

<span class="${status === 0 ? "cmd" : "bad"}">exit ${status}</span></pre>`;
}

/** Runs the command with stdout and stderr on one file, so their order matches the terminal */
export function runCommand([file, ...args], logFile) {
  const fd = fs.openSync(logFile, "w");
  try {
    const { status, signal, error } = spawnPortable(file, args, { stdio: ["ignore", fd, fd] });
    if (error) return { error: error.message };
    return { status: status ?? signal, output: fs.readFileSync(logFile, "utf8") };
  } finally {
    fs.closeSync(fd);
  }
}

function screenshot(html, out) {
  const args = ["playwright", "screenshot", "--viewport-size=1800,200", "--full-page", pathToFileURL(html).href, out];
  const result = spawnPortable("npx", args, { encoding: "utf8" });
  return result.status === 0 && fs.existsSync(out) ? "" : result.error?.message || result.stderr.trim() || "no image written";
}

export function main(argv, { shoot = screenshot, log = console.log, warn = console.error } = {}) {
  const options = parseArgs(argv);
  if (options.error) {
    warn(`ERROR: ${options.error}\n${USAGE}`);
    return 2;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "capture-terminal-"));
  try {
    const run = runCommand(options.command, path.join(dir, "output.log"));
    if (run.error) {
      warn(`ERROR: cannot run the command: ${run.error}`);
      return 2;
    }
    const html = path.join(dir, "page.html");
    fs.writeFileSync(html, renderPage({ ...options, ...run }));
    fs.rmSync(options.out, { force: true });
    fs.mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
    const failure = shoot(html, path.resolve(options.out));
    if (failure) {
      warn(`ERROR: no screenshot (browser setup is in references/screenshot-capture.md): ${failure}`);
      return 2;
    }
    log(`${options.out}: command exit ${run.status}. Open it and check for secrets before publishing.`);
    return 0;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
