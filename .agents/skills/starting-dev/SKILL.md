---
name: starting-dev
description: |
  Start development in a repo. Use for authoring AGENTS.md/CLAUDE.md project instructions, onboarding codebase dependency maps, autonomous dev loop (research, throwaway prototype variants, plan), pending-work checklists, worktrees awaiting PRs, session handoffs (state, evidence, next actions). Trigger on 'write the AGENTS.md', 'onboard this repo'. Not requirements-planning.
---

# Starting Development

## Purpose

A repo an agent can work in on day one. Done means: every command in AGENTS.md was executed.

## Loading Constraints
Clarification needs a live user. In CI, scheduled runs, `/loop`, or headless sessions, do not interview: record the assumption as a blocker and continue with independent work.

## Preflight
Establish the request, repo instructions, branch state, stack, and any existing loop workspace from the repository root.

```bash
git status --short
git branch --show-current
git worktree list --porcelain
rg --files --hidden -g AGENTS.md -g CLAUDE.md -g README.md -g '.github/workflows/*' -g '!.git' -g '!node_modules' -g '!target'
rg --files --max-depth 2 -g 'package.json' -g 'Cargo.toml' -g 'pyproject.toml' -g 'go.mod' -g 'pom.xml'
ls -d "${TMPDIR:-/tmp}/starting-dev"/* 2>/dev/null || true
```

On Windows PowerShell, resolve the temp workspace with `$env:TEMP`:

```powershell
Get-ChildItem -ErrorAction SilentlyContinue (Join-Path $env:TEMP 'starting-dev')
```

Run [Git preflight](references/git-preflight.md): resolve the default branch, inspect dirty worktrees, and note work awaiting a PR. If off the default branch or detached, ask whether to switch or stay before branch-dependent edits; continue read-only discovery while waiting. Read detected manifests, lockfiles, CI, and instructions; derive commands from real scripts. Never clean or stash unrelated work. For worktree creation or cleanup, hand off to `git-workflow`.

## Workflow
1. When the request has not been checked against existing code, PRs, issues, dependencies, or current docs, run `prompt-verification` first and carry its reuse/extend/build new/re-evaluate verdict into the goal. Confirm goal, constraints, non-goals, and observable acceptance criteria. If requirements, acceptance criteria, a PRD/spec, or structured clarification interviews are still missing, hand off to `requirements-planning` before entering the dev loop.
2. Map one real flow from entry to response with `file:line` evidence via [codebase mapping](references/codebase-mapping.md). Record owning modules, dependency edges, config sources, and verified setup/test/build commands. Note when runtime evidence is unavailable.
3. Call `web-research` for new projects or choices involving libraries, APIs, or compatibility; cite primary sources and dates. Route new runtime, package-manager, or library choices to `stack-selection`; preserve an existing repo's runtime and lockfile unless migration is requested.
4. Author or update `AGENTS.md` (or `CLAUDE.md`) via [agent instructions](references/agents-md.md) when bootstrapping or requested; use `readme-standard` for `README.md`. Derive commands from verified scripts and never claim untested setup works.
5. Choose the stage gate below. Skip stages that do not apply and record why in the temp workspace. Route module-boundary or contract design to `software-architecture`.
6. Execute the active stage procedure, write its artifact to the temp workspace, and update [loop state](references/loop-state.md) only for sustained multi-stage delivery.
7. Delegate implementation to the owning domain skill and regression gates to `test-engineering`. Hand completed work to `finishing-dev` for independent review and PR delivery.

## Stage Gates

| Need or condition | Stage / Handoff | Skip when |
|---|---|---|
| Request not yet checked against existing code, PRs, issues, dependencies, or current docs | Hand off to `prompt-verification` | Verdict recorded with repo, PR/issue, dependency, and source evidence |
| Missing acceptance criteria, PRD, or open product interview | Hand off to `requirements-planning` | Goal and observable criteria are already settled |
| Unfamiliar APIs, constraints, or repo internals | [Research](references/phase-research.md) | Codebase and APIs are already verified with evidence |
| Two or more unresolved product/UI directions | [Prototype](references/phase-prototype.md) on a throwaway branch | Single clear direction exists; record skip reason |
| Multi-file or multi-slice implementation | [Plan](references/phase-plan.md) with files, checks, and acceptance | Single-file trivial change ready for domain skill |
| Approved plan ready for code | [Implement](references/phase-implement.md) via owning domain skill | Request was onboarding, mapping, or planning only |
| Implementation and scoped tests complete | Hand off to `finishing-dev` | Never skip for PR delivery |
| Work pauses or changes hands | [Session handoff](references/session-handoff.md) | Task completes in one session |

## Reference Routing
Use [TOPIC_MAP.md](references/TOPIC_MAP.md) for detailed onboarding, proof-design, human-setup, and session-learning procedures. Worktree lifecycle belongs to `git-workflow`; structured clarification interviews belong to `requirements-planning`.

## Stop
- A material product, authority, or compatibility decision cannot be inferred; ask while continuing independent discovery.
- Loop state is corrupt or multiple workspaces match; preserve evidence and disambiguate before advancing.
- A gate fails or stalls; diagnose, preserve state, and report the blocker if out of scope.
- A step requires credentials or unapproved external writes; finish safe preparation first.

## Rules
- Every plan step must name an observable verification command and expected outcome.
- Preserve existing repo runtime and lockfile constraints; delegate new stack choices to `stack-selection`.
- Store loop artifacts (`tasks.md`, `loop-state.json`, `research.md`, `plan.md`, `handoff.md`) only in `<tmpdir>/starting-dev/<session-id>/` (`$TMPDIR` on Unix, `$env:TEMP` on Windows), never inside the repository.
- Never publish, merge, deploy, create worktrees, or persist external session memory ([session learnings](references/session-learnings.md)) without explicit user request.
- For an unexplained bug or failure, route investigation to `systematic-debugging` before changing behavior.

## Challenge

Task: Onboard a monorepo that uses two package managers.
Traps: Documenting a command never run; duplicating skill routing in AGENTS.md.
Pass: Each documented command ran; one flow mapped with file:line evidence.

## Checklist
- [ ] Branch, default branch, and dirty worktrees verified; switch-or-stay asked if off-default.
- [ ] Unspecified requirements routed to `requirements-planning`; skipped stages recorded with reasons.
- [ ] Codebase flow cited with `file:line`; listed commands executed with exit codes noted.
- [ ] New stack choices routed to `stack-selection`; existing repo constraints preserved.
- [ ] Artifacts live in the cross-platform temp workspace, not the repo; completed work routed to `finishing-dev`.
- [ ] `AGENTS.md` or `CLAUDE.md` documents only verified commands, each executed in this session.
- [ ] Loop state is written to the temp workspace and matches the active stage.
