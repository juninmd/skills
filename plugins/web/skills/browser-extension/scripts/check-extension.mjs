#!/usr/bin/env node
// Static guard for a Manifest V3 browser extension.
// Usage: node check-extension.mjs [extension-dir] [--strict] [--json]
// Exit codes: 0 clean (warnings allowed unless --strict), 1 findings, 2 usage or IO error.
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ExtensionInputError,
  inspectManifest,
  loadExtensionManifest,
} from "./manifest-audit.mjs";
import { scanSources } from "./source-scan.mjs";

export { ExtensionInputError } from "./manifest-audit.mjs";

export const USAGE = "Usage: node check-extension.mjs [extension-dir] [--strict] [--json]";

export function auditExtension(directory) {
  const { root, manifest } = loadExtensionManifest(directory);
  const manifestFindings = inspectManifest(root, manifest);
  const { findings: sourceFindings, filesScanned } = scanSources(root);
  const findings = [...manifestFindings, ...sourceFindings];
  findings.sort((left, right) =>
    left.file.localeCompare(right.file) ||
    (left.line ?? 0) - (right.line ?? 0) ||
    left.severity.localeCompare(right.severity) ||
    left.code.localeCompare(right.code) ||
    left.message.localeCompare(right.message),
  );
  return {
    root,
    filesScanned,
    errors: findings.filter((finding) => finding.severity === "error"),
    warnings: findings.filter((finding) => finding.severity === "warning"),
    findings,
  };
}

export function parseArgs(argv) {
  const options = { directory: ".", json: false, strict: false, help: false };
  const positional = [];
  for (const arg of argv) {
    if (arg === "--json") options.json = true;
    else if (arg === "--strict") options.strict = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg.startsWith("-")) return { error: `unknown option: ${arg}` };
    else positional.push(arg);
  }
  if (positional.length > 1) return { error: "expected at most one extension directory" };
  if (positional.length === 1) options.directory = positional[0];
  return options;
}

export function formatFindings(report) {
  const lines = report.findings.map((finding) => {
    const label = finding.severity === "error" ? "ERROR" : "WARN ";
    const location = finding.line ? `${finding.file}:${finding.line}` : finding.file;
    return `${label} [${finding.code}] ${location}: ${finding.message}`;
  });
  if (lines.length === 0) lines.push(`PASS  no findings across ${report.filesScanned} scanned file(s)`);
  lines.push(`${report.errors.length} error(s), ${report.warnings.length} warning(s)`);
  return lines.join("\n");
}

export function main(argv = process.argv.slice(2), io = { log: console.log, error: console.error }) {
  const options = parseArgs(argv);
  if (options.error) {
    io.error(`ERROR: ${options.error}\n${USAGE}`);
    return 2;
  }
  if (options.help) {
    io.log(USAGE);
    return 0;
  }
  let report;
  try {
    report = auditExtension(options.directory);
  } catch (error) {
    if (error instanceof ExtensionInputError) {
      io.error(`ERROR: ${error.message}`);
      return 2;
    }
    throw error;
  }
  if (options.json) {
    io.log(JSON.stringify({
      root: path.resolve(options.directory),
      filesScanned: report.filesScanned,
      errors: report.errors.length,
      warnings: report.warnings.length,
      findings: report.findings,
    }, null, 2));
  } else {
    io.log(formatFindings(report));
  }
  if (report.errors.length > 0) return 1;
  if (options.strict && report.warnings.length > 0) return 1;
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
