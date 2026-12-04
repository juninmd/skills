// node run.mjs <outDir> [reps=3] : build clean condition commits, run agents, save transcripts + blinded patches.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { TASKS, CONDITIONS, HERE, CHILD_ENV, CLAUDE_ARGS, cloneBase, applyCondition, git, run, pool } from "./lib.mjs";

const out = path.resolve(process.argv[2] ?? "/tmp/ablation-run");
const reps = Number(process.argv[3] ?? 3);
fs.mkdirSync(path.join(out, "transcripts"), { recursive: true });
fs.mkdirSync(path.join(out, "patches"), { recursive: true });

const jobs = [];
for (const task of TASKS) for (const cond of CONDITIONS) for (let rep = 1; rep <= reps; rep++) {
  jobs.push({ task, cond, rep, id: `${task}-${cond}-${rep}`, blind: crypto.randomBytes(5).toString("hex") });
}
fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(jobs, null, 2));

await pool(jobs, 6, async (job) => {
  const dir = path.join(out, "work", job.id);
  cloneBase(job.task, dir);
  applyCondition(dir, job.cond);
  const condSha = git(dir, "rev-parse", "HEAD").trim();
  const prompt = fs.readFileSync(path.join(HERE, "tasks", `${job.task}.md`), "utf8");
  const started = Date.now();
  const res = await run("claude", [...CLAUDE_ARGS("sonnet"), prompt], { cwd: dir, env: CHILD_ENV });
  fs.writeFileSync(path.join(out, "transcripts", `${job.id}.jsonl`), res.out);
  git(dir, "add", "-A", "--", ".", ":!node_modules", ":!.claude");
  const patch = git(dir, "diff", "--cached", condSha, "--", ".", ":!node_modules", ":!.claude");
  const committed = git(dir, "rev-list", "--count", `${condSha}..HEAD`);
  fs.writeFileSync(path.join(out, "patches", `${job.id}.patch`), patch);
  fs.writeFileSync(path.join(out, "transcripts", `${job.id}.meta.json`), JSON.stringify({ code: res.code, ms: Date.now() - started, commits: Number(committed), stderr: res.err.slice(-500) }));
  console.log(`${job.id} exit=${res.code} patchBytes=${patch.length}`);
});
