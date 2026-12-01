# Git Worktree Setup and Verification

Guidelines for selecting and securing worktree directories when worktree isolation is explicitly chosen or accepted by the user (never default).

## 1. Directory Selection Priority
Every worktree lives **inside the repository root**, under `.worktrees/<slug>`. A sibling, parent, or temporary path outside the root is never acceptable, even when an `AGENTS.md` names one.
1. **Standard:** `.worktrees/<slug>` at the repository root, created on first use.
2. **Repository Instructions:** an `AGENTS.md` that names a different location wins only when that location resolves inside the repository root; follow it and report it.
3. **Legacy:** an existing `worktrees/` inside the repository is kept when the project already uses it; never create it new.

## 2. Safety Verification (Critical)
Resolve the path from the repository root and prove it stays there; `git worktree add` escapes silently when given a relative path:
```bash
root=$(git rev-parse --show-toplevel)
path="$root/.worktrees/$SLUG"
case "$path" in "$root"/*) ;; *) echo "worktree path escapes the repository: $path" >&2; exit 1 ;; esac
git check-ignore -q .worktrees
```
**Failure Path:** If NOT ignored, add `.worktrees/` to `.gitignore` and ask before committing it; until then add it to `.git/info/exclude` so it never reaches a commit.

Paths use forward slashes and stay short: on Windows a deep `node_modules` inside a long worktree path can exceed the 260-character limit.

## 3. Quick Reference

| Situation | Action |
|-----------|--------|
| `.worktrees/` exists or not | Use it, creating it if needed (verify ignored) |
| AGENTS.md names another location | Follow it only if the path stays inside the repository root |
| Path lands beside the repository (`../<repo>-x`) | Reject it; use `<root>/.worktrees/<slug>` instead |
| Folder not ignored | `.git/info/exclude` now, `.gitignore` after confirmation |
| Work finished | Suggest removal per [worktree-workflow.md](worktree-workflow.md) |
