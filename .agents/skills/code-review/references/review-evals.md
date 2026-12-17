# Measure and Tune a Code Reviewer with an Eval

An eval is a collection of real work samples plus a definition of success for each. For code review: about 20 PRs with known bugs; success means the reviewer found those bugs.

## Build It From Shipped Bugs

1. Start with bugs you actually shipped and then fixed.
2. From each fix PR or the history, find the PR that introduced the bug.
3. Have a human confirm the attribution.
4. Run the reviewer on those introducing PRs.
5. Report which bugs it caught, which it missed, and how noisy it was: findings on similar PRs with no known bugs (clean controls).

Without an eval, prompt changes are judged on gut feeling over a few examples. The eval shows whether a change improved or broke things, and aligns the team on the definition of success.

## Hill Climbing

Make one change, evaluate, keep it if the score improves, revert it if it gets worse, repeat. The eval must exist first; hill climbing is only as good as the eval.

Reserve held-out cases never used while tuning. Gains only on the tuned cases are overfitting, not improvement.

## Rule Loop

Take one missed bug, write a rule for that bug class into the repo's review rules file (e.g. `REVIEW.md`), re-run the eval (including the clean controls), and keep the rule only if it pays for itself: catches more without adding noise.

## Tooling

Claude Code ships `/eval-builder` (turns past PRs into a code-review eval and runs `/code-review` on them) and `/claude-api build-eval` and `/claude-api hillclimb` for apps on the Claude API. Use the equivalent in other harnesses.

**Sources:** [Addy Osmani on X](https://x.com/addyosmani/status/2132929517748642068); [Claude Devs on X](https://x.com/ClaudeDevs/status/2132635379463537078).
