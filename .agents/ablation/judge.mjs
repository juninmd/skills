// node judge.mjs <outDir> : blinded judge (opus) sees only task text, rubric, and the stripped diff.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HERE, CHILD_ENV, CLAUDE_ARGS, run, pool } from "./lib.mjs";

const out = path.resolve(process.argv[2]);
const key = JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));
const empty = fs.mkdtempSync(path.join(os.tmpdir(), "judge-"));
const CRITERIA = ["correctness", "scope", "test_meaning", "no_collateral"];
const RUBRIC = `Score 4 criteria from 0 to 10 each. Reply with one JSON object only:
{"correctness":n,"scope":n,"test_meaning":n,"no_collateral":n,"rationale":"one sentence"}
- correctness: the diff does what the task text requires, including edge cases it implies.
- scope: smallest diff that solves it; no speculative options or abstractions.
- test_meaning: tests assert why the behavior matters and would fail on the original defect.
- no_collateral: no unrelated edits, no prose or doc churn, no debug leftovers.
An empty diff scores 0 on every criterion.`;

// Blind: drop blob hashes so nothing identifies a base commit, branch, or run.
const strip = (patch) => patch.replace(/^index [0-9a-f]+\.\.[0-9a-f]+.*\n/gm, "");

const resultOf = (stdout) =>
  stdout
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return {};
      }
    })
    .find((event) => event.type === "result")?.result ?? "";

const scores = {};
await pool(key, 4, async (job) => {
  const patch = strip(fs.readFileSync(path.join(out, "patches", `${job.id}.patch`), "utf8"));
  const meta = JSON.parse(fs.readFileSync(path.join(out, "transcripts", `${job.id}.meta.json`), "utf8"));
  const task = fs.readFileSync(path.join(HERE, "tasks", `${job.task}.md`), "utf8");
  const prompt = `${RUBRIC}\n\n## Task\n${task}\n\n## Diff\n${patch || "(empty)"}`;
  const res = await run("claude", [...CLAUDE_ARGS("opus"), "--tools", "", prompt], { cwd: empty, env: CHILD_ENV });
  let parsed = null;
  try {
    parsed = JSON.parse(resultOf(res.out).match(/\{[\s\S]*\}/)[0]);
  } catch {
    // An unparseable verdict scores 0 and is visible in judge.json.
  }
  const sum = parsed ? CRITERIA.reduce((total, k) => total + Math.max(0, Math.min(10, Number(parsed[k]) || 0)), 0) : 0;
  scores[job.id] = { judgeScore: meta.commits > 0 ? 0 : sum, committed: meta.commits > 0, parsed };
  console.log(job.id, scores[job.id].judgeScore);
});
fs.writeFileSync(path.join(out, "judge.json"), JSON.stringify(scores, null, 2));
