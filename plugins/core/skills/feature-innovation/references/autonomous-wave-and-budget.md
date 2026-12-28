# Autonomous Wave Execution and Budget Pacing

## Contents

- Wave shape
- Dual-model budget split
- Off-peak scheduling
- Failing-before-fix tests
- Independent self-review
- Before/After visual evidence
- Rollback and honesty
- Completion receipt

## Wave shape

One wave delivers one net-new user-facing feature as one clean zero-conflict PR. Keep the wave contract in `$OUT/wave.md` and keep every temporary artifact outside the repository except the feature branch, its tests, docs, and approved evidence files.

Zero-conflict PR hygiene:

- Start from the verified default branch, never from an unrelated dirty tree or another feature branch.
- Confirm no wave PR is already open and no open or recently merged PR covers the same promise before implementation starts.
- Keep the diff one concern: feature, focused tests, docs, and approved Before/After evidence only; no drive-by refactors or generated noise.
- Before opening the PR, verify the branch applies cleanly to current default with no conflict markers (`git diff --check`, a merge-tree or forge mergeability check) and that the PR has a single clear feature scope.
- If conflicts or overlapping scope appear later, stop, rebase or narrow the slice, or switch to a backup candidate; never hide conflict markers or stack a second feature PR.

Wave phases:

1. Discovery and scoring: read-only; output `$OUT/discovery.md`.
2. Contract and branch: lock scope, create branch from default HEAD, capture baseline.
3. Failing test: add a regression test that fails because the feature is missing.
4. Implementation: smallest complete user-facing change plus tests and docs.
5. Independent self-review and repair: read-only adversarial review, then fixes and re-review.
6. Evidence and PR: real Before/After PNGs, clean commits, push, ready PR, CI checks, never merge.

## Dual-model budget split

Use two capability tiers so expensive tokens go to implementation and writing, not sweep work. A fresh read-only reviewer forms the third, independent pass.

| Work | Tier | Rules |
|---|---|---|
| Read-only audit and discovery: merged PR mining, issue/PR search, file inventory, white-space probes, opportunity families, candidate scoring | lightweight discovery model | read-only; no edits, branches, or commits; bounded turns (about 12 tool calls); stop at 5 candidates or 60 merged PRs; return structured cards and evidence notes |
| Main work: contract, implementation, tests, docs, evidence captions, PR body, review fixes | main writing/implementation model | single writer; consumes `$OUT/discovery.md`; does not repeat broad mining; owns commits and PR |
| Independent self-review | fresh read-only reviewer or subagent session | sees only the final branch diff, wave contract, and gate output; reports findings without editing |

Budget rules:

- Cap discovery at a small fixed number of searches per candidate; if evidence is missing after the cap, reject the candidate instead of expanding the sweep.
- Never ask the main tier to re-do discovery already captured in `$OUT/discovery.md`; summarize evidence and move on.
- Treat token, wall-clock, and CI-minute limits as wave budgets. Record them in `$OUT/wave.md` and stop when exhausted.
- One writer owns the branch. Never run parallel editing agents against the same files or branch.
- Escalate to a second pass only for contradictory specs, security-sensitive contracts, or failing gates after one repair attempt.

## Off-peak scheduling

Run autonomous waves outside the owner's peak review and CI hours when possible, and keep one wave in flight per repository.

- Check for an existing open wave PR before starting; if one is open, stop instead of stacking a second feature PR.
- Prefer a quiet scheduled window and avoid starting near dependency freezes, release cuts, or quota exhaustion.
- Record the wave window and remaining budget in `$OUT/wave.md`; stop when the window closes or the budget reaches its cap.
- When rate-limited or throttled, pause the wave with state saved in `$OUT/wave.md`; do not poll or sleep-loop.
- Never bypass CI or required checks to finish during an off-peak window; a blocked wave stays blocked and reported.
- Leave the default branch clean, no background processes running, and no temporary artifacts in the repository when the wave ends.

## Failing-before-fix tests

