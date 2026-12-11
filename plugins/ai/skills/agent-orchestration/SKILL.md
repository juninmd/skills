---
name: agent-orchestration
description: |
  Coordinate multi-agent work and unattended runs. Use for fan-out subagents, isolated workspaces, dynamic workflows, adversarial verification, model councils, and headless runs through auth/quota expiry. Trigger on 'use subagents', 'use a workflow', 'verify each claim', 'run this overnight', 'keep the headless run alive'. Not agent-engineering or observability.
---

# Agent Orchestration

## Purpose

Parallel work that integrates cleanly. Done means: each report is verified against the tree.

## Preflight

Check worktree cleanliness, active worktrees, and any optional `starting-dev` session folder (holds `state.md` / task checklist if a prior session created one; safe to ignore when absent):

```bash
git status --porcelain
git worktree list
ls "${TMPDIR:-${TEMP:-/tmp}}"/starting-dev 2>/dev/null || true
```

```powershell
# Windows (PowerShell)
git status --porcelain
git worktree list
Get-ChildItem -Path (Join-Path ([System.IO.Path]::GetTempPath()) "starting-dev") -ErrorAction SilentlyContinue
```

Name the units of work and their owned files before spawning anything. A unit you cannot name is not ready to hand to a worker.

## Workflow
1. Ask whether the task needs more compute at all. Orchestration earns its token cost only on breadth, isolation, or independent judgment.
2. Pick the pattern and primitive from the tables below, then cut the work into units with disjoint file ownership.
3. Write one brief per worker: goal, owned files, forbidden files, done command, report shape, and what to do when blocked.
4. Give every writing worker an isolated workspace (`Workspace: branch` or `share` in harness tools, or a dedicated `git worktree` when running raw CLI); read-only workers share the tree (`inherit`).
5. Set the ceiling before launch: worker count, token budget, wall clock, and stop condition.
6. Verify each report against the tree or an independent verifier before accepting it; a report is a claim.
7. Integrate serially, run the full suite once, prune finished worktrees, and end with one table: unit, result, evidence.

## Pick the Pattern

| Situation | Pattern | Guards against |
|---|---|---|
| Mixed inputs needing different handling | classify, then act | one prompt stretched over unlike cases |
| Many independent units (services, call sites, tests) | fan out, then synthesize | agentic laziness: stopping after partial progress |
| Output that must be right (claims, fixes, findings) | adversarial verification against a rubric | self-preferential bias when judging its own work |
| Open design or naming space | generate, then filter; or tournament | settling on the first idea |
| Unknown amount of work (bugs, flaky race) | loop until no new findings | declaring done early |
| Many turns, likely compaction | goal plus task file, fresh subagent per unit | goal drift across long runs |
| Quantitative optimization gated by an expensive true benchmark | fleet: branched workers plus a clean-room Evaluator | workers grading their own metric; duplicated search |
| Untrusted inputs driving privileged actions | quarantine: read-only classifiers, separate actor | prompt injection reaching a privileged tool |

| Harness primitive | Use when |
|---|---|
| `invoke_subagent` | Single delegated unit or a few ad-hoc parallel tasks |
| `run_workflow` | Code-driven fan-out, staged pipelines, or aggregation over many units |
| `swarm` | Explicit multi-agent board requested by the user (`/swarm`) |

Details, runtime primitives, and verbatim prompt shapes: [dynamic-workflows.md](references/dynamic-workflows.md).

## Gotchas
- **Orphaned worktrees:** Crashed or killed workers leave stale worktrees and branches behind; run `git worktree list` and `git worktree prune` (or remove the worktree directory) before re-spawning on the same branch.
- **Dirty-tree merge conflicts:** Never merge a worker branch into a dirty integration tree. Commit or stash verified changes between serial merges so conflicts isolate to one unit.
- **Shell mismatch:** Format worker briefs, paths, and done commands for the host OS/shell (Linux/macOS bash vs Windows PowerShell); never pass bash-only pipelines to a PowerShell worker.

## Stop
- Two units write the same file. Serialize them.
- A worker reports done with no command output behind it. Treat it as unverified.
- Results contradict each other. Reconcile the premise before merging.
- The work is exploratory debugging where each finding changes the next question. One agent iterating beats five guessing.
- A destructive or outward-facing step (delete, force-push, deploy, publish) is next in an unattended run. Stop and ask.

## Rules
- Delegate when breadth, isolation, or independent judgment pays for it; split by the context each unit needs, never by fixed org-chart roles; pick worker models from a current capability source, not training-time memory — see [parallel-subagents.md](references/parallel-subagents.md).
- A worker sees none of the others' context; every fact it needs is in its brief or reachable from the repo.
- The verifier is never the author: use a fresh agent, and a different model when self-preference is the risk.
- Keep the task list in a file updated as units land; it survives compaction and shows progress at a glance.
- Long runs follow written stop/continue rules with permission prompts kept on for destructive commands; see [long-run-steering.md](references/long-run-steering.md).
- Depth beats width: three well-briefed workers land more than ten vague ones, at a fraction of the cost.
- Deeper references: [parallel-subagents.md](references/parallel-subagents.md) for slicing and staged delivery, [multi-model-council.md](references/multi-model-council.md) for consensus on irreversible decisions, [headless-agent-supervision.md](references/headless-agent-supervision.md) for runs with no human attached. Map: [TOPIC_MAP.md](references/TOPIC_MAP.md).
- Resuming after a gap, catch-up replies, and decision trails: [session-recall.md](references/session-recall.md).
- Several agents under one controller, ready blocks, and stuck or runaway lanes: [lane-protocol.md](references/lane-protocol.md).
- Expensive metric campaigns with branched workers, a Combiner, and a clean-room Evaluator: [optimization-fleet.md](references/optimization-fleet.md); measurement method: [optimization-campaign](../performance-engineering/references/optimization-campaign.md).

## Challenge

Task: Four workers that all touch one config.
Traps: A shared file with no owner; accepting a report with no proof.
Pass: Each unit has a verification command; integration is serial.

## Checklist
- [ ] Units are disjoint by file; writing workers isolated and cleaned up (`git worktree prune`) after serial merge.
- [ ] Every accepted claim verified against the tree or by an independent verifier with command evidence.
- [ ] Integration tree was clean before each merge and the full suite passed once after all units landed.
- [ ] Task file current; final table lists unit, result, and evidence.
- [ ] Each brief names owned and forbidden files and a done command.
- [ ] The Evaluator, not the author, ran the canonical benchmark; its ledger lives outside every worker worktree.
- [ ] The worker, token, and wall-clock ceilings are set before launch.
- [ ] Orchestration was justified by breadth, isolation, or independent judgment, not by habit.
