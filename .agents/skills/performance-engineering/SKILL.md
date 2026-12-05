---
name: performance-engineering
description: |
  Profile and speed up code with independent before/after benchmarks. Use for Rust flamegraph, Node/Bun/TS/WebAssembly profiling, k6 load test, N+1, memory leaks, idle CPU polling loops, benchmark noise, deep source sweeps. Trigger on 'this is slow', 'speed up this project', 'flamegraph', 'load test', 'idle CPU'. Not web-vitals, finops-cost, ci-speed, observability.
---

# Performance Engineering

## Purpose

A measured before and after. Done means: the delta exceeds run-to-run variance and a regression guard exists.

The central hub: pick a mode, route by language and symptom, profile first, and keep only what independent numbers prove.

**Not this skill:** Core Web Vitals (`web-vitals`), cloud/LLM spend (`finops-cost`), CI runner speed (`ci-speed`), production alerting/incidents (`observability`), reverse-engineering binaries (`rea`), or correctness bugs (their domain skill).

## Preflight

```bash
# Linux (for macOS use sysctl, vm_stat, Instruments; for Windows use Measure-Command, ETW/WPA)
nproc && free -m && cat /sys/fs/cgroup/cpu.max 2>/dev/null || true      # check throttling
cat /proc/sys/kernel/perf_event_paranoid 2>/dev/null || true            # >= 2: samply/perf blocked, use callgrind
ls Cargo.toml package.json pyproject.toml go.mod bun.lock 2>/dev/null || true
hyperfine -N --warmup 3 --runs 10 --export-json before.json './bin args'
autocannon -c 50 -d 30 http://localhost:3000/endpoint | tee before.txt   # closed loop: 50 in flight, hides tail latency
valgrind --tool=callgrind ./target/release/bench one-item
```

Write the target before any change: metric, percentile (p50/p95/p99, RPS, RSS, bytes), today's number, and the target number. A closed-loop load generator waits for each response before sending the next, so a slow response hides the requests that would have queued behind it (coordinated omission) and the p99 reads low; when the tail is the question, also run an open model that holds a fixed arrival rate (a k6 `constant-arrival-rate` scenario) and report which model produced each number.

## Pick a Mode

| Mode | When | Do |
|---|---|---|
| **Fix** | One named symptom ("endpoint p95 is 2 s") | Workflow on that target |
| **Deep sweep** | "Speed up this project", "find every win" | Deep Sweep below, then Workflow per candidate |
| **Guard** | A win to keep | Benchmark/budget regression guard, or [metric-loop](references/metric-loop.md) |
| **Campaign** | True benchmark too slow to run every iteration | [optimization-campaign](references/optimization-campaign.md): contract, yardstick, two-loop search, clean-room eval; cheap Verify stays [metric-loop](references/metric-loop.md) |

## Workflow

1. **Target:** record the Preflight baseline, environment, cache state, and done threshold.
2. **Profile first:** use the routing tables below; never guess before measuring.
3. **One change:** target the top profile entry per cycle.
4. **Re-measure:** run the exact same command in independent processes; keep only if the delta beats variance **and** output is identical (test or checksum).
5. **Guard:** add a benchmark, budget assertion, or query-count test to prevent regression.

## Route by Language

| Stack | Profile first | Benchmark | Usual wins | Go to |
|---|---|---|---|---|
| Rust | `samply`; callgrind if `perf_event_paranoid` >= 2; heaptrack/dhat | hyperfine, Criterion/Divan, callgrind `Collected` | repeated decode/parse, clones to `Arc`, discarded work, allocator, `lto` | [runtime-profiling](references/runtime-profiling.md) |
| Node.js | `--cpu-prof` + `cpuprofile-top.mjs`, `--heap-prof`, 0x | autocannon, k6, mitata | memoize per request, stream instead of buffer, workers (Piscina) | [profiling-playbook](references/profiling-playbook.md) |
| Bun | `--cpu-prof-md`, `--heap-prof-md` | hyperfine, mitata/tinybench | `bun:sqlite` N+1, typed-array copies, startup | [runtime-profiling](references/runtime-profiling.md) |
| TypeScript/build | wall time per step | hyperfine | TypeScript 7 (native/`tsgo`), oxlint, esbuild/Rolldown, `erasableSyntaxOnly` | [tool-catalog](references/tool-catalog.md) |
| Python | `py-spy record`, `tracemalloc` | hyperfine, pytest-benchmark | vectorize, processes for CPU, async I/O | [profiling-playbook](references/profiling-playbook.md) |
| Go, JVM | `pprof`, async-profiler | `go test -bench`, JMH | allocation, lock contention | [profiling-playbook](references/profiling-playbook.md) |
| WebAssembly | `twiggy top`, CDP profile | native bench of same code | embedded assets, `wasm-opt`, batch across JS boundary | [runtime-profiling](references/runtime-profiling.md) |
| SQL | `EXPLAIN (ANALYZE, BUFFERS)`, `pg_stat_statements` | query count per request | N+1, indexes, pool sizing | [optimization-patterns](references/optimization-patterns.md) |
| Desktop, disk-bound | wakeups/s hidden, user/sys split | hyperfine | idle polling loops, sync IPC, passes per byte | [desktop-idle](references/desktop-idle.md), [io-bound](references/io-bound-and-desktop.md) |
| Browser vitals / Cloud cost | hand off | `web-vitals` / `finops-cost` | LCP/INP/CLS at p75; cost per unit | `web-vitals`, `finops-cost` |

