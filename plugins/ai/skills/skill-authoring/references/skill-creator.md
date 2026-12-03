
# Skill Creator

## Contents

- Trigger, Not Topic
- Body Structure That Earns Its Tokens
- Budgets
- Validate
- Anti-patterns
- Stop
- Rules
- Checklist

Detail for workflow steps 4-6 of [SKILL.md](../SKILL.md); run its preflight and workflow first. Whether the work deserves an asset at all comes before either: [automation-candidates.md](automation-candidates.md).

## Trigger, Not Topic
The description is the only thing the router sees. It must contain the words a user would actually type.

| Weak | Strong |
|---|---|
| "About databases" | "slow query, missing index, lock contention, migration rollback" |
| "Helps with testing" | "flaky test, fixture leak, coverage gap, failing test first" |
| "Frontend best practices" | "hydration mismatch, bundle size, server/client boundary" |

Write the description **after** you can list five prompts that should route here — then make sure their vocabulary is in it.

## Body Structure That Earns Its Tokens
A workflow alone is generic. What makes a skill non-generic is the material the agent cannot derive:

| Section | Contains | Required |
|---|---|---|
| `## Preflight` | the commands that establish state before acting | **yes** |
| `## Workflow` | numbered, execution order, one decision per step | **yes** |
| Decision table | symptom → action, or option → tradeoff | **yes**, at least one |
| Command block | the real invocation, with the flags that matter | **yes**, at least one |
| Trap table | the failure that looks like success | where the value usually is |
| `## Stop` | the conditions that halt the work and get reported | **yes** |
| `## Excuses` | excuse → why it is false | high-risk skills only |
| `## Rules` | judgment specific to this domain | **yes** |
| `## Checklist` | verifiable end state, not intentions | **yes** |

The six marked required are enforced by `validate-agents.mjs` where the repository ships it. A skill without them is a blog post the model already knows.

Add `## Excuses` where the failure mode is **talking yourself out of a known step** — skipping the failing test, deleting on a clean grep, merging past an open comment. Another rule does not help; the rule was never missing. Phrase each excuse as it would be said, then the line that kills it. Opt in via `EXCUSES_REQUIRED`.

## Edit Ladder

Before adding text to a skill, walk down this list and stop at the first rung that fixes the problem.

1. Fix it below the skill: a clearer tool error, a flag, a lint rule, or a test. Prose is for judgment calls only.
2. Earn the line: add a rule or step only with evidence that a strong model fails without it.
3. Edit, do not append: change the line that already covers the idea so each meaning lives in one place.
4. State a rule, not a story: one positive instruction under a short name; the incident belongs in the commit message.

## Budgets

| Limit | Value | Enforced by |
|---|---|---|
| Body words | 1800 | `validate-agents.mjs` (this repository) |
| Body tokens | 3000 | `tokens-report.mjs` |
| Description tokens | 100 (1024 chars is the spec limit) | `tokens-report.mjs` |
| Catalog tier-1 total | 5350 | `tokens-report.mjs` |

Tier 2 loads only on activation, so depth in the body costs nothing until the skill is picked. Tier 1 is re-sent every turn — that is the budget to defend.

## Validate

When the repository ships these validators (this one does); otherwise use the manual spec check in [SKILL.md](../SKILL.md):

```bash
node .agents/tools/validate-agents.mjs .agents      # frontmatter, links, budgets, siblings
node .agents/tools/tokens-report.mjs .agents --check
node .agents/tools/run-evals.mjs .agents            # routing: does it win its own prompts?
```

Every skill needs an eval file (`.agents/evals/<name>.json` here) with at least 3 positive and 2 negative prompts. When a prompt routes to the wrong skill, **fix the description** — editing the prompt to match deletes the signal and keeps the bug.

## Anti-patterns
- A description naming a domain instead of a trigger.
- A workflow that is a topic list with no execution order.
- Rules restating the shared operating contract instead of adding domain judgment.
- No negative boundary, so the skill absorbs work a sharper one owns.
- References split so finely that one flow needs four reads.
- All prose, no commands, no tables — indistinguishable from a blog post the model already knows.

## Stop
- The description names a topic rather than triggers. Rewrite it; the router only sees this text.

## Rules
- One skill per decision domain. Overlapping skills waste context and split routing between them.
- Every skill names at least one sibling it hands work to, by exact folder name — a skill that names none cannot route away from itself.
- Keep references lazy: link, never inline. Group them so one task needs one read.
- Match the shells and tooling the repository actually uses.
- Repository-wide agent context belongs to `starting-dev`, never to a skill.

## Checklist
- [ ] The wrong decision this skill prevents is named.
- [ ] Deduplicated against the two closest existing skills, with the reason stated.
- [ ] Description states triggers; five example prompts route here.
- [ ] Body carries commands, tables, or traps — not only prose.
- [ ] Negative boundary names the sibling that owns the excluded work.
- [ ] Within all four budgets; evals written; the repository's validators (or the manual spec check) clean.
- [ ] Trialed on a real task before being called done.
