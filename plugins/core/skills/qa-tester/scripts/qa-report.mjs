#!/usr/bin/env node
// Check a QA ledger, draw labeled before/after images, and print the PR tables.
// Usage: node qa-report.mjs qa.json [--pairs DIR] [--markdown]   (run from the project root; exit 1 while the ledger has gaps)
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FAILURES } from "./fake-service.mjs";
import { checkCommits } from "./qa-commits.mjs";
import { drawPairs, escapeHtml, isDrawn, isText, labels, pngSize, terminalHtml, terminalText } from "./qa-pairs.mjs";
import { checkRules } from "./spec-rules.mjs";

const SEVERITIES = ["critical", "high", "medium", "low"];
// The passes a tester skips when in a hurry; the ledger must say what each one showed.
const PASSES = ["normal", "invalid", "twice", "reload", "combined", "fails"];
const NOT_RUN = /(?:^|[^\p{L}])(?:n[aã]o (?:foi |foram )?(?:rodad|testad|executad|exercitad|exercid|derrubad)|(?:not|never) (?:been )?(?:run|tested|tried|exercised)|untested|nesta sess[aã]o|(?:in|during) this session)/iu;
const NEW_CODE = /is not a function|is not defined|cannot find module|no attribute/i;
// The app choking on a number where it expected text is the bug itself.
const BAD_INPUT = /\.(?:trim|split|slice|replace|match|includes|toLowerCase|toUpperCase|map|filter|forEach|join|toFixed) is not a function/;
const POSTPONED = /(?:pr[oó]xim[oa]|outr[oa]|futur[oa]|next|another|later|future|follow-?up) (?:pr|pull request|vers[aã]o|release|version)\b/i;
const unanswered = (answer) => !String(answer ?? "").trim() || NOT_RUN.test(answer);
const PROMPT = /^\s*(?:\$|>|PS[^>\n]*>|[A-Z]:[^>\n]*>) ?\S/;

function checkPair(finding, dir, seen, sides = ["start", "before", "after"]) {
  const errors = [];
  const shots = {};
  for (const side of sides) {
    const name = finding[side];
    if (!name && side === "start") continue;
    if (!name) { errors.push(`${finding.id}: missing the ${side} capture`); continue; }
    const file = path.resolve(dir, name);
    if (!fs.existsSync(file)) { errors.push(`${finding.id}: ${side} capture not found: ${name}`); continue; }
    const data = fs.readFileSync(file);
    const hash = createHash("sha256").update(data).digest("hex");
    const text = isText(name) ? terminalHtml(data.toString("utf8")) : null;
    shots[side] = { hash, text, size: pngSize(data) };
    if (isText(name) && !PROMPT.test(terminalText(data.toString("utf8")))) errors.push(`${finding.id}: ${side} terminal capture must start with the command typed, as in "$ app list"`);
    if (!isText(name) && !shots[side].size) errors.push(`${finding.id}: ${side} capture must be a PNG or a .txt terminal session`);
    const owner = seen.get(hash);
    // Several findings may begin on the same screen; each still needs its own before and after.
    if (side === "start") continue;
    if (owner && owner !== finding.id) errors.push(`${finding.id}: ${side} capture is the same file as one in ${owner}`);
    seen.set(hash, finding.id);
  }
  const { before, after } = shots;
  if (before && after) {
    if (before.hash === after.hash) errors.push(`${finding.id}: before and after are the same image`);
    else if (before.text !== null && before.text === after.text) errors.push(`${finding.id}: before and after show the same session; was before recorded on the untouched copy?`);
    if (before.size && after.size && before.size.width !== after.size.width) {
      errors.push(`${finding.id}: captures use different widths (${before.size.width} and ${after.size.width})`);
    }
  }
  return errors;
}

