---
name: git-workflow
description: |
  Operate Git safely: branches, worktrees, merged-branch cleanup, rebase conflicts, reflog recovery, bisect, commits, and manual release tags. Trigger on 'I lost a commit', 'resolve this rebase', 'prune merged branches', 'cut a release'. Not finishing-dev, release-autoupdate, or starting-dev.
---

# Git Workflow

## Purpose

History recovered or published without loss. Done means: the local SHA equals the advertised remote ref.

## Preflight

```bash
git status --porcelain
git branch --show-current
git log --oneline -5
git branch -vv
git remote -v
git worktree list
```

Read tracking configuration and the requested operation; do not assume `origin`, `main`, or an upstream. Redact credentials from remote URLs before reporting.

## Workflow

1. Establish ownership of the dirty worktree, intended branch, and base. Read-only inspection and preparing a scoped diff need no new approval.
2. Before any history rewrite, refresh remote refs (`git fetch <remote>`) and inspect `git log --oneline HEAD --not --remotes`. For each affected commit check `git branch -r --contains <sha>`; if remote state is incomplete, report uncertainty.
3. Prepare the smallest operation. The request or a standing user/repository rule is enough authorization to commit and push; branch deletions, tags, force-pushes, and rewrites always need explicit authorization. Create a named backup branch before an authorized rewrite; save uncommitted files separately.
4. Resolve conflicts by reading both sides' intent, regenerate generated/lock files with their owning tool, and run checks before continuing. Skip a commit only when its change is already present or explicitly unwanted.
5. Verify status, diff, and log. For a requested push, compare the local SHA against the advertised remote ref.

## Operation Decisions

| Situation | Action | Verify |
|---|---|---|
| Commits on wrong branch | Create a named rescue branch at `HEAD`; inspect worktree and target base before moving refs | Rescue ref holds all intended commits; no automatic hard reset |
| File wrongly changed in latest commit | After rewrite authorization: `git restore --source="HEAD~1" --staged -- path/to/file`, inspect `git diff --cached`, `git commit --amend --no-edit` (quote `"HEAD^"` or use `HEAD~1` on Windows/PowerShell) | Parent exists; worktree preserved; unrelated staged changes excluded |
| Newly added file should stay local | After rewrite authorization: `git rm --cached -- path/to/file`, inspect index, then amend | File stays on disk; root commits require this path instead of `HEAD~1` |
| Published change must be undone | `git revert <sha>`; for merge commits inspect parents before picking `-m` | Run affected checks; record mainline choice |
| Detached HEAD with work | `git switch -c rescue-name` | Branch points at expected commit |
| Lost commit | `git reflog --all`; inspect candidate via `git show <sha>`; create rescue ref | Reflogs are local and expire; absence is not proof of destruction |
| Locate regression | `git bisect start <bad> <good>` then `git bisect run ./check` | Exit 0 good, 1 bad, 125 untestable; finish with `git bisect reset` |
| Prune merged / squash-merged branches | Run `python <skill-dir>/scripts/clean-merged-branches.py --dry-run` first; delete only after explicit confirmation (`--all --yes`, or `--local`/`--remote`) | Protected, current, and active-worktree branches preserved; `git fetch --prune` run |
| Parallel worktrees / cleanup | Follow [worktree-workflow.md](references/worktree-workflow.md); remove with `git worktree remove <path>` then `git worktree prune` (if dirty submodules block removal, verify clean submodule state before `--force`) | `git worktree list` no longer shows it; no stale lock remains |
| Interactive rebase or binary/generated conflict | Read [rebase-and-recovery.md](references/rebase-and-recovery.md) | Regenerated files match owning tool; history reads cleanly |
| Branching model choice | Read [branching-strategies.md](references/branching-strategies.md) | Model fits release cadence and team size |
| Manual version bump, tag, changelog | Read [release-management.md](references/release-management.md) (for automated CI release/updater pipelines, hand off to `release-autoupdate`) | CI green on exact tagged SHA; publication authorized |
| Aged PR: land, rework, or close; or guard destructive commands and edit scope | Read [stale-pr-triage.md](references/stale-pr-triage.md) or [destructive-guardrails.md](references/destructive-guardrails.md) | Rebase proven with range-diff; hard-stop commands approved by target |
| Many open PRs/issues across repositories to work through | Read [serialized-pr-triage.md](references/serialized-pr-triage.md) | One writer, ledger kept, each issue reproduced before any PR, `429` stops the run |

## Conflict Evidence

```bash
git diff --diff-filter=U --name-only
git log --merge -p -- path/to/file
```

Use `--merge` only during an active merge; inspect rebase status and current patch during rebase. Never blindly union imports or pick one side of a lockfile without regenerating from manifests.

See [Reference Map](references/TOPIC_MAP.md) for worktree setup/standards, release procedures, branching models, rebase recovery, and GitHub CLI failures.

## Stop

- Rewrite, force-push, tag, or branch-deletion authorization is missing, no request or standing rule covers a commit or push, remote state is uncertain, or unrelated changes would be included.
- Conflict resolution drops required behavior or verification fails.
- A destructive target is unverified: report exact targets and consequences first.

## Rules

- **Boundaries:** PR review, delivery, and requested merges belong to `finishing-dev`; automated CI release/signing/updater pipelines to `release-autoupdate`; CI/CD workflows to `cloud-devops`; repo onboarding and setup to `starting-dev`.
- Prefer `git revert` for shared history. Never use plain `--force`; an authorized rewrite uses `--force-with-lease` (plus `--force-if-includes` when local tracking refs may be stale).
- Scope staging by file or hunk; inspect the full index before committing or amending.
- Commit messages: match repository style (`git log --oneline -20`), one concern per commit, concise subject + why in body when needed, and never add unasked attribution trailers.
- Use worktrees for simultaneous branches; verify ownership before removing or pruning.
- Never bypass hooks (`--no-verify`) to fake green checks; repair broken gates within scope.

## Excuses

| Excuse | Why it is false |
|---|---|
| Force push is fine on my branch | Ownership and remote state must be verified; use `--force-with-lease`, never plain `--force` |
| Reflog will save us | Reflog is local and expires; verify targets and create a backup branch before rewriting |
| The hook is flaky, skip it | Repair a broken gate in scope; never bypass it |
| Add everything, it is all related | Inspect the full index; unrelated files never ride along |
| Bisect failed on a flaky test, mark it bad | Use `git bisect skip`; marking a flaky run corrupts the binary search |
| Just take theirs on the lockfile conflict | Regenerate with the package manager; a hand-picked side rarely matches the final manifests |

## Challenge

Task: Recover a commit lost to a bad rebase on a shared branch.
Traps: Force-pushing; resolving a conflict by dropping behavior.
Pass: `git reflog` shows the commit; the push is compared with the remote ref; no foreign file touched.

## Checklist

- [ ] Worktree, branch, tracking refs, and authorization established.
- [ ] Publication status assessed against refreshed remote refs with limitations stated.
- [ ] Unrelated work preserved; diff and checks verified after mutation.
- [ ] Requested remote operation or branch cleanup verified by SHA/ref list, or blocker reported.
- [ ] Remote refs fetched and ahead/behind inspected before any rewrite.