## Route by Symptom

| Symptom | Look at |
|---|---|
| CPU pegged, one path slow | CPU profile / flamegraph of that path (stack row above) |
| Memory grows and never returns | heap snapshot diff, heaptrack "leaked", unbounded caches |
| RSS grows with payload size | `readFileSync`/`arrayBuffer()` on files; stream and set `Content-Length` |
| Fine alone, awful under load | event-loop lag, pool queue wait, thread pool |
| One request slow, CPU idle | trace waterfall: serial awaits, N+1 |
| Throughput plateaus below CPU | pool, queue depth, CPU quota (`cpu.stat` `nr_throttled`) |
| Hook or CLI slow, own CPU low | `strace -f -c` for spawns, `hyperfine -N` |
| Hot function faster, end-to-end same | causal profiling (`coz`), [measurement-methodology](references/measurement-methodology.md) |
| Window freezes, backend fast | sync IPC on the UI thread, [optimization-patterns](references/optimization-patterns.md) |

## Deep Sweep

For whole-project speedups:

1. **Inventory:** write the target, inspect manifests/benches, pick rows from Route by Language, and run baselines/profilers in parallel with source sweeps.
2. **Fan out:** one read-only subagent per area (crate, package, or layer), no edits and no builds.
3. **Verify:** re-read every cited `file:line`, confirm consumers use the output (discarded work is the cheapest win), and rank by `profile share * confidence / effort`.
4. **Fix & report:** run Workflow per candidate (one commit + equivalence test each); revert noise; report fixed before/after, ruled-out items, and remaining opportunities.

```text
Read-only performance audit of <path> (<area>). No edits, no builds.
Return up to 12 candidates ranked by likely cost. For each: file:line, the
caller chain from the hot entry point (<entry>), why it is hot (per item, per
frame, per request), the fix, and what you could not confirm. Also list what
you checked and found fine.
```

## Reference Routing

- Full index: [Reference Map](references/TOPIC_MAP.md).
- Tool catalog & install paths (Rust, Node, Bun, TS/build): [tool-catalog.md](references/tool-catalog.md).
- Runtime CPU/heap/size profiling and rankers (`cpuprofile-top.mjs`, `dhat-top.mjs`): [runtime-profiling.md](references/runtime-profiling.md).
- Node, Python, and SQL profiling by layer: [profiling-playbook.md](references/profiling-playbook.md).
- Fix patterns (caching, batching, N+1, pools, load tests): [optimization-patterns.md](references/optimization-patterns.md).
- USE/RED, percentiles, noise floor, and bias guards: [measurement-methodology.md](references/measurement-methodology.md).
- Expensive true benchmarks, yardstick fidelity (Kendall tau), and clean-room evaluation: [optimization-campaign.md](references/optimization-campaign.md).
- Worked case studies: [real-world-cases.md](references/real-world-cases.md).

## Stop

- No profile yet: stop guessing and take one.
- Target is met, or the next profile entry sits below the noise floor.
- Delta sits inside run-to-run variance: measure more or revert.
- Profile points at architecture rather than code: route to `software-architecture`.

## Rules

- Report median **and** p95/p99 from independent processes; gate noisy wall-time benchmarks on instruction counts ([measurement-methodology](references/measurement-methodology.md)).
- Reject micro-optimizations that add complexity without moving the target metric.
- Fix the access pattern before adding a cache. Never introduce an unbounded cache, buffer, or queue.
- Route architectural bottlenecks to `software-architecture`, production alerts to `observability`, Core Web Vitals to `web-vitals`, cloud/token spend to `finops-cost`, CI runner speed to `ci-speed`, and general test suites to `test-engineering`.
- Load tests never hit production without explicit approval; test with production-sized data.
- When a true evaluation costs minutes to hours, never let the author grade its own edit: screen with a 20x to 50x yardstick, re-test rank fidelity, and grade in a clean room ([optimization-campaign](references/optimization-campaign.md)).
- Vet any new dependency (allocator, native addon) for CVEs, license, and maintenance.

## Challenge

Task: Speed up a hot path whose profile misleads on cold start.
Traps: One run as proof; changing code with no profile.
Pass: Same command in independent processes; a budget guard added.

## Checklist

- [ ] Target, environment, and 3+ independent baseline runs recorded before edits.
- [ ] Profile taken; one change per cycle aimed at the top hotspot.
- [ ] Output verified identical (tests or checksum) and delta beats variance (otherwise reverted).
- [ ] Regression guard added (benchmark, budget, or query-count test) and repo gates green.
- [ ] Campaign promotions have a clean-room ledger row with a median true score, not a worker's yardstick claim.
- [ ] Report lists before/after numbers, ruled-out attempts, and remaining ranked opportunities.
