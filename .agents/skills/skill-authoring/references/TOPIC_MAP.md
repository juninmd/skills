# skill-authoring Reference Map

Read only the files needed for the current task.

| Reference | Open when |
|---|---|
| `automation-candidates.md` | Deciding whether a recurring task needs any agent asset at all, and the lightest form (CLAUDE.md line, hook, script, command, skill) that does the job: [automation-candidates](automation-candidates.md) |
| `skill-audit.md` | Auditing AGENTS.md, skills, and rules end to end: SkillEvaluator Tier 1 regression, spec compliance, prose ablation, evals, budgets, routing, and done criteria: [skill-audit](skill-audit.md) |
| `prose-audit.md` | Auditing AGENTS.md, skills, rules, and specs claim by claim; replacing enforceable prose with checks and running a three-arm blinded ablation before keeping the rest: [prose-audit](prose-audit.md) |
| `skill-compliance.md` | A skill routes correctly but agents still skip its steps: measure step compliance at supportive, neutral and competing prompt strictness from tool-call traces, and decide hook versus gotcha: [skill-compliance](skill-compliance.md) |
| `skill-creator.md` | Writing the skill itself: naming its trigger, deduplicating against siblings, fitting the house body structure and budgets: [skill-creator](skill-creator.md) |
| `skill-patterns.md` | Shaping or splitting a skill: gotchas, the nine categories, scripts and persistent data, first-run config, skill-scoped guards, Claude 4.x context rules: [skill-patterns](skill-patterns.md) |
| `skill-evals.md` | Proving a skill helps or gets selected beyond lexical evals: a with/without behavioral trial in subagents with blind grading, or a held-out trigger eval (train/test split, near-miss negatives, several runs per query) before changing a description: [skill-evals](skill-evals.md) |
| `lesson-mining.md` | After a long session: deciding which lessons change a skill, a check, or nothing, with an approval gate: [lesson-mining](lesson-mining.md) |
