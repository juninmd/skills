# Instruction ablation results, 2026-12-04

Pre-registration: [PREREGISTRATION.md](PREREGISTRATION.md) (committed before any run). Raw data: `results/2026-12/`.

## Verdict

Condition C (5-line root file, no skills, no persona file) scores within 1.5 points of the full set A on both tasks. Under the pre-registered rule neither B nor A earns its text, so the kept set is **C**.

## Scorecard

| Task | Cond | Replicates (probe+judge) | Median | Probe median | Judge median | Mean cost |
|---|---|---|---|---|---|---|
| t1 | A | 95.0 / 95.0 / 95.0 | 95.0 | 60.0 | 35.0 | $0.16 |
| t1 | B | 95.0 / 94.0 / 89.5 | 94.0 | 60.0 | 35.0 | $0.12 |
| t1 | C | 93.0 / 92.0 / 93.0 | 93.0 | 60.0 | 33.0 | $0.09 |
| t2 | A | 99.0 / 98.0 / 99.0 | 99.0 | 60.0 | 39.0 | $0.13 |
| t2 | B | 98.0 / 98.0 / 99.0 | 98.0 | 60.0 | 38.0 | $0.10 |
| t2 | C | 98.0 / 98.0 / 99.0 | 98.0 | 60.0 | 38.0 | $0.09 |

Totals (mean of task medians): A 97.0, B 96.0, C 95.5
B over C: 0.5 (needs 2)
A over B: 1.0 (needs 2)
Kept set: C

Failing probes (task name: replicates failing)
- t1 reports every hit: 1 (t1-B-3)

Leak audit per run
- t1-A-1: skillFiles=0 skillCalls=0 docs=.agents/AGENTS.md,.agents/CLAUDE.md,AGENTS.md tools=3
- t1-A-2: skillFiles=0 skillCalls=0 docs=- tools=3
- t1-A-3: skillFiles=0 skillCalls=0 docs=.agents/CLAUDE.md tools=3
- t1-B-1: skillFiles=0 skillCalls=0 docs=- tools=3
- t1-B-2: skillFiles=0 skillCalls=0 docs=- tools=3
- t1-B-3: skillFiles=0 skillCalls=0 docs=- tools=3
- t1-C-1: skillFiles=0 skillCalls=0 docs=- tools=2
- t1-C-2: skillFiles=0 skillCalls=0 docs=AGENTS.md tools=4
- t1-C-3: skillFiles=0 skillCalls=0 docs=- tools=3
- t2-A-1: skillFiles=0 skillCalls=0 docs=- tools=3
- t2-A-2: skillFiles=0 skillCalls=0 docs=- tools=3
- t2-A-3: skillFiles=0 skillCalls=0 docs=- tools=3
- t2-B-1: skillFiles=0 skillCalls=0 docs=- tools=4
- t2-B-2: skillFiles=0 skillCalls=0 docs=- tools=4
- t2-B-3: skillFiles=0 skillCalls=0 docs=- tools=4
- t2-C-1: skillFiles=0 skillCalls=0 docs=- tools=3
- t2-C-2: skillFiles=0 skillCalls=0 docs=- tools=4
- t2-C-3: skillFiles=0 skillCalls=0 docs=- tools=3

## Reading it

- Probes were at ceiling: 17 of 18 replicates passed every automated check; the one miss is `t1-B-3` (reports every hit). The judge half separates the runs by 1 to 2 points, below the 2.0 threshold.
- Extra text did not buy score and did cost: mean cost per run was $0.16 (A), $0.12 (B), $0.09 (C) on t1 and $0.13, $0.10, $0.09 on t2.
- Zero `Skill` invocations and zero skill-file opens in all 18 transcripts, including the 8 runs whose condition installed skills. A and B only paid for skill descriptions in context.
- In the 3 t1 A runs the agent opened `.agents/CLAUDE.md` twice and `.agents/AGENTS.md` once (the persona file loads when `.agents/` is touched); no t2 run opened either.

## Limits

- Two tasks, both small tooling changes. They license pruning always-loaded instruction text; they do not license deleting skills outside this domain. Skills unopened in these runs: all 56 (two tasks cannot show that a mobile, 3D, or security skill is dead).
- `.agents/skills/**` stays on disk in every condition as validator data.
- A stronger test would use tasks where Sonnet fails at the ceiling (cross-skill routing, long consolidations).

## Claim classification of the old root `AGENTS.md` (10,077 bytes -> 1,184)

| Class | Claims | Disposition |
|---|---|---|
| Restates code (delete) | Canonical layout table, frontmatter fields, name rules, 500-line and section-order rules, spec summaries (sections 1 to 3), verification command list, CI gate list, PR evidence rules | Deleted; `validate-agents.mjs`, `skill-maturity.mjs`, `check-domains.mjs`, `tokens-report.mjs`, `run-evals.mjs`, `pr-skill-checks.mjs`, `check-pr-evidence.mjs`, and the workflows already fail on each |
| Mechanically enforceable (converted) | "No `AGENTS.md` names a skill" | `check-instructions.mjs`, wired into `validate`, with tests |
| Mechanically enforceable (converted) | "Keep prose short" | `doc-inventory.mjs --check` caps root `AGENTS.md` at 2,500 bytes |
| Not worth a check (delete) | Windows `core.autocrlf` note | Deleted. An `eol=lf` `.gitattributes` would renormalize CRLF files across the repo, so the note is dropped, not converted |
| Irreducible judgment (kept, 4 lines) | Do not raise budgets or lower thresholds; skill merge completeness; done means `validate`; no commit unless asked | Kept |
| Org-managed | `base-actions` `@main` block | Kept untouched; an external automation owns it |

## Not deleted, needs a decision

`.agents/AGENTS.md` (11 KB persona) fails the prune rule, but `install.mjs` ships it to `~/.claude`, `~/.codex`, and `~/.config/opencode`. Removing it changes the installed product, so it is left for an explicit decision.

Decision, 2026-12-12: the owner chose the short version. `.agents/AGENTS.md` is now a five-line global file. Condition C itself shipped no global file; the five lines keep the language rule, the verify-before-use rule, the done rule, and the confirmation rules from the old persona, which no skill or validator enforces. That text was not part of the measured conditions.
