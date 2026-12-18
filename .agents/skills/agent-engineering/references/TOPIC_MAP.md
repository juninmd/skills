# agent-engineering Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| `agent-development.md` | Writing or reviewing an agent's system prompt, tool-calling contract, or context/HITL architecture before it ships; deciding whether to add a tool; prompt-cache ordering and cache-hit monitoring |
| `context-engineering.md` | Context window is filling up, a compaction is looming, instruction layers for Claude 4.x, or deciding what to prune, summarize, or persist to disk |
| `context-hygiene.md` | Logs, transcripts, issue or PR bodies, web pages, or tool/MCP output are entering the context: quarantine external evidence, keep prompt-injection boundaries, verify claims before acting |
| `real-world-cases.md` | Diagnosing a live agent-loop failure — tool schema drift, prompt injection, memory/context bugs, runaway retry cost, or eval design |
| `tool-guards-and-hooks.md` | Deterministic tool interceptors, pre/post execution hooks, secret scrubbers, token truncation, and circuit breakers |
