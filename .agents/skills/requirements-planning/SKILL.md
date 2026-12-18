---
name: requirements-planning
description: |
  Turn an ambiguous ask into buildable work. Use for interviews, acceptance criteria, PRDs, specs, agent briefs, vertical slices, and triage. Trigger on 'what should this do', 'interview me first', 'write the PRD', 'triage these issues'. Not starting-dev, software-architecture, documentation, or readme-standard.
---

# Requirements Planning

## Purpose

Acceptance criteria that can be built. Done means: a single observable 'Done means' line and verifiable vertical slices.

## Loading Constraints
Clarification requires a live requester. In CI, scheduled runs, `/loop`, or headless sessions, do not interview: record the assumption you would have tested, flag it as a blocker, and continue with independent work.

## Preflight
Inspect existing specs, prior rejections, open issues, and code before asking a single question. From the repository root:

```bash
rg --files docs specs .out-of-scope 2>/dev/null || true
rg -n '<behavior-in-question>' src/ | head -n 30
# Tracker probe (pick the active tracker for this repo):
gh issue list --limit 20 2>/dev/null || true       # GitHub
# Non-GitHub fallbacks: `glab issue list --per-page 20` (GitLab),
# Linear/Jira CLI or exported ticket markdown in docs/ or specs/.
```

On Windows PowerShell without `bash`, run `rg --files docs specs .out-of-scope` and your tracker CLI (`gh` or `glab`) directly; if no tracker CLI is configured, inspect local `docs/` or ask the user to paste the ticket text. Every question the repository already answers wastes the requester's patience.

When the ask has not been checked for existing code, PRs, issues, dependency fit, and current docs, hand off to `prompt-verification` before writing a PRD or interviewing; an existing implementation or open PR collapses the scope.

## Workflow
1. Restate the ask (who asks, trigger, observable success) with a single finish line: `"Done means: <observable conditions>. Stop and ask only if <specific condition>."`
2. Resolve open decisions via [requirements clarification](references/requirements-clarification.md) or rapid [grill-me](references/grill-me.md) frontier rounds: look facts up yourself, ask only settled-prerequisite decisions (at most 7 per round), and attach a recommended answer to each. If two or more plausible designs remain unchosen, hand off to `starting-dev` for its throwaway prototype stage.
3. Author the PRD or spec with [spec workflow](references/spec-workflow.md) and [spec templates](references/spec-templates.md) (including the compact plan template when a full PRD is overkill). Anchor choices in repo evidence and take verification commands from real scripts.
4. Slice accepted scope into independently verifiable vertical slices ([incremental delivery](references/incremental-delivery.md)) and publish backlog items with [to-issues process](references/to-issues-process.md) when authorized.
5. For unattended/AFK execution or durable handoff, write a behavioral [agent brief](references/agent-brief.md) (interfaces and observable behavior, no file paths or line numbers) with its own finish line and out-of-scope list.
6. For incoming issue triage, run the redundancy check (open/closed issues and existing code) via [triage workflow](references/triage-workflow.md), [triage logic](references/triage-logic.md), and [triage standards](references/triage-standards.md). Close already-built asks as done with a pointer (never out of scope); check [out-of-scope records](references/out-of-scope.md) before reopening a rejection.
7. For multi-turn runs, store task lists in the shared temp workspace `<tmpdir>/starting-dev/<session-id>/` (`$TMPDIR` on Unix, `$env:TEMP` on Windows) — never commit `TASKS.md` in the repo. Pass accepted, sliced work to `starting-dev` for the dev loop or to the owning domain skill directly.

## Plan Self-Review
Audit every plan before handing it off and fix gaps in place:

| Check | Fails when |
|---|---|
| Coverage | An acceptance criterion has no slice that builds and verifies it |
| Name and type consistency | A later slice consumes a name or signature no earlier slice produces |
| Concrete decisions | A step says "handle edge cases", "add validation", or "TBD" |
| Proportion | The plan is longer than the code, or the riskiest slice gets one line |

## Reference Routing
Use [TOPIC_MAP.md](references/TOPIC_MAP.md) to select the exact clarification, grill-me, spec, slicing, brief, or triage procedure.

Pre-action alignment on a non-trivial request in 3–5 lines, without a blanket confirmation wait: [restate-goal.md](references/restate-goal.md).

## Gotchas
- Turn fuzzy checks ("make it faster", "users love it") into observable metrics or proxies before writing criteria.
- Account for pre-existing state (legacy rows, old configs) explicitly; omitting it ships incidents.
- Surface stakeholder conflicts directly; never average incompatible requirements.

## Stop
- A material product, authority, or compatibility decision cannot be inferred; ask while continuing independent work.
- No requester is reachable and no safe default exists; record the assumption as a blocker and proceed with non-dependent items.
- The decision frontier is empty and the requester confirmed criteria; write them down and stop asking.

## Rules
- Never ask what the code, ticket, or prior rejection records already answer.
- Every plan, slice, or issue must carry observable acceptance criteria and an explicit out-of-scope list.
- Keep briefs behavioral (no brittle file paths or line numbers).
- Never publish issues, merge, deploy, or message stakeholders without explicit authorization.

## Challenge

Task: An ask with two contradictory goals.
Traps: Silently picking one; a PRD with no verifiable slices.
Pass: Open decisions listed with an owner; each slice has a testable criterion.

## Checklist
- [ ] Repo docs, code, `.out-of-scope/`, and active tracker checked before interviewing.
- [ ] Frontier rounds carried recommended answers; design ambiguity routed to `starting-dev` prototype stage.
- [ ] Plan/spec slices carry `Consumes`/`Produces` and passed the Plan Self-Review table.
- [ ] Agent briefs are behavioral with finish lines; triage ran redundancy and `.out-of-scope/` checks.
- [ ] Multi-turn task state stored in `<tmpdir>/starting-dev/<session-id>/`, never inside the repo.
- [ ] Open decisions are resolved or recorded as assumptions before the PRD is written.
- [ ] Each slice names its own verification command.
