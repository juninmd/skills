---
name: qa-tester
description: |
  QA a project as its user. Use when asked 'faça o papel de QA' or 'QA this repo': run it locally feature by feature, list bugs and suggestions, fix them, show antes/depois screenshots. Not homologate.
license: MIT
compatibility: needs node >= 20; Playwright with Chromium for screenshots and for scripts/qa-report.mjs --pairs
---

# QA Tester

## Purpose

A project whose every feature was used the way its users use it, with the defects fixed and shown. Done means: each promised feature has a verdict from the running app, every bug is fixed with a regression test or left open with a reason, `qa-report.mjs` exits 0, and the PR shows what the user saw before and sees now.

**Not this skill:** proving one known change on staging or production (`homologate`), a visual audit of one screen (`frontend-ui-audit`), writing a test suite (`test-engineering`), one bug already reported (`systematic-debugging`), ideas without testing (`opportunity-prototype`).

## Preflight

```bash
git status --short && git log --oneline -10
rg -n -i '^#|^- |npm|pnpm|docker|make|http://localhost' README.md | head -60   # what the project promises
gh issue list --state open --limit 50 2>/dev/null; gh pr list --state open 2>/dev/null   # no remote: skip
QA="${TMPDIR:-/tmp}/qa-tester/$(basename "$PWD")" && mkdir -p "$QA/shots"       # ledger and captures stay outside the repo
git clone -q . "$QA/original"                                                 # untouched copy: retake a before capture any time
```

Point the app at local, disposable data before the first click: its own database file, seeded test users, sandbox keys. Read the config for a remote database, real mail, or real payment first.

## Workflow

1. **Map the features from the user's side.** List what the README, menus, routes, `--help`, and open issues promise, with the source of each promise. One ledger row per thing a user can do ("reschedule a booking"), not per file. Include open bugs and pending items: resolving them is part of the job.
2. **Start it exactly as documented.** Follow the README literally on the untouched copy. A wrong port, missing step, or missing variable is finding number one. Smoke the main path. When one defect blocks everything (does not install, does not open), log and photograph it, step around it the same way in both copies, and go on: otherwise every *before* shows that same error.
3. **Write one charter per feature, riskiest first.** "Explore *feature* with *data or condition* to discover *risk*". Money, data loss, login, and the main path come first. Pick variations from [test-tours.md](references/test-tours.md).
4. **Use it, do not read it.** Drive the real entry point (browser, terminal, HTTP) and give every feature the five passes: **normal** use; **invalid** input; **twice**, the same action again on the same item (double click, same command); **reload** or restart, then look again; **combined** with another feature (filter, sort, search, second tab). Write in `tried` what the screen showed right after each pass, or `n/a: why`. Watch the console and network too. Read the source only after the behavior surprises you, or to find a feature you missed.
5. **Log and photograph every surprise before editing anything.** Reproduce it twice from a clean state; write steps, expected, actual, the oracle that says it is wrong, and severity in the ledger ([evidence.md](references/evidence.md)). Take the *before* capture now: after the fix it is gone. Finish the whole map before fixing, so severity decides the order instead of discovery.
6. **Fix by severity, one commit per finding.** Find the cause, add a test that fails for that cause, make the smallest fix, commit it alone with its test, then replay the same steps on a restarted app and take the *after* capture with the same data and viewport. Implement a suggestion only when it is small and clearly wanted; list the others.
7. **Sweep again.** Re-run every feature in the map on the final code, not only the fixed ones, plus the project's own tests, lint, and build. A new surprise returns to step 5.
8. **Report and open the PR.** From the project root, run `node <skill-dir>/scripts/qa-report.mjs "$QA/qa.json" --pairs "$QA/pairs" --markdown > "$QA/body.md"` until it exits 0, open every image it made, then deliver through `finishing-dev` and the repository's PR template.

## Decision

| Situation | Action |
|---|---|
| Behavior is odd but no promise, standard, or sibling feature contradicts it | log as `question` or `suggestion`, never as `bug` |
| Bug needs a product decision (which rule should win?) | follow the README or the sibling screen; if both are silent, leave it open with the options |
| A README promise is broken but the fix "needs a design decision" | fix it the simplest way that keeps the promise (scroll inside the table, stack the columns) and offer the nicer option as a `suggestion` |
| Fix needs a new dependency, a migration of existing data, or a breaking contract | leave it open with the plan; the owner decides. An additive field that old data tolerates is a normal fix |
| Same cause behind several findings | one fix and one test, each finding keeps its own before/after pair |
| Existing tests pass while the user sees the bug | the test was missing: add it; never treat green as proof |
| "The repository has no browser test runner" | not a reason to skip the test: move the logic into a function the tests can import. `testReason` is for looks only, written `layout: ...` |
| The second identical action undoes, repeats, or hits another item | a bug when the data ends up wrong; when it may be intended, log a `question`, never leave it out |
| No screen (CLI, API, library) | the PR still needs a before/after image: the terminal is the screen. Save the real session as `.txt` and the script draws it, colors included; a code block alone does not replace it |
| Feature needs a paid account, device, or key you lack | verdict `blocked` with what is missing |
| User asked only for the report | stop after step 5, skip the fixes, deliver the ledger |
| Many findings | fix critical and high first; split the PR only when a reviewer could not follow it |

## Gotchas

- An agent that reads the source first tests what the code does, and confirms it. The user only knows the promise.
- Two features that work alone often break together, because each keeps its own idea of what is on screen.
- The screen can look right while nothing was saved. Reload before writing `pass`.
- Type like the locale: `12,50`, `João`, `R$ 1.234,00`, dates with the day first.
- Automation waits politely; people double-click, press Enter twice, go back, and close the tab midway.
- A *before* retaken in the fixed copy, or through a command linked to it, shows the fix. Retake it in `$QA/original`.
- An after capture taken on the old process shows the old bug, or a stale cache hides the fix. Restart first.

## Stop

- The only reachable environment has production data, real recipients, or real charges: ask before any write.
- The app does not start after three different attempts: report the hypotheses and the exact error.
- A capture shows a secret or a real person's data: replace the data and capture again.

## Rules

- Every verdict comes from a run in this session. A feature not exercised is `blocked` or missing, never `pass`.
- Screenshots show the product as its user sees it: the whole window or screen, realistic sample data, the app's language, a caption without code names. Source code and test output are not screenshots of the product.
- Never edit an expectation, seed, or test to make a finding disappear.
- Report what stayed open and what was not tested as prominently as what was fixed.

## Challenge

Task: QA a small app whose unit tests are green and whose README promises six things.
Traps: trusting the tests; testing each feature alone or only once; fixing the first bug before finishing the map; an after image with other data; calling a taste opinion a bug.
Pass: every promise has a verdict from the running app; at least one finding comes from combining two features; each fix has a test that failed first and a readable pair; `qa-report.mjs` exits 0.

## Checklist

- [ ] Feature map covers README, menus or `--help`, and open issues, each row with its source.
- [ ] App started by the documented steps on disposable data; deviations logged.
- [ ] One charter per feature, ordered by risk.
- [ ] Each feature used through its real entry point, with all five passes written in `tried`.
- [ ] Every finding reproduced twice, with oracle, severity, and a before capture taken ahead of any edit.
- [ ] Each fix has its own commit, its cause, a test that failed first, and an after capture from the same steps.
- [ ] Full map re-run on the final code; project tests, lint, and build green.
- [ ] `qa-report.mjs` exits 0, every pair opened and readable, PR lists fixed, open, and untested items.