export function checkLedger(ledger, dir, repo = process.cwd()) {
  const errors = [];
  const features = ledger.features ?? [];
  const findings = ledger.findings ?? [];
  if (features.length === 0) errors.push("no features: map what the project promises first");
  const ids = new Set();
  for (const { id } of [...features, ...findings]) {
    // The id becomes a file name and an HTML anchor, so keep it plain.
    if (!/^[A-Za-z0-9_-]+$/.test(id ?? "")) errors.push(`invalid id: ${id}`);
    if (ids.has(id)) errors.push(`duplicate id: ${id}`);
    ids.add(id);
  }
  for (const f of features) {
    for (const key of ["name", "source", "charter"]) if (!f[key]) errors.push(`${f.id}: missing ${key}`);
    if (!["pass", "fail", "blocked"].includes(f.status)) errors.push(`${f.id}: status must be pass, fail, or blocked`);
    const untried = PASSES.filter((pass) => unanswered(f.tried?.[pass]));
    if (f.status !== "blocked" && untried.length) errors.push(`${f.id}: tried is missing ${untried.join(", ")}: do it in the running app and write what the user sees, or "n/a: why"`);
    if (f.status === "blocked" && !f.note) errors.push(`${f.id}: blocked needs a note with what is missing`);
    if (f.status === "blocked" && NOT_RUN.test(f.note ?? "")) errors.push(`${f.id}: blocked is for what cannot be tried here (no device, no contract). This one can: try it, or write "not reached"`);
    const openBugs = findings.filter((b) => b.feature === f.id && b.type === "bug" && b.status === "open");
    if (f.status === "pass" && openBugs.some((b) => SEVERITIES.indexOf(b.severity) < 2)) errors.push(`${f.id}: marked pass with an open critical or high bug`);
    if (f.status === "fail" && openBugs.length === 0) errors.push(`${f.id}: marked fail without an open bug that explains it`);
  }
  const seen = new Map();
  const commits = new Map();
  for (const b of findings) {
    if (!features.some((f) => f.id === b.feature)) errors.push(`${b.id}: unknown feature ${b.feature}`);
    if (!["bug", "suggestion", "question"].includes(b.type)) errors.push(`${b.id}: type must be bug, suggestion, or question`);
    if (!b.title) errors.push(`${b.id}: missing title`);
    if (b.type === "bug") {
      for (const key of ["expected", "actual", "oracle"]) if (!b[key]) errors.push(`${b.id}: missing ${key}`);
      if (!Array.isArray(b.steps) || b.steps.length === 0) errors.push(`${b.id}: missing steps`);
      if (!SEVERITIES.includes(b.severity)) errors.push(`${b.id}: severity must be ${SEVERITIES.join(", ")}`);
    }
    if (b.status === "fixed") {
      if (!b.test && !b.testReason) errors.push(`${b.id}: fixed without a test or a testReason`);
      if (!b.test && SEVERITIES.indexOf(b.severity) < 2 && !/^screen:/i.test(b.testReason ?? "")) errors.push(`${b.id}: a critical or high fix needs a test: move the logic to a function the tests can import; when it lives only in the page, testReason "screen: what the replay measured before and after"`);
      const testFile = b.test?.match(/[\w@./-]+\.\w+/)?.[0];
      if (b.test && !(testFile && fs.existsSync(path.resolve(repo, testFile)))) errors.push(`${b.id}: test must start with a file of this repository, run from its root; a script kept outside is not a test`);
      if (!b.cause || !b.commit) errors.push(`${b.id}: fixed needs its cause and its commit`);
      const other = commits.get(b.commit);
      if (b.commit && other && other.cause !== b.cause) errors.push(`${b.id}: same commit as ${other.id} but another cause; one commit per cause`);
      if (!other) commits.set(b.commit, b);
      errors.push(...checkPair(b, dir, seen));
      if (b.test && !b.red) errors.push(`${b.id}: red is missing: run the new test without the fix and copy the line that fails`);
      if (NEW_CODE.test(b.red ?? "") && !BAD_INPUT.test(b.red)) errors.push(`${b.id}: red fails because the code did not exist, not because of the bug: test through what already exists, or extract the old logic first`);
    } else if (b.type === "suggestion" && (b.status ?? "open") === "open") {
      if (!b.gain) errors.push(`${b.id}: a suggestion needs gain: what the user can do, or stops suffering, with it`);
    } else if (b.status === "open") {
      if (!b.reason) errors.push(`${b.id}: open needs a reason`);
      if (b.type === "bug" && POSTPONED.test(b.reason ?? "")) errors.push(`${b.id}: "later" is not a reason: fix it now, or write what only the owner can decide`);
      // The owner decides about an open bug by looking at it.
      if (b.type === "bug") errors.push(...checkPair(b, dir, seen, ["start", "before"]));
    } else errors.push(`${b.id}: status must be fixed or open`);
  }
  if (!ledger.services || typeof ledger.services !== "object") errors.push('services is missing: {} when the app calls nothing outside, or { "payment": { "slow": "what the screen showed", ... } } with every mode of the fake');
  for (const [name, seen] of Object.entries(ledger.services ?? {})) {
    const skipped = Object.keys(FAILURES).filter((mode) => unanswered(seen?.[mode]));
    if (skipped.length) errors.push(`services.${name} is missing ${skipped.join(", ")}: put the fake in each mode, use the app, and write what the user sees`);
  }
  const { checks, sweep } = ledger.final ?? {};
  if (findings.some((b) => b.status === "fixed") && !(checks?.length && sweep)) errors.push('final is missing: after the last commit, write { "checks": ["npm test: 24 pass"], "sweep": "what you used again and what it showed" }');
  return errors;
}

