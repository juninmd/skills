# Runner selection and hardware changes

Read after workflow, caching, and test execution waste has been measured and removed: [fixes.md](fixes.md), [causes.md](causes.md), [measuring.md](measuring.md). Hardware multiplies whatever waste remains in the job.

## Contents

- Order of changes
- Runner decision table
- Benchmark method
- Native-architecture builds
- Pre-baked runner images
- Parity and rollback checklist

`M` is the script path defined in [measuring.md](measuring.md). Bigger runners, extra machines, and paid capacity are spend decisions: measure them and hand the numbers and cost to a person instead of changing them silently.

## Order of changes

Optimize the workflow, caching, and test execution before changing hardware.

1. Remove setup, install, and cache waste from the slowest path. A hit-rate fix or pre-baked toolchain usually beats more cores.
2. Run independent checks in parallel and remove empty `needs:` edges; split only work whose own time exceeds the setup it repeats.
3. Add workers inside the job before shards, then shards on existing runners. Balance by recorded test durations and prove every baseline test name ran once across the merged report.
4. Change hardware only when the remaining critical path is measurably CPU, memory, disk, or I/O bound and not queue or setup wait. Re-measure after every change.

## Runner decision table

| Observed in measured runs | Choose | Check first |
|---|---|---|
| One job saturates CPU on the slowest path, setup is small, queue wait is low | Larger runner with more cores or memory | CPU/memory profile, setup share, per-minute price, runner availability |
| Critical path is checkout, install, toolchain, or cache restore | Pre-baked image or cache fix, not a larger runner | Setup share in `split`; cache hit rate |
| Many independent tests in one CPU-bound job, setup is small, plan concurrency has room | More shards balanced by recorded durations | Each shard's boot and setup cost; merged report coverage |
| Waiting share is high and jobs queue at the plan's concurrency limit | Reduce concurrent jobs or raise plan capacity; hardware does not shorten the queue | Waiting share, concurrent job limit, queue timestamps |
| OOM kills, swap, or temporary disk fills | Runner with more memory/temp disk, or split the job | Peak memory and disk evidence, not guessed limits |
| Builds or tests run under cross-architecture emulation | Native-architecture runner for the target platform | Target image platform and step timing |
| Billed minutes or budget is the constraint | Right-size or consolidate, comparing total cost including boot, setup, and queue | Runner-minutes by label and per-minute price |

Bigger runner versus more shards:

- A larger runner pays boot and setup once and speeds one job; more shards cut wall time but every shard pays boot, queue, checkout, toolchain, install, and restore again. Total billed minutes grow with the shard count, rounded up per job.
- Model shard wall time as `boot + queue + setup + max(shard test time)` and total billed time as `shards × (boot + setup + shard test time)`, rounded to billed minutes. Stop adding shards when adding one raises wall time or when setup and waiting shares reach the test share.
- A larger runner can have a longer queue and fewer available machines than standard runners. Check waiting share and p95 as well as the median; no hardware speedup exists if the job queues longer than it saves.
- Rebalance shards from recorded per-file and per-test durations before changing shard count. A matrix leg that is skipped by a step-level `if:` still takes a runner and bills a minute; never add shards or matrix legs just to hide a lagging shard.
- Prove 100% test coverage across shards with `tests`: every baseline test name appears exactly once in the merged reports, with no lost, skipped, or duplicated test.

## Benchmark method

Use separate same-workload cohorts for each side, not a single run:

