# Feedback Loop Construction

A fast loop is the instrument every later step depends on. Build it before hypotheses, keep it minimal, and make its verdict repeatable.

## Start With a Red-Capable Loop

Pick the cheapest harness that reaches the failing path and asserts the exact symptom. Assert the symptom, not merely "did not crash".

| Situation | Loop |
|---|---|
| A function or module reaches the defect | Focused unit or integration test asserting the wrong value |
| Running service or API | Scripted request that asserts the bad status, body, or side effect |
| CLI or batch job | Fixture input with output diffed against a known-good result |
| Browser-only symptom | Browser automation script asserting DOM, console, or network behavior |
| Captured production input | Replay the redacted request or payload through the same path |
| Large system, small suspect | Throwaway harness calling one function with stubbed dependencies |
| Works at state A, fails at state B | `git bisect run ./check.sh` between the two states |
| Two configs or versions disagree | Differential run comparing both outputs |
| Output wrong only sometimes | Loop many generated inputs or trigger attempts |

Redact credentials and personal data before quoting any captured output. Keep raw evidence on disk outside the repository and quote only the signal lines.

## Minimize the Reproduction

Remove one input, caller, config key, data row, or step at a time, rerunning after each cut. Stop when every remaining element is load-bearing: deleting any one turns the loop green. The minimized case becomes the regression test.

Keep the loop fast enough to rerun after every experiment. Pin time and timezone, seed randomness, isolate temp paths, and stub the network until the verdict repeats. A loop that takes minutes or passes at random cannot falsify a hypothesis.

## Raise the Rate Before Guessing

For intermittent failures, measure the current reproduction rate and increase it before proposing causes:

- Loop the trigger many times and record failures over attempts.
- Run the case alone, in suite order, then shuffled or reversed to expose ordering coupling.
- Add parallelism or load to expose timing windows.
- Pin or move the clock, timezone, and locale.
- Record the rate before and after the fix with the same command.

Never treat a single green run as verification for a flaky defect; the run count is the claim.

## Wait on Conditions, Not Sleeps

Replace fixed sleeps with a bounded wait for the observable condition. A fixed sleep is either too short on a slow machine or wasted time on a fast one, and it hides races.

```js
// Good: stop as soon as the state is observable, fail with context on deadline.
async function waitFor(check, { timeoutMs = 5000, intervalMs = 25 } = {}) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return;
    if (Date.now() >= deadline) throw new Error("condition not met before deadline");
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
```

Use the project's existing wait helper when one exists. If the condition never becomes observable, fix the missing signal instead of adding retries.

## Trace Backward From Failure to Origin

Do not patch where the failure surfaces. Follow the bad value backward:

1. At the failure point, record the bad value, stack trace, arguments, and working directory.
2. Find the line that produced or passed that value and ask which caller supplied it.
3. Repeat upward until you reach the first line that created the wrong value.
4. Fix at that origin, then check whether the bad value can reach the failure point by another route.

Prefer a debugger or REPL over broad logging. If logs are required, place them at boundaries that separate candidates and give them a unique prefix such as `[DEBUG-a4f2]` for one-search cleanup.

## Test Pollution

When the failure passes alone but fails in the suite and a leftover artifact, lock, or shared state appears after the run, do not reimplement a polluter search. Use the existing script (`<skills-dir>` is the folder that holds the installed skills):

```bash
node <skills-dir>/test-engineering/scripts/find-polluter.mjs \
  --artifact <path> --files '<glob>' -- <runner> {}
```

It runs each test file alone and names the first file that leaves the artifact behind, without deleting anything. For order dependence, fixture sharing, timer leaks, and other flake sources, follow the flake attribution table in `test-engineering`. Close the loop only after the minimized case reproduces deterministically and the original scenario passes.
