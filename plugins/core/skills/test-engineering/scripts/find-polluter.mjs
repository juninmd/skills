#!/usr/bin/env node
// Run test files one at a time and name the first one that leaves an artifact behind
// (a stray file, directory, socket, or lock). It never deletes anything.
// Usage: node find-polluter.mjs --artifact <path> --files <glob|file> [--files ...] -- <runner> [args...] {}
//   {} in the runner arguments becomes the test file; without {}, the file is appended.
// Exit: 0 no polluter, 1 polluter found, 2 usage error, runner not startable, or artifact already present.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const USAGE = "usage: find-polluter.mjs --artifact <path> --files <glob|file> [--files ...] -- <runner> [args...] {}";
const GLOB_CHARS = /[*?[\]{}]/;

/** argv -> { artifact, patterns, command } or { error } */
export function parseArgs(argv) {
  const split = argv.indexOf("--");
  const own = split === -1 ? argv : argv.slice(0, split);
  const command = split === -1 ? [] : argv.slice(split + 1);
  let artifact = "";
  const patterns = [];
  for (let i = 0; i < own.length; i += 1) {
    const flag = own[i];
    const value = own[i + 1];
    if ((flag === "--artifact" || flag === "--files") && value !== undefined && !value.startsWith("--")) {
      if (flag === "--artifact") artifact = value;
      else patterns.push(value);
      i += 1;
    } else {
      return { error: `unknown or incomplete option '${flag}'` };
    }
  }
  if (!artifact) return { error: "--artifact is required" };
  if (patterns.length === 0) return { error: "at least one --files is required" };
  if (command.length === 0) return { error: "the runner command goes after --" };
  return { artifact, patterns, command };
}

/** patterns -> sorted, de-duplicated file list relative to cwd; node_modules never included */
export function expandFiles(patterns, cwd) {
  const files = new Set();
  for (const pattern of patterns) {
    if (!GLOB_CHARS.test(pattern)) {
      files.add(pattern);
      continue;
    }
    if (typeof fs.globSync !== "function") throw new Error(`glob '${pattern}' needs Node 22+; list the files instead`);
    for (const file of fs.globSync(pattern, { cwd })) {
      const normalized = file.replaceAll("\\", "/");
      if (!normalized.split("/").includes("node_modules")) files.add(normalized);
    }
  }
  return [...files].sort();
}

/** runner argv with {} replaced by file, or file appended */
export function commandFor(command, file) {
  const [bin, ...args] = command;
  const replaced = args.map((arg) => (arg === "{}" ? file : arg));
  return { bin, args: args.includes("{}") ? replaced : [...args, file] };
}

const defaultRun = (bin, args, cwd) => spawnSync(bin, args, { cwd, stdio: "ignore", shell: false });

/** -> { status: "clean" | "polluter" | "preexisting" | "unstartable", file?, checked, detail? } */
export function scan({ artifact, files, command, cwd, run = defaultRun, log = () => {} }) {
  const target = path.resolve(cwd, artifact);
  if (fs.existsSync(target)) return { status: "preexisting", checked: 0 };
  for (const [index, file] of files.entries()) {
    const { bin, args } = commandFor(command, file);
    log(`[${index + 1}/${files.length}] ${file}`);
    const result = run(bin, args, cwd);
    if (result.error) return { status: "unstartable", file, checked: index, detail: result.error.message };
    if (fs.existsSync(target)) return { status: "polluter", file, checked: index + 1, exitCode: result.status };
  }
  return { status: "clean", checked: files.length };
}

function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) {
    console.error(`${parsed.error}\n${USAGE}`);
    return 2;
  }
  const cwd = process.cwd();
  let files;
  try {
    files = expandFiles(parsed.patterns, cwd);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (files.length === 0) {
    console.error("no test files matched --files");
    return 2;
  }
  const result = scan({ ...parsed, files, cwd, log: (line) => console.error(line) });
  switch (result.status) {
    case "preexisting":
      console.error(`'${parsed.artifact}' exists before any test ran; remove it yourself and rerun`);
      return 2;
    case "unstartable": {
      const hint = process.platform === "win32" ? " (on Windows run the runner's JS entry with node, not a .cmd shim)" : "";
      console.error(`runner did not start: ${result.detail}${hint}`);
      return 2;
    }
    case "polluter":
      console.log(`POLLUTER ${result.file} (after ${result.checked} of ${files.length} files, runner exit ${result.exitCode})`);
      return 1;
    default:
      console.log(`CLEAN ${result.checked} files ran alone; '${parsed.artifact}' never appeared`);
      return 0;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2));
}
