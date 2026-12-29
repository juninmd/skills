# finishing-dev reference map

Open only the procedure matching the current subtask. These are files, not standalone skills.

| Reference | When to open |
|---|---|
| [audit-ledger.md](audit-ledger.md) | Plan audits from the diff, hunt regressions base vs head, diff contracts with a tool, and write the ledger in the PR body |
| [closeout-receipt.md](closeout-receipt.md) | Close any task with fresh post-edit evidence, covered vs uncovered scope, confidence A/B/C, corrected inherited claims, and completion separated from acceptance |
| [git-best-practices.md](git-best-practices.md) | Check staging, hook changes, remote SHA, generated files/lockfiles, squash-vs-merge, and splitting large diffs |
| [phase-done.md](phase-done.md) | Verify remote CI and report PR readiness; merge only on explicit request; distinguish flaky reruns from real failures |
| [phase-finalize.md](phase-finalize.md) | Sustained dev loop only: record `evidence.md` (reviews, adjudication, fixes, checks, criteria) in the temp workspace |
| [publish-route-and-labels.md](publish-route-and-labels.md) | Publish when writes are approval-gated, the repo auto-merges, or standing labels apply: labels at creation, draft-first, route switch |
| [pr-evidence.md](pr-evidence.md) | Capture applicable UI/UX visuals, terminal prints, contract payloads, and handle headless visual-upload fallbacks |
| [pr-review-loop.md](pr-review-loop.md) | Address every review comment: fix vs justify vs escalate, one consolidated commit per round, dedupe, and post-merge closeout |
| [pr-size-budget.md](pr-size-budget.md) | Keep a PR under the 500-line production ceiling; count lines and split or justify oversized diffs |
| [pr-title-and-branch-standard.md](pr-title-and-branch-standard.md) | Name a branch and PR title by convention and verify required PR body sections |
| [return-to-default.md](return-to-default.md) | Every PR handoff: safely activate and verify the default branch, preserve worktrees, and report blockers |
| [review-protocol.md](review-protocol.md) | Run Stage 1 spec compliance review before Stage 2 blind code quality and security reviews, re-review fixes, and handle stacked PRs |

Sibling handoffs: live-target acceptance belongs to `homologate`; standalone diff review belongs to `code-review`; Git branch/history recovery belongs to `git-workflow`; the GIF of a user-facing feature and the README tour belong to `app-tour`; PR footer model/harness badges and pinned before/after evidence belong to `pr-footer-badges-evidence`.
