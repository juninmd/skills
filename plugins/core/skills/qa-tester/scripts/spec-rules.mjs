#!/usr/bin/env node
// List every rule of a specification, so that none is skipped when the app is checked against it.
// Reads OpenSpec, Spec Kit, Gherkin (.feature) and any Markdown that says MUST, SHALL or DEVE.
// Usage: node spec-rules.mjs FILE...      prints the "rules" of the ledger, ready to fill in
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DELTA = /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements/i;
const REQUIREMENT = /^###\s+Requirement:\s*(.+)/i;
const SCENARIO = /^####\s+Scenario:\s*(.+)/i;
const GHERKIN = /^\s*(?:Scenario(?: Outline| Template)?|Example|Cen[aá]rio|Esquema do Cen[aá]rio|Exemplo|Escenario):\s*(.+)/i;
const NUMBERED = /^\s*[-*]\s+\*\*((?:FR|NFR|SC)-\d+)\*\*:?\s*(.+)/;
const GIVEN = /^\s*\d+\.\s+(\*\*Given\*\*.+)/i;
const DUTY = /\b(?:MUST|SHALL|DEVEM?)\b/;

const plain = (text) => text.replaceAll("**", "").trim();

function openSpec(lines) {
  const found = [];
  let change = "";
  let requirement = null;
  // A requirement without scenarios is still a rule; one with scenarios is checked through them.
  const close = () => { if (requirement && !requirement.scenarios) found.push({ line: requirement.line, text: requirement.text, change }); requirement = null; };
  lines.forEach((text, i) => {
    const line = i + 1;
    if (/^##\s/.test(text)) { close(); change = DELTA.exec(text)?.[1].toUpperCase() ?? ""; return; }
    const title = REQUIREMENT.exec(text)?.[1];
    if (title) { close(); requirement = { line, text: plain(title), scenarios: 0 }; return; }
    const scenario = SCENARIO.exec(text)?.[1];
    if (scenario && requirement) { requirement.scenarios += 1; found.push({ line, text: requirement.text + " / " + plain(scenario), change }); }
  });
  close();
  return found;
}

function byLine(lines, find) {
  let fenced = false;
  return lines.flatMap((text, i) => {
    if (/^\s*```/.test(text)) fenced = !fenced;
    const found = fenced ? null : find(text);
    return found ? [{ line: i + 1, text: plain(found), change: "" }] : [];
  });
}

export function rulesOf(source, file) {
  const lines = source.split(/\r?\n/);
  if (file.endsWith(".feature")) return byLine(lines, (text) => GHERKIN.exec(text)?.[1]);
  if (lines.some((text) => REQUIREMENT.test(text))) return openSpec(lines);
  const numbered = byLine(lines, (text) => { const m = NUMBERED.exec(text); return m ? m[1] + ": " + m[2] : GIVEN.exec(text)?.[1]; });
  return numbered.length ? numbered : byLine(lines, (text) => (DUTY.test(text) ? text.replace(/^[\s#*-]+/, "") : null));
}

export function readRules(file, root = process.cwd()) {
  return rulesOf(fs.readFileSync(path.resolve(root, file), "utf8"), file).map(({ line, text, change }) => ({ rule: file + ":" + line, text, change }));
}

// The verdicts of the ledger against the rules really written in the files.
export function checkRules(ledger, root) {
  const { specs, rules = [], findings = [] } = ledger;
  const homes = ["openspec", ".specify", ".kiro/specs"].filter((dir) => fs.existsSync(path.join(root, dir)));
  if (specs === undefined && homes.length) return ['specs is missing: this project has specifications in ' + homes.join(", ") + '. List the files you checked, or write "n/a: why"'];
  if (!Array.isArray(specs)) return [];
  const errors = [];
  const judged = new Set(rules.map((r) => r.rule));
  for (const file of specs) {
    if (!fs.existsSync(path.resolve(root, file))) { errors.push("specs: file not found: " + file); continue; }
    for (const { rule, text } of readRules(file, root)) if (!judged.has(rule)) errors.push(rule + ": rule without a verdict: " + text);
  }
  for (const r of rules) {
    if (!["meets", "breaks", "blocked"].includes(r.status)) errors.push(r.rule + ": status must be meets, breaks, or blocked");
    if (!String(r.seen ?? "").trim()) errors.push(r.rule + ": seen is missing: use the app and write what it showed");
    if (r.status === "breaks" && !findings.some((b) => b.id === r.finding && b.status === "open")) errors.push(r.rule + ": breaks needs the finding that is still open; once fixed, the verdict is meets");
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error("usage: spec-rules.mjs FILE...");
    process.exitCode = 2;
  } else {
    const rules = files.flatMap((file) => {
      const found = readRules(file);
      if (!found.length) console.error("no rule recognized in", file, "- read it and write its rules by hand");
      return found;
    });
    console.log(JSON.stringify(rules.map(({ rule, text, change }) => ({ rule, text: change ? change + " " + text : text, status: "", seen: "" })), null, 2));
  }
}
