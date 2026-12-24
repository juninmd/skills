// Explain one routing decision with the offline tier-1 scorer: per-term
// contributions, margin over the runner-up, and query tokens no description
// contains. It reads the same catalog and formula as `pnpm run evals`.

import path from "node:path";
import { fileURLToPath } from "node:url";
import { listSkills } from "./skill-metadata.mjs";
import { buildIndex, explainRanking } from "./skill-router.mjs";

export const DEFAULT_TOP = 3;
export const MAX_TOP = 20;

function printHelp() {
  console.log(`Usage: node .agents/tools/explain-routing.mjs [options] <prompt>

Shows how the offline tier-1 router scores a prompt against the skill catalog.

Options:
  --agents <dir>   Agents root containing skills/ (default: .agents)
  --top <n>        Number of ranked skills to show, 1-${MAX_TOP} (default: ${DEFAULT_TOP})
  --json           Print the explanation as JSON
  -h, --help       Show this help

Exit codes: 0 ok, 2 usage or input error.`);
}

function parseTop(value) {
  if (value === undefined || value === "") {
    throw new Error("--top needs an integer");
  }
  const top = Number(value);
  if (!Number.isInteger(top) || top < 1 || top > MAX_TOP) {
    throw new Error(`--top must be an integer from 1 to ${MAX_TOP}`);
  }
  return top;
}

export function parseCliArgs(argv) {
  // Package managers can forward their own option separator as the first arg.
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const options = { agentsRoot: ".agents", top: DEFAULT_TOP, json: false, help: false, prompt: "" };
  const words = [];
  let optionsDone = false;
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (optionsDone) {
      words.push(arg);
    } else if (arg === "--") {
      optionsDone = true;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "-h" || arg === "--help") {
      options.help = true;
    } else if (arg === "--agents") {
      index += 1;
      if (args[index] === undefined || args[index] === "") {
        throw new Error("--agents needs a directory");
      }
      options.agentsRoot = args[index];
    } else if (arg.startsWith("--agents=")) {
      const value = arg.slice("--agents=".length);
      if (!value) throw new Error("--agents needs a directory");
      options.agentsRoot = value;
    } else if (arg === "--top") {
      index += 1;
      options.top = parseTop(args[index]);
    } else if (arg.startsWith("--top=")) {
      options.top = parseTop(arg.slice("--top=".length));
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      words.push(arg);
    }
  }
  options.prompt = words.join(" ").trim();
  if (!options.help && !options.prompt) {
    throw new Error("a prompt is required");
  }
  return options;
}

export function formatExplanation(explanation) {
  const lines = [`prompt: ${JSON.stringify(explanation.prompt)}`];
  if (!explanation.tokens.length) {
    lines.push("tokens: (none)");
  } else {
    lines.push(`tokens: ${explanation.tokens.join(", ")}`);
  }
  if (explanation.unmatched.length) {
    lines.push(
      `unmatched: ${explanation.unmatched.join(", ")} (absent from every skill description)`,
    );
  }
  const scored = explanation.ranked.filter((row) => row.score > 0);
  lines.push("");
  if (!scored.length) {
    lines.push("no skill scored above 0; use domain words or add them to a description");
    return lines.join("\n");
  }
  const termWidth = Math.max(4, ...scored.flatMap((row) => row.terms.map((term) => term.term.length)));
  scored.forEach((row, position) => {
    const margin =
      row.next && row.score > row.margin
        ? `, margin ${row.margin.toFixed(2)} over ${row.next}`
        : "";
    lines.push(`${position + 1}. ${row.name}  score ${row.score.toFixed(2)}${margin}`);
    for (const term of row.terms) {
      lines.push(
        `   ${term.term.padEnd(termWidth)}  x${term.count}  tf=${term.frequency}  +${term.contribution.toFixed(2)}`,
      );
    }
  });
  return lines.join("\n");
}

export function explainFromDisk(agentsRoot, prompt, { top = DEFAULT_TOP } = {}) {
  const skills = listSkills(path.join(path.resolve(agentsRoot), "skills")).map((skill) => ({
    name: skill.name,
    description: String(skill.metadata.description ?? "").trim(),
  }));
  const index = buildIndex(skills);
  return explainRanking(prompt, index, { top });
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
  let explanation;
  try {
    explanation = explainFromDisk(options.agentsRoot, options.prompt, { top: options.top });
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  console.log(options.json ? JSON.stringify(explanation, null, 2) : formatExplanation(explanation));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
