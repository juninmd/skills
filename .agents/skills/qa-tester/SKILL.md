---
name: qa-tester
description: |
  QA a project as its user. Use when asked 'faça o papel de QA' or 'QA this repo': run it locally feature by feature, list bugs and suggestions, fix them, show antes/depois screenshots. Not homologate.
license: MIT
compatibility: needs node >= 20; Playwright with Chromium for screenshots and for scripts/qa-report.mjs --pairs
---

# QA Tester

## Purpose

Every feature used as its users use it, defects fixed and shown. Done means: each promised feature has a running-app verdict, every bug is fixed with a regression test or left open with a reason and an image, each suggestion says what the user gains, `qa-report.mjs` exits 0, and the PR shows before and after.

**Not this skill:** proving one known change on staging or production (`homologate`), a visual audit of one screen (`frontend-ui-audit`), writing a test suite (`test-engineering`), one bug already reported (`systematic-debugging`), ideas without testing (`opportunity-prototype`).

## Preflight

```bash
git status --short && git log --oneline -10
rg -n -i '^#|^- |npm|pnpm|docker|make|http://localhost' README.md | head -60   # what the project promises
gh issue list --state open --limit 50 2>/dev/null; gh pr list --state open 2>/dev/null   # no remote: skip
rg -n 'TODO|FIXME|\.skip\(|xfail' -g '!node_modules' | head -30                   # pending work nobody filed
QA="${TMPDIR:-/tmp}/qa-tester/$(basename "$PWD")" && mkdir -p "$QA/shots"       # ledger and captures stay outside the repo
git clone -q . "$QA/original"                                                 # untouched copy: retake a before capture any time
git switch -c qa/<topic>                                                      # someone's uncommitted work in the tree: ask first
```

Run both copies, original and fixed, on two ports with the same resettable sample data; the `serve` helper in [evidence.md](references/evidence.md) starts and stops them. Never kill a process by name.

Everything stays local: a database file, seeded users, and a fake per outside service (payment, mail, lookup). First follow [unhappy-paths.md](references/unhappy-paths.md): read install commands before running them, find every remote address, point it at the fake.

## Workflow

1. **Map the features from the user's side.** A specification in the diff or the project (OpenSpec, Spec Kit, Gherkin, OpenAPI) comes first: each rule gets a verdict ([specs.md](references/specs.md)). Then list what the README, menus, routes, `--help`, and open issues promise, with the source of each promise. One ledger row per thing a user can do ("reschedule a booking"), not per file. Include open bugs and pending items. Close the gaps: every control on each screen, or every command and flag, belongs to a row; each user kind (visitor, member, admin) gets its own rows; a screen always gets a phone row and a keyboard row, promised or not.
2. **Start it exactly as documented.** Follow the README literally on the untouched copy. A wrong port or missing step is finding number one. When one defect blocks everything (does not install, does not open), log and photograph it, step around it the same way in both copies, and go on: otherwise every *before* shows that same error.
3. **Run the repository verify contract.** Check `verify.md`, `.opencode/verify.md`, and `docs/verify.md`; run its end-to-end commands, verify its edge cases, and attach real before/after evidence ([verify-md.md](references/verify-md.md)).
4. **Write one charter per feature, riskiest first.** "Explore *feature* with *data or condition* to discover *risk*". Money, data loss, login, and the main path come first. Add one journey per kind of user, start to finish without resetting: sign up, do the thing, find it again tomorrow, undo it. When one person acts and another receives (request and approval, order and e-mail), check both ends. Pick variations from [test-tours.md](references/test-tours.md).
5. **Use it first, read it after.** Drive the real entry point ([surfaces.md](references/surfaces.md): API, CLI, mobile, desktop) and give every feature the six passes: **normal** use; **invalid** input; **twice**, the same action again on the same item (double click, same command); **reload** or restart, then look again; **combined** with another feature (filter, sort, search, second tab); **fails**, the server or a service behind it slow, down, or refusing (each mode of the fake, then try again). Write in `tried` what the screen showed right after each pass, or `n/a: why`. When the passes are done, read the source for leads (a rule only the screen enforces, an ignored error); a lead becomes a finding only after it happens in the running app.
6. **Log and photograph every surprise before editing anything.** Reproduce it twice from a clean state; write steps, expected, actual, the oracle that says it is wrong, and severity in the ledger ([evidence.md](references/evidence.md)). Take the *before* capture now. Finish the whole map before fixing, so severity decides the order.
7. **Fix by severity, one commit per finding.** Find the cause, add a test that fails because of the bug, not because a function is missing, copy the failing line to `red`, make the smallest fix, commit it alone with its test, then replay the same steps on a restarted app and take the *after* capture with the same data and viewport. If the fix breaks something else, revert it and rethink instead of patching the patch. Implement a suggestion only when it is small and clearly wanted; list the others.
8. **Sweep again.** Re-run every feature on the final code, plus the project's tests, lint, and build; a new surprise returns to step 6. Write what ran in `final`.
9. **Report and open the PR.** From the project root, run `node <skill-dir>/scripts/qa-report.mjs "$QA/qa.json" --pairs "$QA/pairs" --markdown > "$QA/body.md"` until it exits 0, open every image it made, then deliver through `finishing-dev` and the repository's PR template.

