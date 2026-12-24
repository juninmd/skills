// Map the prose handoffs between skills and fail on targets that do not exist,
// were retired, or point back at the source skill. The graph is derived from
// SKILL.md lines that route work "to `<skill>`", so the catalog's boundaries
// stay consistent without a second list to maintain.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listSkills } from "./skill-metadata.mjs";

const CUE =
  /\b(?:hand|hands|handed|handing|handoff|handoffs|route|routes|routed|routing|delegate|delegates|delegated|delegating|redirect|redirects|redirected|redirecting|goes)\b/i;
const TARGET = /`([a-z0-9][a-z0-9-]*)`/g;

export function extractHandoffTargets(text) {
  const found = [];
  let fence;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const marker = raw.match(/^\s*(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1][0];
      else if (marker[1][0] === fence) fence = undefined;
      continue;
    }
    if (fence || !CUE.test(raw)) continue;

    const targets = new Set();
    const toPattern = /\bto\s+/gi;
    let match;
    while ((match = toPattern.exec(raw))) {
      const rest = raw.slice(match.index + match[0].length);
      const boundary = rest.search(/;|\||\.(?:\s|$)/);
      const clause = boundary === -1 ? rest : rest.slice(0, boundary);
      for (const token of clause.matchAll(TARGET)) targets.add(token[1]);
    }
    // A table cell such as `| hand off | `a` / `b` |` has no "to" connector.
    if (!targets.size && /\bhand\s+off\b/i.test(raw) && raw.includes("|")) {
      const cells = raw.split("|");
      const cueIndex = cells.findIndex((cell) => /\bhand\s+off\b/i.test(cell));
      for (const cell of cells.slice(cueIndex + 1)) {
        for (const token of cell.matchAll(TARGET)) targets.add(token[1]);
      }
    }
    for (const target of [...targets].sort()) {
      found.push({ target, line: index + 1 });
    }
  }
  return found;
}

function loadRetired(agentsRoot) {
  const file = path.join(agentsRoot, "retired-skills.json");
  if (!fs.existsSync(file)) return {};
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`retired-skills.json: invalid JSON: ${error.message}`);
  }
  if (!data || Array.isArray(data) || typeof data !== "object") {
    throw new Error("retired-skills.json: expected a retired-name to owner object");
  }
  return data;
}

export function buildReport(agentsRoot = ".agents") {
  const root = path.resolve(agentsRoot);
  const skills = listSkills(path.join(root, "skills"));
  const skillNames = new Set(skills.map((skill) => skill.name));
  const retiredMap = loadRetired(root);
  const retired = new Set(Object.keys(retiredMap));

  const edgeMap = new Map();
  const unknown = [];
  const retiredTargets = [];
  const self = [];

  for (const skill of skills) {
    for (const { target, line } of extractHandoffTargets(skill.text)) {
      if (target === skill.name) {
        self.push({ from: skill.name, line });
        continue;
      }
      if (retired.has(target)) {
        retiredTargets.push({ from: skill.name, target, owner: retiredMap[target], line });
        continue;
      }
      if (!skillNames.has(target)) {
        unknown.push({ from: skill.name, target, line });
        continue;
      }
      const key = `${skill.name}\0${target}`;
      if (!edgeMap.has(key)) edgeMap.set(key, { from: skill.name, to: target, lines: [] });
      edgeMap.get(key).lines.push(line);
    }
  }

  const edges = [...edgeMap.values()].sort(
    (left, right) => left.from.localeCompare(right.from) || left.to.localeCompare(right.to),
  );
  const edgeKeys = new Set(edges.map((edge) => `${edge.from}\0${edge.to}`));
  const mutualMap = new Map();
  for (const edge of edges) {
    if (edge.from.localeCompare(edge.to) >= 0) continue;
    if (edgeKeys.has(`${edge.to}\0${edge.from}`)) {
      mutualMap.set(`${edge.from}\0${edge.to}`, [edge.from, edge.to]);
    }
  }
  const mutual = [...mutualMap.values()].sort(
    (left, right) => left[0].localeCompare(right[0]) || left[1].localeCompare(right[1]),
  );

  return {
    skills: skills.map((skill) => skill.name).sort(),
    edges,
    unknown,
    retired: retiredTargets,
    self,
    mutual,
    summary: {
      skills: skills.length,
      edges: edges.length,
      sources: new Set(edges.map((edge) => edge.from)).size,
      targets: new Set(edges.map((edge) => edge.to)).size,
      unknown: unknown.length,
      retired: retiredTargets.length,
      self: self.length,
      mutual: mutual.length,
    },
  };
}