const cell = (s) => escapeHtml(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const bySeverity = (a, b) => (SEVERITIES.indexOf(a.severity) + 1 || 9) - (SEVERITIES.indexOf(b.severity) + 1 || 9);

export function toMarkdown(ledger) {
  const t = labels(ledger.lang);
  const findings = [...(ledger.findings ?? [])].sort(bySeverity);
  const fixed = findings.filter((b) => b.status === "fixed");
  const open = findings.filter((b) => b.status !== "fixed");
  const count = (type) => open.filter((b) => b.type === type).length;
  const tested = fixed.filter((b) => b.test).length;
  const image = (b, label) => `![${label}: ${escapeHtml(b.title).replace(/[[\]]/g, "")}](IMAGE_URL/${b.id}.png)`;
  const lines = [`**${ledger.features.length}** ${t.nTested} · **${fixed.length}** ${t.nFixed} (${tested} ${t.nTests}) · **${count("bug")}** ${t.nOpen} · **${count("suggestion")}** ${t.nIdeas}`, "", `### ${t.tested}`, "", `| ${t.feature} | ${t.source} | ${t.verdict} |`, "|---|---|---|"];
  for (const f of ledger.features) lines.push(`| ${cell(f.name)} | ${cell(f.source)} | ${t[f.status]}${f.note ? `: ${cell(f.note)}` : ""} |`);
  if (ledger.rules?.length) {
    lines.push("", `### ${t.rules}`, "", `| ${t.rule} | ${t.verdict} | ${t.seen} |`, "|---|---|---|");
    for (const r of ledger.rules) lines.push(`| ${cell(r.text)} (${cell(r.rule)}) | ${t[r.status]}${r.finding ? ` (${cell(r.finding)})` : ""} | ${cell(r.seen)} |`);
  }
  const services = Object.entries(ledger.services ?? {});
  if (services.length) lines.push("", `### ${t.services}`, "", t.simulated, "");
  for (const [name, seen] of services) lines.push(`- **${escapeHtml(name)}**`, ...Object.entries(seen).map(([mode, text]) => `  - ${t.modes[mode] ?? escapeHtml(mode)}: ${escapeHtml(text)}`));
  lines.push("", `<details><summary>${t.how}</summary>`, "");
  for (const f of ledger.features) if (f.tried) lines.push(`- **${escapeHtml(f.name)}**`, ...PASSES.map((pass) => `  - ${t[pass]}: ${escapeHtml(f.tried[pass] ?? "")}`));
  lines.push("", "</details>", "", `### ${t.fixed}`, "");
  if (fixed.length === 0) lines.push(t.none, "");
  for (const b of fixed) {
    lines.push(`#### ${b.id} · ${escapeHtml(b.title)}${b.severity ? ` (${t[b.severity]})` : ""}`, "");
    if (b.actual) lines.push(`- **${t.before}:** ${escapeHtml(b.actual)}`, `- **${t.after}:** ${escapeHtml(b.expected)}`);
    if (b.steps?.length) lines.push(`- **${t.steps}:** ${b.steps.map(escapeHtml).join(" → ")}`);
    lines.push(`- **${b.test ? t.test : t.noTest}:** ${escapeHtml(b.test || b.testReason)}`, ...(b.issue ? [`- Closes ${escapeHtml(b.issue)}`] : []), "", image(b, `${t.before} / ${t.after}`), "");
  }
  lines.push(`### ${t.open}`, "");
  if (open.length === 0) lines.push(t.none);
  for (const b of open) {
    lines.push(`- **${b.id}** (${t[b.type]}${b.severity ? `, ${t[b.severity]}` : ""}) ${escapeHtml(b.title)}: ${escapeHtml(b.gain ?? b.reason)}`);
    if (isDrawn(b)) lines.push("", `  ${image(b, t.today)}`, "");
  }
  if (ledger.final) lines.push("", `### ${t.final}`, "", ...ledger.final.checks.map((c) => `- ${escapeHtml(c)}`), `- ${escapeHtml(ledger.final.sweep)}`);
  return `${lines.join("\n")}\n`;
}

async function main(argv) {
  const at = argv.indexOf("--pairs");
  const out = at >= 0 ? argv[at + 1] : null;
  const file = argv.find((a, i) => !a.startsWith("--") && !(at >= 0 && i === at + 1));
  if (!file || (at >= 0 && (!out || out.startsWith("--")))) {
    console.error("usage: qa-report.mjs qa.json [--pairs DIR] [--markdown]");
    return 2;
  }
  const ledger = JSON.parse(fs.readFileSync(file, "utf8"));
  const dir = path.dirname(path.resolve(file));
  const errors = [...checkLedger(ledger, dir), ...checkRules(ledger, process.cwd()), ...checkCommits(ledger, process.cwd())];
  if (errors.length) {
    for (const e of errors) console.error("FAIL", e);
    return 1;
  }
  if (out) await drawPairs(ledger, dir, out);
  if (argv.includes("--markdown")) process.stdout.write(toMarkdown(ledger));
  const fixed = ledger.findings.filter((b) => b.status === "fixed").length;
  console.error("OK", ledger.features.length, "features,", fixed, "fixed,", ledger.findings.length - fixed, "open");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
