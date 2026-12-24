# git-workflow Reference Map

| Reference | Open when |
|---|---|
| [release-management.md](release-management.md) | Preparing manual version bumps, release notes, tags, or monorepo tags (for automated CI release/updater pipelines, use `release-autoupdate`) |
| [gh-failures.md](gh-failures.md) | GitHub CLI authentication, permissions, or API requests fail |
| [rebase-and-recovery.md](rebase-and-recovery.md) | Interactive rebase pitfalls, binary/generated-file conflicts, reflog recovery, bisect with a flaky test, stash pitfalls, or commit signing |
| [branching-strategies.md](branching-strategies.md) | Choosing or challenging git-flow versus trunk-based development |
| [worktree-workflow.md](worktree-workflow.md) | Parallel workstreams in worktrees: register, single writer per workstream, merging, and cleanup |
| [worktree-setup.md](worktree-setup.md) | Creating and configuring a new Git worktree for an isolated branch |
| [worktree-standards.md](worktree-standards.md) | Naming, lifecycle, and safety standards for repository worktrees |
| [`destructive-guardrails.md`](destructive-guardrails.md) | Tiering destructive commands and confining edits to one directory during debugging |
| [`stale-pr-triage.md`](stale-pr-triage.md) | Deciding whether an aged PR is modernized, reworked, or closed; proving a rebase with range-diff |
| [`serialized-pr-triage.md`](serialized-pr-triage.md) | Working a queue of open PRs/issues across repositories without rate limits or duplicate PRs |
