# Watch Loop

Open when a PR is open and the checks are not green: how to wait, what to rerun, when to edit, and how to report.

## Contents

- The Loop
- Waiting Without Burning Time
- Fingerprints
- Rerun or Edit
- Budgets
- Pushes That Cancel Other Runs
- The Report
- Escalation

## The Loop

```
read head SHA and failing checks
while a check is failing and budget remains:
    classify the failure            (failure-triage.md)
    if transient: rerun the same SHA
    else: fix, commit, push
    wait for the new run
    if the fingerprint repeats: stop
report
```

Every iteration starts by re-reading the SHA. A run that finished before your push describes the previous candidate, and acting on it creates a second, unrelated fix.

## Waiting Without Burning Time

`gh pr checks <number> --watch --interval 20` blocks until the checks settle; use it with a wall-clock timeout, not in an unbounded loop. In a session that must stay responsive, poll less often: GitHub's API rate limit is generous for a single PR, but a tight loop earns nothing.

- Poll every 20 to 30 seconds while a job is running; the marginal value of ten seconds is zero.
- Stop waiting when the run reaches a terminal state: `success`, `failure`, `cancelled`, `skipped`.
- A queued run with no runner is an infrastructure wait; report it after five minutes instead of assuming your job is the problem.
- Never run the whole suite locally on every poll. Local reproduction happens once, after the failure is real.

## Fingerprints

A fingerprint is `job + step + first normalized error line`. Normalize by dropping timestamps, durations, binary paths, and line numbers that shift.

```
build / pnpm test / "AssertionError: expected 200 to be 201" (api.test.ts)
lint  / eslint     / "no-explicit-any at src/client.ts"
```

Why it matters: after a fix, a different error is progress; the same error twice means the fix missed. Without a fingerprint, every rerun looks like a new investigation and the loop never ends.

## Rerun or Edit

Rerun when the class is infrastructure or the test is known-flaky and unrelated to the diff. Edit when the log names a file in the change, a type you introduced, or a step whose script changed.

Two rules keep reruns honest:

1. Rerun the same SHA. Rerunning after a new commit mixes two variables.
2. One rerun per failure. The second identical failure is a fact, not a coincidence to retry away.

`gh run rerun <run-id> --failed` reruns only the failed jobs. `--debug` is for diagnosing the runner, not for finding code bugs.

## Budgets

Set both, before the first edit:

- **Rounds**: three repair rounds. A fourth means the cause is not what the log says.
- **Wall clock**: thirty minutes of waiting, or the session's remaining budget, whichever is smaller.
- **Patience per run**: a job that has not started in five minutes is infrastructure; a job running longer than its historical maximum is capacity.

Hitting a budget is a result to report, not a failure to hide: list what was tried, what is still red, and the next concrete action.

## Pushes That Cancel Other Runs

A new push cancels the in-flight run for the same PR when the workflow uses `concurrency` with `cancel-in-progress`. Expect it and say so in the report:

- Treat the cancelled run as superseded only when a newer run exists for the same SHA; wait for it instead of rerunning.
- With no newer run, the cancel is red: read why it stopped (timeout, fail-fast, manual stop) and handle that cause.
- When two people push to the same branch, last writer wins; re-read the SHA before acting on any result.
- A workflow without concurrency runs both; judge the newest.

## The Report

One table, one row per failing check, newest SHA first:

| Check | Class | Action | Evidence |
|---|---|---|---|
| `build` | flake | rerun | run 4677… on `b7a8ade` |
| `lint` | diff defect | formatted, pushed | commit `9c1f2aa`, run 4677… |

Then: the final head SHA, the checks still red with their blocking reason, and what a human must do next. No log dumps, no pasted stack traces; the run URL carries them.

Green on every check on the current SHA is the only completion claim. "Mostly green" and "the important one passed" are pending states with better grammar. When a rerun turned a failure green, say that a rerun happened and read the result under `finishing-dev`'s flaky-versus-red rule before calling the PR green.

## Escalation

Escalate, and stop editing, when:

- the fix needs a secret, a token scope, a paid runner, or a branch-protection change;
- the failure is in infrastructure the repository does not own;
- the same fingerprint survives two fixes;
- the fix would weaken the gate;
- the budget is spent.

Escalation text names the check, the fingerprint, the two attempts, and the exact decision the owner must make. "CI is broken" is not an escalation; "the `deploy` job needs the `PROD_AWS_ROLE` repository secret, which no diff can add" is.
