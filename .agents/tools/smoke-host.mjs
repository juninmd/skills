// Trigger smoke checks for core skills against a local host CLI when available.
//
// The offline modes (`--dry-run`, `--list`, and `--json` without a host) are
// deterministic and CI-safe: they validate the prompt matrix and skill files
// without network access or executing an external CLI.

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const DEFAULT_AGENTS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REQUIRED_MODES = ["explicit", "implicit", "post-compaction"];
export const MIN_SKILLS = 3;
export const MAX_SKILLS = 5;
export const DEFAULT_TIMEOUT_MS = 120_000;
export const PROBE_INSTRUCTION =
  "After answering, end with one line exactly as: SKILL: <activated-skill-name> or SKILL: none.";

export const HOST_ADAPTERS = {
  claude: ["-p", "{prompt}"],
  codex: ["exec", "{prompt}"],
  opencode: ["run", "{prompt}"],
  agy: ["{prompt}"],
};

export const SMOKE_MATRIX = [
  {
    id: "software-architecture-explicit",
    skill: "software-architecture",
    mode: "explicit",
    prompt: "/software-architecture Review the module boundary between billing and invoicing and decide where this change belongs.",
  },
  {
    id: "software-architecture-implicit",
    skill: "software-architecture",
    mode: "implicit",
    prompt: "Our billing and invoicing modules keep importing each other. Draw the module boundaries and propose an ADR for the split.",
  },
  {
    id: "software-architecture-reentry",
    skill: "software-architecture",
    mode: "post-compaction",
    prompt: "Context was compacted while splitting billing and invoicing. Continue the architecture decision: check current boundaries, write the ADR, and keep the move reversible.",
  },
  {
    id: "agent-engineering-explicit",
    skill: "agent-engineering",
    mode: "explicit",
    prompt: "/agent-engineering Harden this agent loop with strict tool schemas, step, token, and time limits, and injection-safe context.",
  },
  {
    id: "agent-engineering-implicit",
    skill: "agent-engineering",
    mode: "implicit",
    prompt: "Our agent loops forever and burns tokens when a tool keeps failing. Bound the loop and add a circuit breaker.",
  },
  {
    id: "agent-engineering-reentry",
    skill: "agent-engineering",
    mode: "post-compaction",
    prompt: "After compaction, resume hardening the agent runtime: confirm the step, token, and wall-clock bounds and that injection tests still fail closed.",
  },
  {
    id: "frontend-engineering-explicit",
    skill: "frontend-engineering",
    mode: "explicit",
    prompt: "/frontend-engineering Fix the loading, empty, error, cancel, and retry states in this React settings page.",
  },
  {
    id: "frontend-engineering-implicit",
    skill: "frontend-engineering",
    mode: "implicit",
    prompt: "Build this responsive settings page in React and Tailwind with accessible keyboard navigation and complete interactive states.",
  },
  {
    id: "frontend-engineering-reentry",
    skill: "frontend-engineering",
    mode: "post-compaction",
    prompt: "Context was compacted mid-build of the web settings page. Continue the React component states, verify the production build, and check keyboard flow.",
  },
  {
    id: "code-review-explicit",
    skill: "code-review",
    mode: "explicit",
    prompt: "/code-review Review this diff for regressions, missing tests, and contract breaks.",
  },
  {
    id: "code-review-implicit",
    skill: "code-review",
    mode: "implicit",
    prompt: "Before this pull request merges, find regressions and edge cases in the diff and tell me what must change.",
  },
  {
    id: "code-review-reentry",
    skill: "code-review",
    mode: "post-compaction",
    prompt: "After compaction, resume the review of this diff: list remaining blockers with file and line, then verify open comments are resolved.",
  },
];

const escapeRegExp = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function buildPrompt(entry) {
  return `${String(entry.prompt).trim()}\n\n${PROBE_INSTRUCTION}`;
}

