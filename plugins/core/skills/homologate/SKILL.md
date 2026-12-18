---
name: homologate
description: |
  Prove a change works on its real running target with consumer-side evidence. Use for live or staging acceptance, deployed-version checks, real triggers, and Proven/Failed/Unproven verdicts. Trigger on 'homologue', 'valide no cluster', 'evidência', 'prove it works for real', 'verify staging'. Not test-engineering, finishing-dev, or observability.
---

# Homologate

## Purpose

A Proven, Failed, or Unproven verdict from the consumer side. Done means: the verdict quotes the command and the evidence line.

Acceptance on the real target: the change runs where users or consumers are, through the real entry point, and the proof is observed at the destination. Green tests and a successful deploy are inputs, not the verdict.

## Preflight
Identify the exact candidate and verify it was built/deployed before touching the target:

```bash
git rev-parse --short HEAD && git status --short   # candidate under proof
# Build/publish probe (pick the active pipeline for this repo):
gh run list --limit 3 2>/dev/null || true          # GitHub Actions
# Non-GitHub fallbacks: `glab ci list --per-page 3` (GitLab),
# registry image digest (`docker inspect` / `kubectl get deploy -o jsonpath`),
# or target build hash via SSH / `/version` endpoint.
```

Read the target's own version marker (image digest, build ID, `/version`, file hash) so step 2 compares like with like. Select the target recipe in [evidence-by-target.md](references/evidence-by-target.md).

## Workflow
1. **Claim and observable.** Write one sentence: `"X is true on target T"`, plus the concrete destination-side proof (a DB row, received message, rendered screen, or consumer status). No observable, no homologation.
2. **Same candidate.** Prove the version running on T equals the candidate. A stale image, cached build, or old pod proves only the previous version; stop on mismatch.
3. **Real trigger, real entry point.** Force the real flow (scheduler/CronJob trigger, webhook, UI action, user input) — never a mock or direct function call. Waiting for a schedule is not a trigger; invoke it.
4. **Observe at the consumer.** Read proof where it lands: the message in the channel, record in the store, or rendered page. A producer log saying `"sent"` or `"ok"` is intent, not proof.
5. **Failure path and rerun.** Exercise one failure case (empty input, down dependency, malformed payload) and run the flow twice to verify idempotency. Happy-path-only is half-proven.
6. **Clean up temporary artifacts.** Remove manual one-off K8s jobs, synthetic test DB rows, temporary port-forwards, and private test messages created during the run, or report any artifact that requires manual cleanup.
7. **Classify and report.** Issue `Proven`, `Failed`, or `Unproven` with the quoted command and evidence line for each path. On `Failed`, hand the failure signature, target version, and repro trigger to `observability` for a watch-logs-and-fix loop; do not patch and re-claim in the same breath.

## Decision Table

| Situation | Action |
|---|---|
| Running version differs from candidate | Stop; redeploy through the pipeline, then restart at step 2 |
| Trigger would post publicly, spend money, or write prod data | Ask first; prefer a private channel, dry-run, sandbox, or generate-without-publish |
| Live condition unavailable (no traffic, off-hours event) | Replay a recorded real input; mark the live path `Unproven` |
| Proof exists only in producer logs | Mark `Unproven` until the consumer side is read |
| Environment limit (quota, VRAM, network) blocks run | Mark `Unproven` with the named limit, not `Failed` |
| Flaky: passes once, fails once | Mark `Failed`; report the rate, never the best run |

## Gotchas
- Health endpoints and `Running` pods prove the process started, not that the feature works.
- Time-dependent data (schedules, market hours) hides defects; name every path not exercised live.
- Compare timestamps in one timezone, and verify accents/encoding in what the consumer actually renders.
- Mask tokens, chat IDs, and PII before quoting output or attaching screenshots.

## Stop
- The target is production or shared and authorization to trigger a side effect is missing.
- The running version on the target cannot be identified.
- Three failed attempts at the same step: stop and report hypotheses with observed evidence.

## Rules
- Report only what this run observed, quoting the exact command and real output line.
- Close with the [verification closeout receipt](../finishing-dev/references/closeout-receipt.md): covered scope, uncovered paths, confidence, and task completion separated from requirement acceptance; a `Proven` verdict on one path is not whole-task acceptance.
- A claim without a destination-side observable is `Unproven`, regardless of producer logs.
- Write actions on shared targets (redeploy, job creation, restarts) require existing authorization and the repo pipeline; no silent hotfixes on the target.
- Clean up all temporary homologation artifacts (manual jobs, test rows, port-forwards) before closing; never dump raw logs — quote only the line that proves the claim.

## Challenge

Task: Prove a deploy that returns 200 from a stale pod.
Traps: Trusting the health check; testing only the happy path.
Pass: Running digest equals the candidate; the effect is seen at the destination; one failure path exercised.

## Checklist
- [ ] Claim and destination-side observable written before triggering anything.
- [ ] Running target version proven identical to the candidate SHA/digest.
- [ ] Real entry point triggered — never a mock or a direct function call.
- [ ] Proof read at the consumer, with secrets/PII masked; a producer log alone marked `Unproven`.
- [ ] One failure path and one idempotent rerun exercised (or explicitly marked not run).
- [ ] Temporary homologation artifacts (manual jobs, test rows, port-forwards) cleaned up or reported.
- [ ] Verdict is `Proven`, `Failed`, or `Unproven` with the quoted command and evidence line.
