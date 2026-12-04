// node audit.mjs <outDir> : which files each run actually opened, and which skills it invoked.
import fs from "node:fs";
import path from "node:path";

const out = path.resolve(process.argv[2]);
const key = JSON.parse(fs.readFileSync(path.join(out, "key.json"), "utf8"));
const SHELL_PATHS = /[\w./-]*(?:AGENTS|CLAUDE|SKILL|GEMINI)\.md|[\w./-]*(?:\.agents|\.claude)\/skills\/[\w./-]*|docs\/[\w./-]*\.md/g;
const norm = (p) => p.replace(/^.*\/work\/[^/]+\//, "");

const audit = {};
for (const job of key) {
  const lines = fs.readFileSync(path.join(out, "transcripts", `${job.id}.jsonl`), "utf8").split("\n").filter(Boolean);
  const opened = new Set();
  const skills = new Set();
  let toolCalls = 0;
  let cost = 0;
  for (const line of lines) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "result") cost = event.total_cost_usd ?? 0;
    for (const block of event.message?.content ?? []) {
      if (block.type !== "tool_use") continue;
      toolCalls++;
      const input = block.input ?? {};
      if (block.name === "Skill") skills.add(input.skill);
      if (["Read", "Grep", "Glob"].includes(block.name)) {
        for (const value of [input.file_path, input.path, input.pattern]) {
          if (typeof value === "string") opened.add(value);
        }
      }
      // Only shell commands that read; a heredoc written into a new file is not an open.
      if (block.name === "Bash" && /\b(cat|sed|head|tail|rg|grep|less)\b/.test(input.command ?? "") && !/<<|>\s*\S/.test(input.command)) {
        for (const match of input.command.matchAll(SHELL_PATHS)) opened.add(match[0]);
      }
    }
  }
  const files = [...opened].map(norm);
  audit[job.id] = {
    toolCalls,
    cost,
    skillsInvoked: [...skills],
    skillFilesOpened: files.filter((f) => /\.(agents|claude)\/skills\//.test(f)),
    docsOpened: files.filter((f) => /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$|^docs\/.*\.md$/.test(f)),
  };
}
fs.writeFileSync(path.join(out, "audit.json"), JSON.stringify(audit, null, 2));
console.log(`audited ${key.length} transcripts`);