export function problems(report) {
  return [
    ...report.unknown.map(
      (row) => `${row.from}:${row.line}: handoff target '${row.target}' is not a skill`,
    ),
    ...report.retired.map(
      (row) => `${row.from}:${row.line}: handoff target '${row.target}' was retired; route to '${row.owner}'`,
    ),
    ...report.self.map((row) => `${row.from}:${row.line}: skill hands off to itself`),
  ];
}

export function formatReport(report) {
  const { summary } = report;
  const lines = [
    `${summary.skills} skills, ${summary.edges} handoffs, ${summary.sources} sources, ${summary.targets} targets`,
    "",
  ];

  const bySource = new Map();
  for (const edge of report.edges) {
    if (!bySource.has(edge.from)) bySource.set(edge.from, []);
    bySource.get(edge.from).push(edge.to);
  }
  if (!bySource.size) {
    lines.push("outbound: none");
  } else {
    lines.push("outbound:");
    for (const [source, targets] of bySource) {
      lines.push(`  ${source} -> ${targets.join(", ")}`);
    }
  }

  lines.push("");
  lines.push(
    report.mutual.length
      ? `mutual handoffs (${report.mutual.length}): ${report.mutual
          .map(([left, right]) => `${left} <-> ${right}`)
          .join(", ")}`
      : "mutual handoffs: none",
  );

  const issues = problems(report);
  if (issues.length) {
    lines.push("");
    lines.push(`issues (${issues.length}):`);
    for (const issue of issues) lines.push(`  ${issue}`);
  } else {
    lines.push("");
    lines.push("handoff targets OK.");
  }
  return lines.join("\n");
}

function nodeId(name) {
  return `skill_${name.replace(/[^a-zA-Z0-9_]/g, "_")}`;
}

export function formatMermaid(report) {
  const lines = ["flowchart LR"];
  const participants = new Set();
  for (const edge of report.edges) {
    participants.add(edge.from);
    participants.add(edge.to);
  }
  for (const name of [...participants].sort()) {
    lines.push(`  ${nodeId(name)}["${name}"]`);
  }
  const mutualKeys = new Set(report.mutual.map(([left, right]) => `${left}\0${right}`));
  for (const edge of report.edges) {
    if (edge.from.localeCompare(edge.to) > 0 && mutualKeys.has(`${edge.to}\0${edge.from}`)) continue;
    const arrow = mutualKeys.has(`${edge.from}\0${edge.to}`) ? "<-->" : "-->";
    lines.push(`  ${nodeId(edge.from)} ${arrow} ${nodeId(edge.to)}`);
  }
  return lines.join("\n");
}

export function parseCliArgs(argv) {
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const options = { agentsRoot: ".agents", json: false, mermaid: false, check: false, help: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--mermaid") options.mermaid = true;
    else if (arg === "--check") options.check = true;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--agents") {
      index += 1;
      if (args[index] === undefined || args[index] === "") {
        throw new Error("--agents needs a directory");
      }
      options.agentsRoot = args[index];
    } else if (arg.startsWith("--agents=")) {
      const value = arg.slice("--agents=".length);
      if (!value) throw new Error("--agents needs a directory");
      options.agentsRoot = value;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }
  return options;
}

function printHelp() {
  console.log(`Usage: node .agents/tools/skill-handoffs.mjs [options]

Maps "hand off to \`skill\`" statements across SKILL.md files and reports
unresolved, retired, and self handoff targets plus mutual pairs.

Options:
  --agents <dir>   Agents root containing skills/ and retired-skills.json (default: .agents)
  --json           Print the report as JSON
  --mermaid        Print the handoff graph as a Mermaid flowchart
  --check          Exit 1 when a handoff target is unresolved or retired
  -h, --help       Show this help

Exit codes: 0 ok, 1 handoff issues under --check, 2 usage or input error.`);
}

function main() {
  let options;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`ERROR: ${error.message}\nRun with --help for usage.`);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    printHelp();
    return;
  }
  let report;
  try {
    report = buildReport(options.agentsRoot);
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else if (options.mermaid) console.log(formatMermaid(report));
  else console.log(formatReport(report));

  if (options.check && problems(report).length) {
    if (!options.json && !options.mermaid) {
      for (const issue of problems(report)) console.error(`ERROR: ${issue}`);
    }
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