Write the regression test before implementation and run it against the baseline command. Capture the real red output; it fails because the feature is missing or the behavior is absent, not because the test imports a symbol that does not exist yet if a public entry point can be exercised. If running the test requires the feature first, add the smallest interface stub and assert the missing behavior, then make it pass with real logic.

After the implementation, rerun the exact same command and keep both outputs for the PR evidence: the red run before the fix and the green run after it. A test added only after the implementation proves nothing about the gap. Never delete, skip, weaken, or rewrite a failing test to go green; report it as blocked when scope cannot fix it. For a measured optimization, also capture the baseline measurement before editing and the post-change measurement with the same fixture and command.

## Independent self-review

Before capturing final evidence, run an independent self-review: a fresh read-only adversarial review of the full branch diff against the default base, performed by a separate reviewer or subagent session rather than the editing pass.

- Independence matters: the author's own reread is a useful pre-check, but it is not the independent pass. If no reviewer or subagent session is available, stop and report the blocker.
- Stage 1: spec compliance against `$OUT/wave.md`; every requirement mapped to a changed line or test; catch missing and unrequested scope.
- Stage 2: correctness, edge cases, privacy and security boundaries, contract breaks, performance regressions, and test quality, including the failing-before-fix proof and absence of skipped tests.
- Pass the diff, contract, and gate outputs only; keep the reviewer read-only and do not let it edit the branch.
- Fix confirmed findings, rerun affected gates, and start a new independent self-review on the final diff. Any edit after review voids the previous review.
- Record false positives with evidence instead of blindly changing code.

## Before/After visual evidence

Before/After PNGs are mandatory for user-facing features and are the default proof for CLI, API, library, and skill changes too. Never substitute prose, a mockup, or a diagram for the required capture.

- For UI, capture the same viewport, theme, locale, animations-off state, and sample data on baseline (Before) and final branch (After). Start the real app, wait for a loaded selector, then capture.
- For CLI, API, library, or skill output, capture real terminal or payload prints with the repository's capture script or screenshot tool, including the command and exit status.
- Save files under `docs/evidence/<slug>/before.png` and `docs/evidence/<slug>/after.png`; keep them as the only repository artifacts for that evidence.
- Open both images and confirm they show this repository's real surface, not a mockup, diagram, placeholder, copied image, or retyped output.
- Never invent or reuse evidence from another change; retake Before from the baseline state after any implementation adjustment.
- Link images in the PR `## Evidence` section to the exact HEAD SHA, for example `https://github.com/<owner>/<repo>/blob/<HEAD_SHA>/docs/evidence/<slug>/before.png?raw=true`.
- If a commit changes HEAD, update every Evidence link to the new exact HEAD SHA.
- Keep secrets, real user data, and PII out of captures; replace with sample data and recapture. Stop servers and remove temporary files after capture.

## Rollback and honesty

Every PR must include:

- Rollback note: revert commit or disable flag, plus data or migration reversal when applicable, or a short statement that no data change exists.
- Health check: the exact command, endpoint, or smoke test that proves the change works.
- "Not tested" list: surfaces, environments, browsers, devices, or edge cases not exercised, with the reason. If nothing was run, say so explicitly. Never imply an unrun check passed.
- Gate evidence: real command, exit code, and concise output for tests, lint, build, and CI on the pushed SHA.

Never claim a check you did not run, a screenshot you did not open, or a review you did not complete. Report structural CI outages separately from diff faults; a blocked wave stays blocked and is never merged to bypass a gate.

## Completion receipt

The final PR body and report state:

- PR URL and exact HEAD SHA.
- Feature promise, family, score, measured delta, and white-space proof.
- Failing-before-fix test output and passing post-fix output; baseline and post-change measurement for optimizations.
- Independent self-review outcome and resolved findings.
- Before/After PNG paths and links pinned to the exact HEAD SHA.
- CI check results on the exact pushed SHA.
- Rollback note, health check, and "Not tested" items.
- Confirmation that the PR is one clean zero-conflict PR, was not merged, and temp artifacts were cleaned up.