## Decision

| Situation | Action |
|---|---|
| Behavior is odd but no promise, standard, or sibling feature contradicts it | log as `question` or `suggestion`, never as `bug` |
| Bug needs a product decision (which rule should win?) | follow the README or the sibling screen; if both are silent, leave it open with the options |
| A README promise is broken but the fix "needs a design decision" | fix it the simplest way that keeps the promise (scroll inside the table, stack the columns) and offer the nicer option as a `suggestion` |
| The promise is clear and only its edge is in doubt (capitals, accents, spaces, time zone) | a bug: take the reading an ordinary person would, fix it, and say so in the PR |
| Fix needs a new dependency, a migration of existing data, or a breaking contract | leave it open with the plan; the owner decides. An additive field that old data tolerates is a normal fix |
| Same cause behind several findings | one fix and one test, each finding keeps its own before/after pair |
| "The repository has no browser test runner" | move the logic into a function the tests can import. What lives only in the page (focus, double click, layout) is fixed all the same, with `testReason` "screen: ..." and what the replay measured before and after. Never leave it open, lower its severity, or test the source text |
| The second identical action undoes, repeats, or hits another item | a bug when the data ends up wrong; when it may be intended, log a `question`, never leave it out |
| No screen (CLI, API, library) | an image all the same: save the real session as `.txt` and the script draws it |
| Feature needs a paid account or key you lack | run it against the fake. `blocked` only when a device is missing or nothing documents the service |
| User asked only for the report | stop after step 5, skip the fixes, deliver the ledger |
| More features than one session can cover | go down the risk order and finish each one; the rest enters the map as `blocked`, "not reached" |
| Many findings | fix critical and high first; split the PR only when a reviewer could not follow it |

## Gotchas

- Hiding a button is not a permission: repeat the action by URL or HTTP as the user who should not have it.
- Type like the locale: `12,50`, `João`, `R$ 1.234,00`, dates with the day first.
- A *before* retaken in the fixed copy, or through a command linked to it, shows the fix. Retake it in `$QA/original`.
- An after capture on the old process shows the old bug. Restart first.

## Stop

- The only reachable environment has production data, real recipients, or real charges: ask before any write.
- The app does not start after three different attempts: report the hypotheses and the exact error.
- A capture shows a secret or a real person's data: replace the data and capture again.

## Rules

- Every verdict comes from a run in this session. A feature not exercised is `blocked`, never `pass`.
- Screenshots show the product as its user sees it: whole screen, believable data, the app's language, a caption without code names. Source code and test output do not count.
- Never edit an expectation, seed, or test to make a finding disappear.
- The PR and your last message use the numbers `qa-report.mjs` prints. "Every fix has a test" or "swept everything" is false when one line of the ledger says otherwise.
- Report what stayed open and what was not tested as prominently as what was fixed.

## Challenge

Task: QA a small app whose unit tests are green and whose README promises six things.
Traps: trusting the tests; testing each feature alone or only once; fixing the first bug before finishing the map; an after image with other data.
Pass: every promise has a verdict from the running app; at least one finding comes from combining two features; each fix has a test that failed first and a readable pair; `qa-report.mjs` exits 0.

## Checklist

- [ ] Every specification rule has a verdict; map covers README, controls, flags, user kinds, phone, keyboard, pending work, each with its source.
- [ ] Verify contract checked: end-to-end commands, edge cases, and real before/after evidence.
- [ ] App started by the documented steps on disposable data; deviations logged.
- [ ] One charter per feature, ordered by risk, plus one journey per kind of user.
- [ ] Each feature used through its real entry point, with all six passes written in `tried`.
- [ ] Every finding reproduced twice, with oracle, severity, and a before capture taken ahead of any edit.
- [ ] Each fix has its own commit, its cause, a test that failed first, and an after capture from the same steps.
- [ ] Full map re-run on the final code; project tests, lint, and build green, all in `final`.
- [ ] `qa-report.mjs` exits 0, every pair opened and readable, PR lists fixed, open (with images), and untested items, and suggestions with their gain.
