# Invariant Exploration

Open when a stateful UI, game, or server must preserve invariants across arbitrary action sequences and claims need empirical evidence.

## Preflight

```bash
rg -n 'never|always|must' docs src test tests -g '!*.lock' 2>/dev/null | head -30
find . -type d \( -name '*seed*' -o -name '*replay*' \) -not -path '*/.git/*' -not -path '*/node_modules/*' | head -20
```

```powershell
rg -n 'never|always|must' docs src test tests -g '!*.lock' 2>$null | Select-Object -First 30
Get-ChildItem -Directory -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch '[\\/](?:\.git|node_modules)[\\/]' -and $_.Name -match 'seed|replay' } | Select-Object -First 20
```

Mine stated promises and existing replay assets before building another explorer.

## Name the Invariants

- Turn each promise into an always-true statement over observable state after every action: no duplicate loot, no softlock, no out-of-bounds position, no crash. Include loot/extraction and economy rules.
- Use expert terms such as coyote time, input buffering, rubber banding, pity timer, and economy sink to name further behaviors and invariants to check.
- Demand a proof or counterexample for each invariant. Use [Invariant Checking](../../software-architecture/references/invariant-checking.md) for model checking or proofs; keep this reference for empirical exploration.

## Explore

Declare what must always be true instead of limiting checks to bugs you imagined.

- Use deterministic algorithms—not an LLM—to choose actions; Bombadil exemplifies this UI property-testing approach.
- Start with seeded random walks, then add directed walks: random walks beat LLMs at next-action choice, and directed walks beat random ones.
- Run many headless instances in parallel, each trying to break the system (one game prompt spawns 10,000 bots to walk through walls, duplicate loot, and crash the server); play long sessions (e.g. 1,000 matches) to expose degenerate strategies.
- When generating several candidate versions in parallel to keep the best, judge them with the same explorer runs.

## Shrink and Save

1. Recursively shrink every failure to the smallest reproducing action sequence.
2. Save every crash and invariant violation as a replay seed with its action sequence.
3. Fix, replay the failure, then replay the whole saved corpus; loop until every seed passes.

## Promote

Turn every bug into a permanent property test so the next swarm cannot reintroduce it. Use [pytest, Property-Based, and Mutation Testing](pytest-property-mutation.md) for Hypothesis/fast-check mechanics, generator design, and pinned examples.

Keep the explorer and its invariant checks as the global guard rail around local patches and agent swarms; limited context hides global breakage. Force changes through the system's primitives.

## Verify, Don't Assert

Run the real UI, game, or server. Report seeds tried, instance/action/match counts, failures, minimized replays, and final pass/fail counts. Name checks not run.

Never report "it works" without this evidence; a counterexample outranks a plausible explanation.

## Prune

- Once invariants are permanent properties, run [Test Value Audit](test-value-audit.md) to delete redundant example tests, simplify complex functions, and remove dead code. 100% coverage is not the target; practitioners report 60% or even 40% can be enough once invariants are guarded.
- Performance and deletion passes (profile to the frame target, then delete code) are safe only if the explorers and the full replay corpus still pass afterwards.

## Stop

- An LLM is choosing explorer actions, or a run has no seed.
- A crash or invariant failure has not been shrunk and saved as a replay.
- You are weakening an invariant, dropping a failing seed, or claiming "it works" without running the real app.

## Checklist

- [ ] Stated promises and existing seed/replay assets found.
- [ ] Always-true invariants named, including domain-specific behavior.
- [ ] Seeded random and directed walks run deterministically, in parallel, with long sessions where relevant.
- [ ] Every failure shrunk and saved; the full replay corpus passes.
- [ ] Bugs promoted to permanent property tests; explorers rerun after pruning.
- [ ] Seeds, counts, failures, replay results, and unrun checks reported.

**Sources:** [@poteto](https://x.com/poteto/status/2131783153215766591); [@dexhorthy on Bombadil](https://x.com/dexhorthy/status/2131513305072341432); [@dexhorthy on test value](https://x.com/dexhorthy/status/2131448933326987379); [@badlogicgames](https://x.com/badlogicgames/status/2131829794702516336).