export function validateMatrix(matrix = SMOKE_MATRIX, { agentsRoot = DEFAULT_AGENTS_ROOT } = {}) {
  if (!Array.isArray(matrix) || matrix.length === 0) return ["matrix must be a non-empty array"];
  const errors = [];
  const ids = new Set();
  const skills = new Set();
  const modesBySkill = new Map();
  const missingSkills = new Set();

  matrix.forEach((entry, index) => {
    const where = `case ${index + 1}`;
    if (!entry || typeof entry !== "object") {
      errors.push(`${where}: must be an object`);
      return;
    }
    const id = String(entry.id ?? "").trim();
    const skill = String(entry.skill ?? "").trim();
    const mode = String(entry.mode ?? "").trim();
    const prompt = String(entry.prompt ?? "").trim();

    if (!id) errors.push(`${where}: missing id`);
    else if (ids.has(id)) errors.push(`${where}: duplicate id '${id}'`);
    else ids.add(id);

    if (!skill) errors.push(`${where}: missing skill`);
    else {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill)) errors.push(`${where}: invalid skill name '${skill}'`);
      skills.add(skill);
      if (!missingSkills.has(skill)) {
        const skillFile = path.join(agentsRoot, "skills", skill, "SKILL.md");
        if (!fs.existsSync(skillFile)) {
          errors.push(`${where}: skill '${skill}' has no SKILL.md under skills/${skill}`);
        }
        missingSkills.add(skill);
      }
    }

    if (!REQUIRED_MODES.includes(mode)) {
      errors.push(`${where}: mode '${mode}' must be one of ${REQUIRED_MODES.join(", ")}`);
    } else if (skill) {
      if (!modesBySkill.has(skill)) modesBySkill.set(skill, new Set());
      modesBySkill.get(skill).add(mode);
    }

    if (!prompt) {
      errors.push(`${where}: prompt must not be empty`);
    } else if (skill && REQUIRED_MODES.includes(mode)) {
      const slash = new RegExp(`(?:^|\\s)/${escapeRegExp(skill)}(?=\\s|$)`);
      if (mode === "explicit" && !slash.test(prompt)) {
        errors.push(`${where}: explicit prompt must invoke /${skill}`);
      }
      if (mode !== "explicit" && slash.test(prompt)) {
        errors.push(`${where}: ${mode} prompt must not use /${skill}`);
      }
    }
  });

  if (skills.size < MIN_SKILLS || skills.size > MAX_SKILLS) {
    errors.push(`matrix must cover ${MIN_SKILLS}-${MAX_SKILLS} skills; found ${skills.size}`);
  }
  for (const skill of skills) {
    for (const mode of REQUIRED_MODES) {
      if (!modesBySkill.get(skill)?.has(mode)) {
        errors.push(`skill '${skill}' is missing a '${mode}' prompt`);
      }
    }
  }
  return errors;
}

