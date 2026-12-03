# CI Failure Triage

Open when a job is red and the cause is not obvious from the check name. Read the failing step first, then match the signature; the fix follows from the class.

## Contents

- Read the Right Lines
- Classes and Signatures
- Language and Toolchain Signatures
- Flake Protocol
- Green Locally, Red in CI
- Permission and Secret Failures
- Capacity Failures
- What Not to Conclude

## Read the Right Lines

`gh run view <run-id>` gives the summary; `--log-failed` gives the failing steps only, grouped by job. Start there.

```bash
gh pr checks <number> --json name,state,bucket,link
gh run view <run-id> --log-failed | head -60
gh run view <run-id> --log-failed | rg -n "error|Error:|FAIL|Traceback|exit code|Cannot find" | head -40
```

The first error in the step is usually the cause; later ones are fallout. A stack trace with a `node_modules/` frame points at install or build, not at your diff. A step that fails in two seconds never ran the test.

## Classes and Signatures

| Signature in the log | Class | First move |
|---|---|---|
| `The runner has received a shutdown signal`, `Lost communication with the server` | Transient | Rerun the same SHA |
| `429`, `503`, `ECONNRESET`, `Could not resolve host` | Transient | Rerun once; if it repeats, check the vendor status |
| `The operation was canceled` with a newer run for the same SHA | Superseded | Wait for the newer run; do not rerun |
| `The operation was canceled` with no newer run | Capacity or manual | Red, not superseded: read the cancel reason (timeout, fail-fast, manual stop) |
| Same test fails, passes on rerun | Flake | Rerun once, then apply finishing-dev's flaky-versus-red rule |
| `error TSxxxx`, `error[E0308]`, `mypy: error`, `SyntaxError` | Diff defect | Reproduce locally, fix the code |
| `eslint`, `ruff`, `gofmt`, `prettier --check` | Diff defect | Run the repo's fixer, commit |
| `npm ERR! ERESOLVE`, `pnpm-lock.yaml is out of date` | Supply chain | Regenerate with the owning manager |
| `Resource not accessible by integration`, `403`, `Bad credentials` | Permission | Stop; report the scope |
| `secret not found`, `Input required and not supplied` | Config | Fix the workflow reference or report the missing secret |
| `workflow is not valid`, `Unexpected value`, unknown action | Config | `actionlint`, then fix or delegate |
| `Killed`, `JavaScript heap out of memory`, `No space left` | Capacity | Narrow or raise the limit with a measurement |
| `ETIMEDOUT` in the test itself, `waiting for localhost` | Capacity or service | Check the service container and the port |

## Language and Toolchain Signatures

- **Node**: `ERR_MODULE_NOT_FOUND` on a relative import usually means an ESM `.js` extension or a build that ran before the type step; `Cannot find module 'x'` after install means a phantom dependency.
- **Python**: `ModuleNotFoundError` after `pip install -e .` is packaging, not code; `asyncpg`/event-loop errors are test isolation.
- **Go**: first line of a build failure names the package; the rest is fallout.
- **Rust**: `error[E0432]` is an import, `error[E0277]` is a trait bound; `linker not found` is the runner image.
- **.NET**: `NU1101` is a feed/permission problem, not a compile error.
- **Docker**: a failing `RUN` line numbers the layer; a pull rate limit reads as a registry `429`.

## Flake Protocol

A flake is a test that does not depend on this diff. Prove it before you name it:

1. Rerun the same SHA. A green rerun is evidence of nondeterminism, not of correctness.
2. Run the test locally at the same commit. Red locally means it is not flaky.
3. Look for the usual sources: wall-clock and timezone, ordering and shared state, network and port reuse, sleeps, fixture leakage, parallelism.
4. Fix the nondeterminism when it is cheap: fake the clock, seed the RNG, await the promise, close the server. That is the real repair.
5. When the fix is out of scope, link the tracked flake issue in the report and leave the test in place. Deleting it, or skipping a test that is not a proven flake, is masking: the owner decides whether the green counts, under finishing-dev's flaky-versus-red rule.

A test that fails only in CI on every run is not flaky; it is an environment difference. See the next section.

## Green Locally, Red in CI

Compare the two environments before editing code:

| Difference | Check |
|---|---|
| Version | `node --version`, `.nvmrc`, `engines`, lockfile, `python-version` in the workflow |
| Env vars | The workflow's `env:` and repository variables the test reads |
| Filesystem | Case sensitivity, path separators, trailing slashes |
| Locale and clock | `TZ`, `LANG`, `LC_ALL`; tests that assume a local date |
| Services | Database, cache, and network access; the CI container may not reach localhost |
| Parallelism | `--workers`, shard counts, and tests that share a port or a file |
| Caches | A stale cache restoring an old build; `--no-cache` once isolates it |

## Permission and Secret Failures

These are not code defects and no diff fixes them.

- `Resource not accessible by integration` on a fork PR is a trust-boundary decision, not a diff defect. `pull_request_target` would give the base repository's secrets to untrusted PR code (the classic pwn-request); never propose or add it. A maintainer-run workflow is the owner's call. Report the failing job and stop.
- `Bad credentials` in CI means the token secret is missing or expired; ask for the secret, never commit one.
- OIDC failures name the audience or subject claim; the fix is in the trust policy, not in the repository.
- A secret added to the repository is still absent from a PR from a fork. Report it rather than working around it.

## Capacity Failures

Timeouts and OOM are measurements waiting to happen:

- Reproduce the load locally with the same data size.
- Check the runner class, memory limit, and test shard count.
- Fix the work, not only the limit: a suite that grew 10x should split, not just double the timeout.
- A test that waits on a fixed `sleep` is a design defect; wait on the condition.
- After raising a limit, state the number that justified it. "It passed with a bigger box" is not a diagnosis.

## Two Fixes Failed

When two successive fixes for the same failure did not turn it green, stop patching.

1. Write down the assumption both fixes shared ("the cache is stale", "the runner has network").
2. Test that assumption directly with a read-only command or a minimal rerun.
3. Only then choose the next fix, from what the test showed.

A third guess built on the same assumption repeats the first two.

## What Not to Conclude

- A red check is not proof the diff is wrong, and a green check is not proof it is right.
- One passing rerun does not clear a flake; it only tells you the failure is nondeterministic.
- `--required` alone does not mean every optional check passed.
- A cancelled run says nothing by itself: check whether a newer run for the same SHA superseded it, otherwise read why it was cancelled.
- Two different jobs failing at once are usually one cause; look for the shared step before treating them as separate.
