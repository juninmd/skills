// Per-skill routing scorecard: rank, margin, boundary outcomes, and nearest
// description neighbours for one skill, using the same offline scorer as
// `pnpm run evals` and `pnpm run skills:explain`.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listSkills } from "./skill-metadata.mjs";
import { buildIndex, descriptionCollisions, rankSkills } from "./skill-router.mjs";
import {
  COLLISION_ERROR,
  COLLISION_WARN,
  DEFAULT_TOP_K,
  FRAGILE_MARGIN,
} from "./run-evals.mjs";

export const DEFAULT_NEIGHBORS = 3;
export const MAX_NEIGHBORS = 20;

function parseNeighbors(value) {
  if (value === undefined || value === "") {
    throw new Error("--neighbors needs an integer");
  }
  const count = Number(value);
  if (!Number.isInteger(count) || count < 1 || count > MAX_NEIGHBORS) {
    throw new Error(`--neighbors must be an integer from 1 to ${MAX_NEIGHBORS}`);
  }
  return count;
}

export function parseCliArgs(argv) {
  // Package managers can forward their own option separator as the first arg.
  const args = argv[0] === "--" ? argv.slice(1) : argv;
  const options = {
    agentsRoot: ".agents",
    neighbors: DEFAULT_NEIGHBORS,
    json: false,
    help: false,
    skill: "",
  };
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
    } else if (arg === "--neighbors") {
      index += 1;
      options.neighbors = parseNeighbors(args[index]);
    } else if (arg.startsWith("--neighbors=")) {
      options.neighbors = parseNeighbors(arg.slice("--neighbors=".length));
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      words.push(arg);
    }
  }
  if (!options.help) {
    if (words.length === 0) throw new Error("a skill name is required");
    if (words.length > 1) throw new Error(`unexpected argument: ${words[1]}`);
    options.skill = words[0];
  }
  return options;
}

function promptOf(item, kind, skill) {
  const prompt = typeof item === "string" ? item : item?.prompt;
  if (typeof prompt !== "string" || !prompt.trim()) {
    throw new Error(`${skill}: ${kind} prompt must be a non-empty string`);
  }
  return { prompt: prompt.trim(), object: typeof item === "object" ? item : null };
}