export function parseSkillMarkers(transcript) {
  const text = String(transcript ?? "");
  const markerMatches = [...text.matchAll(/\bSKILL\s*:\s*([A-Za-z0-9][A-Za-z0-9-]*|none)\b/gi)].map(
    (match) => match[1].toLowerCase(),
  );
  const markers = [...new Set(markerMatches.filter((name) => name !== "none"))].sort();
  const slash = [
    ...new Set(
      [...text.matchAll(/(?:^|[\s`"'([{>])\/([a-z][a-z0-9-]*)(?=$|[\s`"')\]},.!?:;])/g)].map(
        (match) => match[1],
      ),
    ),
  ].sort();
  return { markers, none: markerMatches.includes("none"), slash };
}

export function analyzeResult({
  skill,
  mode,
  transcript = "",
  exitCode = 0,
  timedOut = false,
  error = null,
}) {
  const parsed = parseSkillMarkers(transcript);
  const observed = [...new Set([...parsed.markers, ...parsed.slash])].sort();
  const fail = (outcome, reason) => ({
    skill,
    mode,
    pass: false,
    triggered: false,
    outcome,
    evidence: null,
    observed,
    reason,
  });

  if (timedOut) return fail("timeout", "host timed out before completing");
  if (error) return fail("error", `host error: ${typeof error === "string" ? error : error.message ?? String(error)}`);
  if (Number(exitCode) !== 0) return fail("error", `host exited with status ${exitCode}`);

  let triggered = false;
  let evidence = "no-marker";
  if (parsed.markers.length > 0 || parsed.none) {
    triggered = parsed.markers.includes(skill);
    evidence = triggered ? "skill-marker" : "skill-marker-mismatch";
  } else if (parsed.slash.includes(skill)) {
    triggered = true;
    evidence = mode === "explicit" ? "explicit-slash" : "slash-mention";
  }

  if (triggered) {
    return {
      skill,
      mode,
      pass: true,
      triggered: true,
      outcome: "pass",
      evidence,
      observed,
      reason: `activated ${skill} via ${evidence}`,
    };
  }
  const reason = parsed.none
    ? "host declared SKILL: none"
    : observed.length > 0
      ? `activated ${observed.join(", ")} instead of ${skill}`
      : "no skill marker or invocation found in transcript";
  return fail("miss", reason);
}

export function summarizeResults(results) {
  const summary = { total: results.length, passed: 0, missed: 0, errors: 0, timeouts: 0, passRate: 0 };
  for (const result of results) {
    if (result.pass) summary.passed += 1;
    else if (result.outcome === "timeout") summary.timeouts += 1;
    else if (result.outcome === "error") summary.errors += 1;
    else summary.missed += 1;
  }
  summary.passRate = summary.total ? summary.passed / summary.total : 0;
  return summary;
}

export function renderHostArgs(args, prompt) {
  const list = args.length ? args : ["{prompt}"];
  const hasPlaceholder = list.some((arg) => arg.includes("{prompt}"));
  const rendered = list.map((arg) => arg.replaceAll("{prompt}", prompt));
  return hasPlaceholder ? rendered : [...rendered, prompt];
}

function isExecutable(file) {
  try {
    if (!fs.statSync(file).isFile()) return false;
    if (process.platform !== "win32") fs.accessSync(file, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function findExecutable(name, env = process.env) {
  if (!name) return null;
  if (path.isAbsolute(name) || name.includes("/") || name.includes("\\")) {
    return isExecutable(name) ? name : null;
  }
  const dirs = String(env.PATH ?? env.Path ?? "").split(path.delimiter).filter(Boolean);
  const exts =
    process.platform === "win32"
      ? String(env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";").filter(Boolean)
      : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = path.join(dir, `${name}${ext}`);
      if (isExecutable(candidate)) return candidate;
    }
  }
  return null;
}

export function detectHost({ host = null, hostArgs = [], env = process.env } = {}) {
  const requested = host || env.SMOKE_HOST;
  if (requested) {
    const adapter = HOST_ADAPTERS[path.basename(requested)] ?? ["{prompt}"];
    const executable = findExecutable(requested, env) ?? requested;
    return {
      name: path.basename(requested),
      executable,
      args: hostArgs.length ? hostArgs : adapter,
    };
  }
  for (const [name, args] of Object.entries(HOST_ADAPTERS)) {
    const executable = findExecutable(name, env);
    if (executable) return { name, executable, args };
  }
  return null;
}

function parseArgs(argv) {
  const options = {
    json: false,
    dryRun: false,
    list: false,
    help: false,
    host: null,
    hostArgs: [],
    timeoutMs: DEFAULT_TIMEOUT_MS,
    agentsRoot: null,
  };
  const nextValue = (index, flag) => {
    const value = argv[index + 1];
    if (value === undefined) throw new Error(`${flag} needs a value`);
    return value;
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--list") options.list = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--host") options.host = nextValue(index++, "--host");
    else if (arg === "--host-arg") options.hostArgs.push(nextValue(index++, "--host-arg"));
    else if (arg.startsWith("--host-arg=")) options.hostArgs.push(arg.slice("--host-arg=".length));
    else if (arg === "--timeout") {
      index += 1;
      const timeoutMs = Number(nextValue(index - 1, "--timeout"));
      if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error("--timeout must be a positive number");
      options.timeoutMs = timeoutMs;
    } else if (arg === "--agents") options.agentsRoot = nextValue(index++, "--agents");
    else if (arg.startsWith("--")) throw new Error(`unknown option: ${arg}`);
    else throw new Error(`unexpected argument: ${arg}`);
  }
  return options;
}

const HELP = `Usage: node .agents/tools/smoke-host.mjs [options]

Validate the core trigger matrix offline with --dry-run or --list, or run it
against a local host CLI when one is available.

Options:
  --dry-run            Validate the prompt matrix and SKILL.md files offline
  --list               List the smoke prompt matrix offline
  --json               Print machine-readable JSON
  --host <name>        Host CLI to run (claude, codex, opencode, agy, or a path)
  --host-arg <arg>     Replace adapter args; repeat per argument ({prompt} placeholder)
  --timeout <ms>       Per-case timeout in milliseconds (default ${DEFAULT_TIMEOUT_MS})
  --agents <dir>       Agents root directory (default repository .agents)
  -h, --help           Show this help
`;

function listCases(matrix) {
  return matrix.map(({ id, skill, mode, prompt }) => ({
    id,
    skill,
    mode,
    prompt: String(prompt).trim(),
  }));
}

function runLive(cases, host, timeoutMs) {
  const results = [];
  for (const entry of cases) {
    const prompt = buildPrompt(entry);
    const run = spawnSync(host.executable, renderHostArgs(host.args, prompt), {
      encoding: "utf8",
      timeout: timeoutMs,
      maxBuffer: 20 * 1024 * 1024,
    });
    const timedOut = run.error?.code === "ETIMEDOUT";
    const error = run.error && !timedOut ? run.error.message : null;
    results.push({
      id: entry.id,
      ...analyzeResult({
        skill: entry.skill,
        mode: entry.mode,
        transcript: run.stdout ?? "",
        exitCode: run.status ?? 1,
        timedOut,
        error,
      }),
    });
  }
  return results;
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`ERROR: ${error.message}`);
    process.exit(2);
  }
  if (options.help) return console.log(HELP);

  const agentsRoot = path.resolve(options.agentsRoot ?? DEFAULT_AGENTS_ROOT);
  const validationErrors = validateMatrix(SMOKE_MATRIX, { agentsRoot });
  const cases = listCases(SMOKE_MATRIX);
  const valid = validationErrors.length === 0;

  if (options.list) {
    const payload = { mode: "list", offline: true, valid, errors: validationErrors, cases };
    if (options.json) console.log(JSON.stringify(payload, null, 2));
    else {
      for (const entry of cases) console.log(`${entry.id}\t${entry.mode}\t${entry.skill}\t${entry.prompt}`);
      for (const error of validationErrors) console.error(`ERROR: ${error}`);
    }
    if (validationErrors.length) process.exit(1);
    return;
  }

  if (options.dryRun) {
    const payload = { mode: "dry-run", offline: true, valid, errors: validationErrors, host: null, cases };
    if (options.json) console.log(JSON.stringify(payload, null, 2));
    else {
      if (valid) console.log(`Smoke matrix valid: ${cases.length} prompts across ${new Set(cases.map((c) => c.skill)).size} skills.`);
      for (const error of validationErrors) console.error(`ERROR: ${error}`);
      console.log("Offline dry run: host execution skipped.");
    }
    if (validationErrors.length) process.exit(1);
    return;
  }

  if (validationErrors.length) {
    if (options.json) console.log(JSON.stringify({ mode: "dry-run", offline: true, valid: false, errors: validationErrors, host: null, cases }, null, 2));
    else for (const error of validationErrors) console.error(`ERROR: ${error}`);
    process.exit(1);
  }

  const host = detectHost({ host: options.host, hostArgs: options.hostArgs });
  if (!host) {
    const payload = {
      mode: "dry-run",
      offline: true,
      valid: true,
      errors: [],
      host: null,
      skipped: "no local host CLI found; set --host or SMOKE_HOST to run live",
      cases,
    };
    if (options.json) console.log(JSON.stringify(payload, null, 2));
    else {
      console.log(`Smoke matrix valid: ${cases.length} prompts across ${new Set(cases.map((c) => c.skill)).size} skills.`);
      console.log("No local host CLI found; offline validation only. Use --host <name> to run live.");
    }
    return;
  }

  const results = runLive(cases, host, options.timeoutMs);
  const summary = summarizeResults(results);
  const payload = {
    mode: "run",
    offline: false,
    valid: true,
    errors: [],
    host: { name: host.name, args: host.args },
    cases,
    results,
    summary,
  };
  if (options.json) console.log(JSON.stringify(payload, null, 2));
  else {
    for (const result of results) {
      console.log(`${result.pass ? "PASS" : "FAIL"} ${result.id} (${result.outcome}): ${result.reason}`);
    }
    console.log(
      `Summary: ${summary.passed}/${summary.total} passed (missed ${summary.missed}, errors ${summary.errors}, timeouts ${summary.timeouts}).`,
    );
  }
  if (summary.passed !== summary.total) process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
