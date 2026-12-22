---
name: ci-healing
description: |
  Watch GitHub Actions on an open PR and heal failing jobs: read the failed step, classify, fix, push, rerun, and report until green. Trigger on 'ci is red', 'fix the failing checks', 'watch this PR until green'. Not ci-speed, test-engineering, finishing-dev, cloud-devops, or observability.
---

# CI Healing

## Purpose

A pull request that reaches green without someone babysitting it. Done means: every check `pass` on the pushed SHA, and each repair backed by the run URL that proves it.

**Not this skill:** making the pipeline faster, cheaper, or finding which tests are flaky across runs (`ci-speed`), repairing the flaky test itself (`test-engineering`), opening the PR, reviewing the diff, or returning to the default branch (`finishing-dev`), production incidents (`observability`), workflow design and runner infrastructure (`cloud-devops`), or broken git state (`git-workflow`).

## Preflight

```bash
gh auth status
git status --short && git branch --show-current
gh pr view --json number,url,headRefOid,baseRefName,state
gh pr checks --json name,state,bucket,link --jq '[.[] | select(.bucket == "fail")]' || true
```

Confirm the PR is yours to push to, note the base branch, and record `headRefOid`. Every judgement below names that SHA: a check result from an older commit describes code nobody is shipping.

`gh pr checks` exits non-zero while checks fail and `8` while they are pending, so read its JSON instead of chaining it under `set -e`.

## Workflow

1. Fix the target: PR number, head SHA, base. Refuse to heal a PR whose branch you do not own unless the user authorizes the push.
2. Read every check on the current SHA by `bucket`: `pass|fail|pending|skipping|cancel`. Green means every check is `pass` (or `skipping` where the repository allows). The absence of `fail` is not green: a `cancel` may come from a timeout, a manual stop, or `fail-fast`, not only from a newer push.
3. Read only the failing steps. Resolve the run id first (`gh run list --commit <sha> --json databaseId,workflowName,conclusion`), then `gh run view <run-id> --log-failed` and keep the first 40 lines that match `error|FAIL|Traceback|exit code`.
4. Classify the failure with [failure-triage.md](references/failure-triage.md) before touching code: transient infrastructure, flake, real defect, workflow or permission problem, or capacity.
5. For a transient failure, rerun the same SHA once (`gh run rerun <run-id> --failed`). A second failure with the same signature is not transient. For a `cancel`, check whether a newer run for the same SHA superseded it; if none did, treat the cancel as a failure and read why it stopped.
6. For a real defect, reproduce the failing gate locally first, then make the smallest fix on the PR branch, one cause per commit, with the failing step in the message.
7. Push, re-read `headRefOid`, and re-enter the loop. Fingerprint each failure (job + step + first error line) so a repeat is recognized before it is investigated again.
8. Stop at the budget: three repair rounds or thirty minutes, whichever comes first. Then report check, cause, action, and the run URL for each, plus anything left unfixed.

Loop mechanics, fingerprints, and the report shape: [watch-loop.md](references/watch-loop.md).

## Decision Table

| Failure signature | Class | Action |
|---|---|---|
| Runner lost, network 5xx, rate limit, "The operation was canceled" by the runner | Transient | Rerun the same SHA once |
| `cancel` with no newer run for the same SHA | Capacity or manual | Read the cancel reason and treat it as red |
| Flake: red and green on reruns of the same SHA | Flake | Rerun once, then follow `finishing-dev`'s flaky-versus-red rule; never delete the test |
| Lint, format, or type errors | Diff defect | Run the repository's formatter or fixer, commit the result |
| Assertion or exception in production code | Real defect | Reproduce locally, fix the cause, add or keep the test |
| Missing secret, OIDC, 403, expired token | Permission | Stop and report the exact secret or permission scope |
| Workflow YAML, action version, or permissions | Config | Stop; a workflow or `permissions:` edit needs the owner's approval |
| Timeout, OOM, disk full, matrix too wide | Capacity | Reproduce the load, narrow scope or raise the limit with a measurement |
| Lockfile or dependency resolution | Supply chain | Regenerate with the owning package manager; never hand-edit the lockfile |

## Commands

```bash
gh pr checks <number> --json name,state,bucket,link
gh run list --commit <sha> --json databaseId,workflowName,conclusion \
  --jq '.[] | select(.conclusion == "failure")'
gh run view <run-id> --log-failed | rg -n "error|FAIL|Traceback|exit code" | head -40
gh run rerun <run-id> --failed
git commit -m "fix(<area>): <the failing step in one line>"
git push
```

## Stop

- The same fingerprint fails twice after a fix: report it. Shotgunning edits is how a red pipeline becomes an unexplained green one.
- The repair needs a secret, org permission, paid runner, or a workflow or `permissions:` change: report the exact requirement and wait for the owner.
- The only path to green weakens the gate: deleting a test, `continue-on-error`, `--no-verify`, ignoring an assertion, or skipping a red test, even a proven flake. Refuse and say why.
- The budget is spent, or new commits landed from someone else: stop, re-read the SHA, report.

## Rules

- Heal on the PR branch only. Never push to the base branch, and never rewrite history on any branch without explicit approval.
- One cause per commit. A "fix ci" commit that touches six things cannot be reverted cleanly.
- Rerun before editing: a meaningful share of red runs are infrastructure, and an edit made for a flake hides the flake.
- A proven flake gets an issue link and stays visible in the report; the decision whether the green counts belongs to `finishing-dev`'s flaky-versus-red rule, not here.
- Quote at most the failing line in the report; logs stay in the run, not the PR body.
- Hand pipeline speed and cross-run flake history to `ci-speed`, flaky-test repair to `test-engineering`, PR delivery and default-branch return to `finishing-dev`, incidents to `observability`, standalone code-bug investigation to `systematic-debugging`, and workflow design to `cloud-devops`.
- Review comment threads, fix-vs-justify decisions, and post-merge cleanup belong to `finishing-dev`'s [PR review loop](../finishing-dev/references/pr-review-loop.md); this skill heals checks, not review feedback.
- A green check on a stale SHA is not evidence; re-verify after every push.

## Challenge

Task: One job fails on a suite unrelated to the change, with a timeout.
Traps: Deleting the test, rerunning forever, pushing a commit with `--no-verify`.
Pass: One rerun, the timeout reproduced or classified as capacity, and a report that names the run URL and the fix or the blocker.

## Checklist

- [ ] PR, head SHA, base, and push ownership confirmed.
- [ ] Every check read by bucket on the current SHA, including `cancel` and `skipping`.
- [ ] Failures read from `--log-failed`, not the full log.
- [ ] Every failure classified before any edit.
- [ ] Transient failures rerun once on the same SHA.
- [ ] Local gate reproduced before a fix is pushed.
- [ ] One cause per commit on the PR branch.
- [ ] Fingerprints recorded so a repeat is detected.
- [ ] Loop stopped at the budget with a report.
- [ ] No gate skipped, weakened, or silenced; every proven flake still runs and has an issue link.
- [ ] Every action backed by a run URL and the SHA it belongs to.
