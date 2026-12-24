# Trigger Health

Runbook for one symptom: a skill is installed, but the host did not activate it. Work through the layers in order; each layer is cheaper to verify than the next.

## Triage Order

| Layer | Quick check | Fix or handoff |
|---|---|---|
| 1. Installation | `node .agents/tools/install.mjs --check` | Link or install the skill in the client; keep one install method per client |
| 2. Client discovery | `SKILL.md` exists, frontmatter `name` equals the folder, skill appears in the client's skill list | Repair the manifest, refresh the plugin cache, or restart the client |
| 3. Instruction bootstrap | Linked instruction file points at the repository; no stale copy or duplicate skill list | Re-run the installer and keep instructions about behavior, not skill names |
| 4. Prompt routing | `pnpm run evals:check` and the smoke matrix explicit/implicit cases | Add the user's vocabulary to the description; tighten overlap with sibling skills |
| 5. Context pressure | Post-compaction re-entry case still misses | Persist goal, decisions, paths, and next step outside the conversation; use a concrete re-entry prompt |
| 6. False positives | The wrong sibling skill wins an implicit prompt | Narrow the description boundary and add a negative eval case with the expected owner |

## Verify Installation and Discovery

```bash
node .agents/tools/install.mjs --check
node .agents/tools/install.mjs --dry-run
```

- Confirm the skill directory is linked under the client's skills path, or that the installed plugin contains it. A plugin install and repository skill links together load the same skill twice; keep one.
- Check frontmatter: `name` must match the folder name and the description must describe the task and its trigger words in the user's language.
- Refresh the client after edits. Installed plugin caches update on their own refresh path; symlink installs see edits immediately but the client must still reload.
- Session started before installing? Open a new session; the catalog was captured at session start.

## Check Instruction Bootstrap

- Verify the client's global instruction file points at `.agents/AGENTS.md` (or the equivalent client file) and is not an old copy. `install.mjs --check` reports missing or conflicting links.
- Instructions should state repository behavior and validation, not repeat a skill routing table; skills route from their own descriptions.
- If the client skipped the instruction file, the skill list may still work while project rules and validation habits are missing. Re-link, reload, and verify with an explicit invocation first.

## Diagnose Routing and Descriptions

```bash
pnpm run evals:check
node .agents/tools/smoke-host.mjs --list
node .agents/tools/smoke-host.mjs --dry-run
node .agents/tools/smoke-host.mjs --dry-run --json
```

`pnpm run evals:check` is the offline lexical gate: it scores every declared positive and negative prompt against the tier-1 catalog, fails when rank-1 coverage drops below 95%, and reports description collisions and fragile wins. Use it to tune descriptions and negative boundaries.

`pnpm run evals:audit` checks the eval files against each other before any prompt is scored: every negative must name the owning sibling, a prompt cannot be positive for two skills, and no boundary may contradict a positive claim elsewhere in the corpus. `--json` prints the same result for tooling.

To inspect one prompt, run the routing explainer with the same scorer:

```bash
pnpm run skills:explain -- "the CI checks keep failing on this pull request"
pnpm run skills:explain -- --top 5 --json "deduplicate alerts after the bot restarts"
```

It prints the per-term contribution to each top skill, the margin over the runner-up, and any query tokens absent from every description, which points at the exact vocabulary gap to close.

To review one skill end to end, run the scorecard with the same scorer:

```bash
pnpm run skills:scorecard -- code-review
pnpm run skills:scorecard -- --neighbors 5 --json finishing-dev
```

It lists each positive prompt's rank and margin, each negative boundary's actual winner, and the nearest descriptions by similarity, which surfaces a collision before a merge or a boundary miss after an edit.

To verify cross-skill routing boundaries, run the handoff graph with the same catalog:

```bash
pnpm run skills:handoffs -- --check
pnpm run skills:handoffs -- --mermaid
```

It extracts every "hand off to `<skill>`"/"route to `<skill>`" statement from `SKILL.md`, fails on targets that do not exist, were retired, or point back at the source skill, and prints mutual pairs plus a Mermaid graph for review.

`smoke-host.mjs` checks the runtime path for a small core matrix:

| Mode | Prompt shape | What it proves |
|---|---|---|
| `explicit` | `/skill-name <task>` | The host can load the installed skill when named directly |
| `implicit` | Natural task without the skill name | The description wins routing in a real session |
| `post-compaction` | Summary-style continuation after context loss | The skill still activates and resumes with durable context |

Offline modes validate the matrix and `SKILL.md` existence deterministically, without network access or an external CLI. To run the matrix against a local host:

```bash
node .agents/tools/smoke-host.mjs --host claude --json
node .agents/tools/smoke-host.mjs --host codex --json
```

Auto-detection tries available local host CLIs in order (`claude`, `codex`, `opencode`, `agy`). Override adapter arguments with `--host-arg <arg>` (repeat per argument; `{prompt}` marks the prompt position) and `--timeout <ms>` when a host uses different non-interactive flags.

The smoke prompt append asks the host to end with `SKILL: <name>` or `SKILL: none`. Results are classified from that marker, or from an explicit slash invocation when no marker is present:

- `pass`: expected skill marker or explicit invocation found and host exited cleanly.
- `miss`: `SKILL: none`, a different skill marker, or no activation signal.
- `error` / `timeout`: non-zero exit, spawn failure, or timeout.

## Context Pressure and Compaction

- A long session that compacted may retain the goal but drop the skill list, earlier tool output, or file paths. The post-compaction prompts reproduce that path.
- Keep a durable state file outside the repository with the goal, decisions and reasons, touched paths, and next concrete step. Point the re-entry prompt at it instead of asking the host to remember.
- Do not paste whole logs or large diffs to recover context; summarize volatile output and preserve exact paths, errors, and decisions.
- Re-run the `post-compaction` matrix case after changing a skill description or pruning an instruction layer.

## False Positives and Description Overlap

- When a sibling wins, run `pnpm run evals:check` and read the collision/warning lines. Widen the description with terms users actually type, then narrow its boundary with the existing `Not ...` sibling list.
- Add a negative prompt naming the sibling that should win; a boundary recorded in an eval stays checked when descriptions change.
- An explicit slash pass does not prove implicit routing works. Run both cases and treat a failing implicit prompt as a description or context problem.

## Fix Loop and Record

1. Identify the failing layer from the table above.
2. Apply the smallest fix in that layer.
3. Re-run `pnpm run evals:check` and the matching smoke case.
4. Run `pnpm run validate` when skill files, descriptions, or generated plugin output changed.
5. Record the case id, mode, host, observed `SKILL:` marker, and the layer fixed in the review or incident note.

Stop when all explicit, implicit, and post-compaction cases pass and `pnpm run evals:check` is green.