1. Freeze the workload: same workflow, event, branch class, job names, cache state, dependency lockfile, test inventory, and architecture. Record the commands before fetching so the window is chosen before seeing timings.
2. Fetch comparable runs whose cohort has finished and use at least five successful runs per side; more when available. Runs sharing one busy hour or runner pool move together, so span more than a day where possible and say when the window is shorter.
3. On each side, read `split` (`split --json` for the per-job medians, slowest-path split, and runner-minutes by label). Compare median total, p95/slowest, waiting, setup, running, runner-minutes, and failure counts. Report numbers as printed.
4. Do not pass changed runner labels to `compare`: it times code changes on one runner label and refuses a runner change as not a code speedup. Report a hardware or shard change as separate `split` cohorts with the same test set, or as a follow-up code comparison only once the runner label is fixed on both sides.
5. If either side has fewer than five comparable successful runs, report "not enough runs yet" with the commands instead of claiming a win. If the failure rate rises, stop and name each failure's cause before calling the change faster.

```bash
M="$SKILL_DIR/scripts/measure.mts"
node "$M" fetch --repo OWNER/NAME --workflow ci.yml --event pull_request --limit 150 \
  --created '<=2026-11-20T12:00:00Z' --out .ci-speed/runner-before.jsonl
node "$M" split --in .ci-speed/runner-before.jsonl
```

## Native-architecture builds

Build and test on runners matching the target CPU architecture. Do not build, test, or ship production images under cross-architecture emulation.

- Use a matrix with one native runner per target platform and architecture. Each leg builds, tests, and pushes its own immutable digest; assemble a multi-platform manifest from those native digests and verify the manifest platforms and digests.
- Emulation distorts timing and can hide architecture-specific dependencies, page-size, or syscall behavior. If a target has no native runner, report the missing runner instead of emulating the build; never compare emulated timings against native runs as a speedup.
- Prefer cross-compilation for compiled binaries when practical, but run the target architecture's tests and image smoke check on a native runner.
- Example matrix shape (labels are whatever the repository's runner pool exposes):

```yaml
strategy:
  matrix:
    include:
      - runner-label: linux-x64
        platform: linux/amd64
      - runner-label: linux-arm64
        platform: linux/arm64
runs-on: ${{ matrix.runner-label }}
```

## Pre-baked runner images

Pre-bake a runner image only when measured setup or toolchain time dominates and many jobs use the same OS and versions.

- Build from a version-controlled recipe in CI. Include the OS packages, pinned runtimes, compilers, package-manager tools, and test browsers/tools needed at job start; run a vulnerability scan and keep the image minimal.
- Pin the image by immutable digest in runner or job configuration; never rely on a floating tag. Rebuild through a reviewed change when a tool version, security patch, or OS update changes, and keep the previous digest for rollback.
- Never bake secrets into the image: no tokens, credentials, private registry passwords, cloud keys, `.env` files, or private certificates in build args, layers, or history. Inject short-lived credentials at job runtime (for example, workload identity/OIDC or a secret mount) and verify the image history and filesystem contain none.
- Keep repository checkouts, generated state, and build outputs out of the image; caches still follow the single-writer and hit-rate rules in [fixes.md](fixes.md).
- Verify the image actually cuts setup time with the benchmark method above, and run the same tool-version checks inside the job to prove parity with the baseline runner.

## Parity and rollback checklist

- [ ] Workflow, caching, and test execution were optimized first, and the remaining CPU/memory/queue bound is shown in `split`.
- [ ] Baseline and after are comparable cohorts with at least five successful runs each; run counts, medians, slowest runs, runner-minutes, and failures are printed.
- [ ] Previous runner label, shard count, and image digest are recorded with a one-change rollback; rollback needs no state cleanup.
- [ ] Target architecture is native; multi-arch image platforms and running digests match the built artifacts.
- [ ] Pre-baked image tools match the repository pins, image is referenced by digest, scan is clean, and no secret is in the image history, args, or layers.
- [ ] OS, architecture, environment variables, permissions, network rules, and the full test inventory by name match the baseline (`tests` on the merged reports).
- [ ] Shards are balanced from recorded durations and prove 100% of baseline tests ran exactly once across shards.
- [ ] Paid capacity, budget, and any repository or runner setting have an owner and rollback trigger (failure-rate rise, slower median, longer queue, or higher runner-minutes); roll out to one job or workflow first.
