
# Agents Md

## Preflight
```bash
cat package.json | jq '.scripts'                  # the real script names
rg -n 'run:' .github/workflows/*.yml | head -20   # what CI actually executes
ls AGENTS.md CLAUDE.md .cursorrules .github/copilot-instructions.md 2>/dev/null
ls pnpm-workspace.yaml turbo.json nx.json 2>/dev/null
```

If several context files already exist, reconcile before writing — never write a fourth.

## Workflow
1. Analyze the repository before writing a word: languages, package manager, lockfile, workspace tooling, submodules, CI config, and any context file that already exists.
2. Extract the **real** commands from package scripts, task runners, and CI. Record setup, build, test, lint, and format verbatim.
3. Ask about the gotchas files cannot reveal — the service that must run first, the env var with no default, the test that only passes on a VPN.
4. Write the root file to the six sections below.
5. Replace every style paragraph with a 5–10 line snippet taken from real code in this repository.
6. Convert soft guidance into negative constraints naming exact paths, types, or commands.
7. Monorepo: keep the root a map; push package detail into nested files that add or override.
8. Reconcile before overwriting when `CLAUDE.md`, `.cursorrules`, or `.github/copilot-instructions.md` diverge.

## Detect, Never Invent

```bash
cat package.json | jq '.scripts'                  # the real script names
rg -n 'run:|^\t[a-z]' Makefile justfile 2>/dev/null
rg -n 'run:' .github/workflows/*.yml | head -30   # what CI actually executes
ls pnpm-lock.yaml package-lock.json yarn.lock uv.lock poetry.lock 2>/dev/null
```

A command not in scripts, task runner, or CI stays out. An invented command is worse than a missing one: the agent runs it, it fails, and everything after that is recovery.

## The Six Sections

| Section | Contains | Failure mode if vague |
|---|---|---|
| Persona / priorities | How to weigh security vs speed here | Agent optimizes for the wrong axis |
| Tech stack | Languages, frameworks, versions, package manager | Agent installs the wrong thing |
| Critical commands | setup, build, test, lint, format — verbatim, in backticks | Agent guesses and fails |
| Project structure | Where things live, and what each area owns | Code lands in the junk drawer |
| Rules and boundaries | What must never happen, by path | Agent edits generated code |
| Code style | Snippets from this repo, not adjectives | Style drifts every session |

## Negative Constraints Beat Advice

Universal invariants and the rule that project policy may only tighten them are defined in `security-ops`'s [layered guardrails](../../security-ops/references/layered-guardrails.md). Never write a project rule that relaxes them.

| Weak | Strong |
|---|---|
| "Be careful with generated code" | "Don't edit `src/api/generated/**`; `pnpm codegen` overwrites it — regenerate instead" |
| "Follow our error conventions" | "Throw `AppError` subclasses only; never a bare `Error`" |
| "Keep tests fast" | "No test may hit the network; use the fixtures in `test/fixtures/`" |
| "Use the right package manager" | "pnpm only. `npm install` corrupts the workspace links" |

## Reconciling Existing Context Files
When several exist and disagree, say which rule wins and which is discarded, confirm, then point the other tools at the reconciled file — never duplicate content. A Windows symlink needs developer mode or elevation; when it fails, write a one-line pointer file instead.

## Stop
- A command you want to document is not in scripts, the task runner, or CI. It stays out; an invented command is worse than a missing one.
- Existing context files disagree and the user has not said which wins. Stop and ask before overwriting either.

## Rules
- Cap each file near 150–200 lines. Past that agents skim and drop rules; cut common knowledge first.
- Commands appear early and in backticks, ready to copy-paste and verify.
- Skip what a competent engineer already knows about the framework. Keep the decisions that are specific to *this* repository.
- One source of truth: pointer files reference it, nested files inherit the root. Restating either wastes budget and breeds drift.
- Re-verify documented commands whenever package scripts or CI change. A stale command is worse than a missing one.
- Recurring lessons reach this file through [session-learnings procedure](session-learnings.md); hold its promoted rules to the same budget as the rest. Human-facing documentation belongs to `documentation`.
- Claude Code reads AGENTS.md directly only from v2.1.277 (some sessions from v2.1.281), and only when no CLAUDE.md, .claude/CLAUDE.md, or CLAUDE.local.md exists in the working directory or above. If one exists, import AGENTS.md from it: `@AGENTS.md` as the first line of a root CLAUDE.md, `@../AGENTS.md` in .claude/CLAUDE.md, because imports resolve relative to the importing file. Put Claude-only rules below the import; otherwise the new file is silently skipped.

## Checklist
- [ ] New or changed commands extracted from scripts, task runner, or CI — and executed when their prerequisites permit.
- [ ] Root file under 200 lines, covering all six sections.
- [ ] Style expressed as snippets from this repository, not adjectives.
- [ ] At least one negative constraint naming a concrete path or API.
- [ ] Each workspace package or submodule covered by the root map or its own nested file.
- [ ] Other tool configs are pointers, not copies; divergences reconciled explicitly.
