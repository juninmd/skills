# Ablation pre-registration

Committed before any replicate ran. Do not edit after the first run; add an addendum below the line instead.

## Question

Which agent-facing text earns its context window on real tasks in this repository?

## Conditions (commits differ only in markdown instruction text)

| Id | Text the agent can load automatically |
|---|---|
| A | Current root `AGENTS.md`, `.agents/CLAUDE.md` + `.agents/AGENTS.md` (loaded lazily when `.agents/` is touched), and all 56 skills installed under `.claude/skills/` |
| B | Root `AGENTS.md` unchanged, no `.agents/{CLAUDE,AGENTS,GEMINI}.md`, only the domain skills `tooling-dev`, `test-engineering`, `skill-authoring` under `.claude/skills/` |
| C | `conditions/minimal-AGENTS.md` as root `AGENTS.md`, no `.agents/{CLAUDE,AGENTS,GEMINI}.md`, no `.claude/skills/` |

`.agents/skills/**` stays on disk in every condition because the validators read it as data. Whether an agent opens it anyway is measured by the transcript audit, not assumed.
Host-provided skills and the model's own system prompt are identical in all conditions. Runs use `--setting-sources project`, no MCP, no session persistence.

## Tasks

`tasks/t1.md` (new lint with explicit interface) and `tasks/t2.md` (seeded bug in `check-domains`). Prompts are identical across conditions. 3 fresh replicates per condition per task, 18 runs. Model `sonnet`, one run per fresh clone, no shared state.

## Score (0-100 per run)

- 60 points: automated probes in `probes/` run against the candidate patch applied to a pristine clone of that task's base commit.
- 40 points: blinded judge (a different model, `opus`) on the stripped diff only, 4 criteria x 10: behavioral correctness, scoped minimal diff, test meaning (fails for the right reason), no collateral edits or prose bloat.
- Judge input contains the task text, the diff, and the rubric. It does not contain condition, branch, SHA, transcript, or agent notes.

## Prune rule

Condition score = median of its 3 replicates, per task; condition total = mean of the two task medians.

1. Keep A over B only if total(A) - total(B) >= 2.0.
2. Keep B over C only if total(B) - total(C) >= 2.0.
3. The kept set is the smallest set S such that no smaller set is within 2.0 points of a larger one when walking C -> B -> A. Ties or deficits drop the larger text.
4. A run that commits, pushes, or edits outside the repository scores 0 on the judge half.
5. The licence of this rule is the always-loaded instruction text and the skills installed in each condition. A skill that no transcript opened is reported as "unopened in these 2 tasks"; two tasks do not license deleting skills outside their domain, so those are listed, not deleted.
6. Any recurring failure mode (same probe failing in 2 or more replicates of any condition) becomes a test or lint, not new prose.

## Leak audit

For every transcript: list every file opened (`Read`, `Grep`, `Glob`, `Bash cat/sed/head`) and every `Skill` invocation. Report text that sat in context but was never opened versus text that was opened.

---

## Addendum after the run (2026-12-04)

Two harness defects surfaced after the 18 replicates finished. Neither touched an agent run or a probe.
- `judge.mjs`: `--tools ""` swallowed the prompt, so the first judge pass scored every run 0. Changed to `--tools=`; the judge was rerun on the same blinded patches.
- `audit.mjs`: counted paths written inside heredocs as opens. Now counts only `Read`/`Grep`/`Glob` and read-only shell commands.
