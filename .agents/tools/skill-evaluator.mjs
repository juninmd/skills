// SkillEvaluator Tier-1 regression gate: only findings introduced relative to a
// base ref fail, because the catalog has known upstream false positives.
// Reports are diagnostic; regression mode compares normalized findings from
// staged head (tracked + untracked non-ignored) and base (tracked) copies.

import { fileURLToPath } from "node:url";
import { SKILLEVALUATOR_VERSION, parseArgs } from "./skill-evaluator-lib.mjs";
import { resolveEvaluator, runRegression, runReport } from "./skill-evaluator-run.mjs";

export {
  SKILLEVALUATOR_VERSION,
  changedSkillNames,
  diffFindings,
  extractFindings,
  filterNewSkillFindings,
  findingKey,
  normalizeFindingPath,
  normalizeMessage,
  parseArgs,
  patternKey,
  selectSkillNames,
  severityAtLeast,
} from "./skill-evaluator-lib.mjs";
export { resolveEvaluator } from "./skill-evaluator-run.mjs";

function printHelp() {
  console.log(`Usage: node .agents/tools/skill-evaluator.mjs [options]

Runs SkillEvaluator ${SKILLEVALUATOR_VERSION} Tier 1 (--no-llm) per skill.

Selection:
  --skill <name>       Evaluate only this skill (repeatable)
  --changed            Only skills changed since --base (requires --base)
  --base <ref>         Regression mode against a git ref; exit 1 on new findings.
                       New skills ignore patterns already accepted anywhere in
                       the base skill catalog (reported as informational).

Options:
  --min-severity <s>   Minimum new severity that fails regression (default: low)
  --output-dir <dir>   Keep JSON reports in <dir> (default: temp directory)
  --summary <file>     Append a Markdown summary (e.g. GITHUB_STEP_SUMMARY)
  --strict             Report mode only: exit 1 unless every skill passes
  -h, --help           Show this help

Exit codes: 0 ok, 1 regression/strict failure, 2 execution or usage error.`);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`ERROR: ${error.message}\nRun with --help for usage.`);
    return 2;
  }
  if (opts.help) {
    printHelp();
    return 0;
  }
  try {
    const evaluator = resolveEvaluator();
    return opts.base ? await runRegression(opts, evaluator) : await runReport(opts, evaluator);
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().then((code) => {
    process.exitCode = code;
  });
}
