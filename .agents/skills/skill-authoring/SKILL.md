---
name: skill-authoring
description: |
  Write, split, and tune agent skills and routing evals. Use for SKILL.md authoring, gotchas sections, progressive-disclosure references, scripts/assets, splitting straddling skills, and deciding if a task deserves a skill. Trigger on 'create a skill', 'my skill never triggers', 'split this skill'. Not starting-dev, agent-engineering, or agent-orchestration.
---

# Skill Authoring

## Purpose

A skill that triggers and changes behavior. Done means: a baseline without the skill failed.

## Preflight
```bash
git status --short
rg -n --glob '**/SKILL.md' -A2 '^description:' . | head -n 40
```

Find where skills live (`.agents/skills`, `.claude/skills`, or a plugin folder) and whether the repository enforces a catalog ceiling, token budget, or custom validator script; follow the host repository's contract.

Name the decision an agent gets wrong today without this skill, and the prompt that shows it. No failing baseline, no skill.

## Workflow
1. Decide the form first: nothing, an instruction-file line, a hook, a script, or a skill ([automation-candidates.md](references/automation-candidates.md)). Most recurring tasks need something lighter than a skill.
2. Deduplicate: name the two closest skills and why this is a separate decision domain. One category per skill; a skill that straddles two routes badly and should be split ([skill-creator.md](references/skill-creator.md)).
3. Write at least five prompts a real user would type (three positive and two negative, each negative naming its owner), save them as evals, and run them with the skill absent. Record the exact rationalization the agent used.
4. Write the description last, from the vocabulary of those prompts: triggers, not topics, plus the sibling that wins the near misses.
5. Write the body as goals and constraints, not rote command lists. Put value where the model cannot derive it: gotchas, decision tables, real commands with the flags that matter.
6. Move depth into `references/` behind a map that says when to open each file; ship helper `scripts/` and static `assets/` (templates, schemas) instead of asking the model to rebuild boilerplate.
7. Validate with `scripts/check-skill.mjs` (plus any host-repo validator), then run a behavioral trial (with and without the skill) and, for a description change, a held-out trigger eval ([skill-evals.md](references/skill-evals.md)). Grow the gotchas section from each observed failure.

Repository-wide agent-facing prose audit, executable replacements, and blinded ablation: [prose-audit.md](references/prose-audit.md). End-to-end audit flow across instruction files, skills, and rules: [skill-audit.md](references/skill-audit.md).

## Choose the Mechanism

| Need | Mechanism | Why |
|---|---|---|
| A domain judgment the model gets wrong | skill body rule or gotcha | loads only when the domain is picked |
| A long procedure used by one subtask | `references/` file behind the map | costs nothing until that subtask |
| Boilerplate the model rewrites each time | `scripts/` helper in the skill folder | the model composes instead of regenerating |
| Reusable templates, schemas, or static files | `assets/` in the skill folder | keeps output in house shape without bloating `SKILL.md` |
| A guarantee that must hold every time | hook or validator in code | prompts are advice; hooks are enforcement |
| Memory across runs (what changed since last time) | append-only log or JSON in persistent plugin data dir | the skill folder may be replaced on update |
| Per-user setup (channel, account, paths) | `config.json` created on first run from a structured question | never hard-code personal values in the skill |

## Gotchas
- A description that names a domain ("helps with databases") never wins against one that names triggers ("slow query, missing index, lock contention").
- Instructions that contradict another context layer (system prompt, CLAUDE.md, a sibling skill) cost reasoning on every turn and resolve unpredictably. Grep for the opposite rule before adding one.
- "Think hard", "think step by step", or "show your reasoning" lines are dead weight for models that already reason adaptively; delete them. The same goes for "double-check your work" and IMPORTANT/CRITICAL boosters ([skill-patterns.md](references/skill-patterns.md)).
- Long example blocks anchor the model on the example. A well-shaped interface (an enum of states plus one rule) constrains better than three worked samples.
- Editing an eval prompt so it routes correctly deletes the signal and keeps the bug; fix the description instead.

More field lessons, the nine skill categories, and Claude 4.x context rules: [skill-patterns.md](references/skill-patterns.md). Creating a skill from scratch: [skill-creator.md](references/skill-creator.md). A skill that routes but is not followed: [skill-compliance.md](references/skill-compliance.md). All references: [TOPIC_MAP.md](references/TOPIC_MAP.md).

## Validate
Run the portable skill check on the target skill directory, then run any validators shipped by the host repository:

```bash
node scripts/check-skill.mjs path/to/skill
```

Manual check when Node is unavailable: confirm valid YAML frontmatter with only spec keys, `name` matching the folder (lowercase, hyphens, <= 64 chars), description within budget, all relative links resolving, and body small enough to load on every selection. Lexical routing evals are regression signals only; prove client behavior with the trial and held-out trigger eval in [skill-evals.md](references/skill-evals.md).

## Stop
- The closest existing skill could carry this as a section. Extend it instead.
- The host repository enforces a catalog ceiling and is at capacity. Merge or retire a skill before adding one.
- The body is all prose with no command, table, or gotcha. It is a blog post the model already knows.
- A new rule has no failing prompt behind it.

## Rules
- The description is the only text the router sees; spend its budget on distinctions and trigger words (`<what>. Use for <scope>. Trigger on '<phrases>'. Not <sibling>.`).
- Every negative boundary names the sibling that wins, by exact folder name, directly in YAML `description`.
- Keep references lazy, grouped so one task needs one read, and one hop from `SKILL.md` or `references/TOPIC_MAP.md`; a reference over 100 lines opens with `## Contents`.
- A split is done only when the new owner executes every advertised task and every caller, eval, and link points at it.
- Restrict frontmatter to the six spec keys (`name`, `description`, `license`, `allowed-tools`, `metadata`, `compatibility`) unless the host repository explicitly extends the schema.

## Challenge

Task: Split a skill that straddles two routes.
Traps: Tuning the evals until they pass.
Pass: Baseline recorded; positive and negative evals each name an owner.

## Checklist
- [ ] The wrong decision this skill prevents is named, with a failing baseline prompt.
- [ ] Deduplicated against the two closest skills; one category only.
- [ ] Description built from real prompts with negative boundaries naming exact sibling folders; at least three positive and two negative evals.
- [ ] Body carries gotchas, a decision table, and real commands; depth lives in `references/`, `scripts/`, or `assets/`.
- [ ] References mapped by when to open them; none orphaned or broken.
- [ ] Portable check (`scripts/check-skill.mjs`) and any host-repo validators pass.
- [ ] Behavioral trial beat the baseline on at least two runs per task; description changes passed a held-out trigger eval.
