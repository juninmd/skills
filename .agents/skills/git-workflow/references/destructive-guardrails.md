# Destructive Command Guardrails

Open when a session will run shell commands near data or history that cannot be recovered, or when debugging must not spill edits into unrelated directories.

## Contents

- Tiers
- Edit Boundary
- Exceptions
- Rules
- Checklist

## Tiers

| Tier | Examples | Behavior |
|---|---|---|
| Hard stop | `rm -rf` on a broad path, `DROP TABLE`, `git push --force`, `git reset --hard`, `kubectl delete`, `terraform destroy` | Refuse until the exact target and consequence are written out and approved |
| Warn | Recursive deletes of a named build folder, `git clean`, `git checkout -- .`, truncating a file | Print the target, then proceed only when the person confirms or the target is a known disposable path |
| Free | Reads, listing, dry runs, `--dry-run` variants | No prompt |

Match on the real command after alias and wrapper expansion, not on the first word. A destructive command inside `sh -c`, a pipe, or a loop is the same command.

## Edit Boundary

While debugging, name one directory as the writable zone. Any edit, write, or notebook change outside it is blocked until the zone is widened on purpose.

1. Resolve the path to its absolute form before comparing, so `..` and symlinks cannot escape.
2. Keep the zone in session state, not in a file the agent can silently rewrite.
3. Widening the zone is a separate, visible step.

This stops the common failure of "fixing" a bug by editing the code that merely reports it.

## Exceptions

- Deleting a folder the same session created and the build tool regenerates is routine; list it in the project config as an allowed pattern.
- Project patterns may only add stricter rules, never relax the hard-stop tier.

## Rules

- Prefer a dry run, then the real command, over asking in the abstract.
- A guard that can be disabled by the thing it guards is advice, not a guard; enforce through the harness (hooks, permission prompts) when one exists.
- Windows shells need their own patterns (`Remove-Item -Recurse -Force`, `del /s`); do not assume POSIX spellings.

## Checklist

- [ ] Every destructive command classified by tier before it runs
- [ ] Hard-stop commands carry an explicit target and an approval
- [ ] Debug sessions have a named writable zone with resolved paths
- [ ] Exceptions only add rules, never remove them