function loadEvals(agentsRoot, skill) {
  const file = path.join(agentsRoot, "evals", `${skill}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`missing routing evals at .agents/evals/${skill}.json`);
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`evals/${skill}.json: invalid JSON: ${error.message}`);
  }
  if (data?.skill_name !== skill) {
    throw new Error(`evals/${skill}.json: skill_name '${data?.skill_name}' must equal '${skill}'`);
  }
  return {
    positives: Array.isArray(data.trigger?.positive) ? data.trigger.positive : [],
    negatives: Array.isArray(data.trigger?.negative) ? data.trigger.negative : [],
  };
}

function collisionStatus(similarity) {
  if (similarity >= COLLISION_ERROR) return "error";
  if (similarity >= COLLISION_WARN) return "warn";
  return "ok";
}

export function buildScorecard(agentsRoot, skill, { neighbors = DEFAULT_NEIGHBORS } = {}) {
  if (!Number.isInteger(neighbors) || neighbors < 1 || neighbors > MAX_NEIGHBORS) {
    throw new RangeError(`neighbors must be an integer from 1 to ${MAX_NEIGHBORS}`);
  }
  const skills = listSkills(path.join(path.resolve(agentsRoot), "skills")).map((entry) => ({
    name: entry.name,
    description: String(entry.metadata.description ?? "").trim(),
  }));
  const target = skills.find((entry) => entry.name === skill);
  if (!target) throw new Error(`no skill named '${skill}' exists`);

  const evals = loadEvals(agentsRoot, skill);
  const index = buildIndex(skills);

  const positives = evals.positives.map((item) => {
    const { prompt, object } = promptOf(item, "positive", skill);
    const topK = object?.top_k ?? DEFAULT_TOP_K;
    const ranked = rankSkills(prompt, index);
    const position = ranked.findIndex((row) => row.name === skill);
    const rank = position + 1;
    const row = ranked[position];
    const winner = ranked[0];
    const runnerUp = ranked[1]?.name ?? null;
    const margin = winner.score - (ranked[1]?.score ?? 0);
    const fragile = rank === 1 && margin < FRAGILE_MARGIN;
    const withinTopK = rank <= topK;
    return {
      prompt,
      rank,
      topK,
      score: row.score,
      winner: winner.name,
      runnerUp,
      margin,
      fragile,
      withinTopK,
      status: rank === 1 ? (fragile ? "warn" : "pass") : withinTopK ? "warn" : "fail",
    };
  });

  const negatives = evals.negatives.map((item) => {
    const { prompt, object } = promptOf(item, "negative", skill);
    const owner = typeof object?.owner === "string" ? object.owner.trim() : null;
    const winner = rankSkills(prompt, index)[0].name;
    const stillWins = winner === skill;
    const ownerMismatch = Boolean(owner) && winner !== owner;
    return {
      prompt,
      owner,
      winner,
      stillWins,
      ownerMismatch,
      status: stillWins || ownerMismatch ? "fail" : "pass",
    };
  });

  const nearest = descriptionCollisions(skills)
    .filter((pair) => pair.left === skill || pair.right === skill)
    .map((pair) => {
      const other = pair.left === skill ? pair.right : pair.left;
      return {
        name: other,
        similarity: pair.similarity,
        status: collisionStatus(pair.similarity),
      };
    })
    .slice(0, neighbors);

  return {
    skill,
    description: target.description,
    positives,
    negatives,
    neighbors: nearest,
    summary: {
      positives: positives.length,
      rank1: positives.filter((row) => row.rank === 1).length,
      fragile: positives.filter((row) => row.fragile).length,
      withinTopK: positives.filter((row) => row.withinTopK).length,
      negatives: negatives.length,
      boundaryPasses: negatives.filter((row) => row.status === "pass").length,
    },
  };
}

export function formatScorecard(report) {
  const lines = [
    `scorecard: ${report.skill}`,
    `description: ${report.description || "(empty)"}`,
    "",
    `routing: ${report.summary.rank1}/${report.summary.positives} positive prompts rank first`,
  ];
  for (const row of report.positives) {
    const label = row.status.toUpperCase().padEnd(4);
    let detail;
    if (row.rank === 1) {
      detail = row.fragile
        ? `fragile margin ${row.margin.toFixed(2)} over ${row.runnerUp ?? "runner-up"}`
        : `margin ${row.margin.toFixed(2)}`;
    } else {
      detail =
        `rank ${row.rank}/${row.topK} behind ${row.winner}` +
        (row.withinTopK ? " (inside top_k)" : "");
    }
    lines.push(`  ${label}  ${detail}  ${JSON.stringify(row.prompt)}`);
  }
  lines.push(
    `negative boundaries: ${report.summary.boundaryPasses}/${report.summary.negatives} stay with the declared owner`,
  );
  for (const row of report.negatives) {
    const label = row.status.toUpperCase().padEnd(4);
    let detail;
    if (row.stillWins) detail = `${report.skill} still wins (owner ${row.owner ?? "none"})`;
    else if (row.ownerMismatch) detail = `${row.winner} wins, expected ${row.owner}`;
    else detail = `${row.winner} wins`;
    lines.push(`  ${label}  ${detail}  ${JSON.stringify(row.prompt)}`);
  }
  lines.push(`nearest description neighbours (top ${report.neighbors.length})`);
  if (!report.neighbors.length) {
    lines.push("  none");
  } else {
    for (const row of report.neighbors) {
      lines.push(`  ${row.similarity.toFixed(2)}  ${row.name}${row.status === "ok" ? "" : `  (${row.status})`}`);
    }
  }
  return lines.join("\n");
}

function printHelp() {
  console.log(`Usage: node .agents/tools/skill-scorecard.mjs [options] <skill>

Shows one skill's routing eval results, margins, boundary outcomes, and
nearest description neighbours with the offline tier-1 scorer.

Options:
  --agents <dir>     Agents root containing skills/ and evals/ (default: .agents)
  --neighbors <n>    Number of description neighbours, 1-${MAX_NEIGHBORS} (default: ${DEFAULT_NEIGHBORS})
  --json             Print the scorecard as JSON
  -h, --help         Show this help

Exit codes: 0 ok, 2 usage or input error.`);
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
    report = buildScorecard(options.agentsRoot, options.skill, { neighbors: options.neighbors });
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  console.log(options.json ? JSON.stringify(report, null, 2) : formatScorecard(report));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
