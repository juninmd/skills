# performance-engineering Reference Map

Read only the files needed for the current task.

| Reference | Topic / Description |
|---|---|
| [`desktop-idle.md`](desktop-idle.md) | Tauri/Electron/tray apps: counting wakeups while hidden, pausing timers on visibility, throttle vs pause, boot benchmarks under CPU throttle |
| [`io-bound-and-desktop.md`](io-bound-and-desktop.md) | File scanners, hashing, duplicate finders, file managers, and native GUIs: user/sys/real split, passes over data, strace counts, warm vs cold cache |
| [`measurement-methodology.md`](measurement-methodology.md) | USE/RED methods, percentiles vs averages, noise floor guards (warmup, independent processes, Mann-Whitney), layout bias, instruction-count gates, `coz` causal profiling |
| [`metric-loop.md`](metric-loop.md) | Running an unattended, verifiable optimization loop (Goal/Scope/Metric/Verify/Guard) with keep/discard/guard-fail verdicts |
| [`optimization-campaign.md`](optimization-campaign.md) | Campaigns where the true benchmark is too slow to run every iteration: contract and noise floor, target/yardstick co-discovery, two-loop search, Kendall tau fidelity, clean-room evaluation, anti-gaming |
| [`optimization-patterns.md`](optimization-patterns.md) | Fix patterns once profiling names the bottleneck: caching, batching/N+1 collapse, connection pools, concurrency bounds, top-k pruning, async IPC, RegexSet prefilters |
| [`profiling-playbook.md`](profiling-playbook.md) | Per-language profiling commands (Node CPU/heap/event-loop, Python py-spy/cProfile/tracemalloc, SQL EXPLAIN) and N+1 count-assertion tests |
| [`real-world-cases.md`](real-world-cases.md) | Worked perf case studies (ORM N+1, event-loop stall, cache leak, false regression, desktop freeze, hook spawns, instruction-count CI gates) |
| [`runtime-profiling.md`](runtime-profiling.md) | Rust samply/callgrind/dhat, Node/Bun `--cpu-prof`, Wasm `twiggy` and CDP profiles, hyperfine/mitata harnesses, rankers (`cpuprofile-top.mjs`, `dhat-top.mjs`) |
| [`tool-catalog.md`](tool-catalog.md) | Tool per case for Rust, Node, Bun, and TS/build (samply, Criterion, DHAT, Clinic, mitata, TypeScript 7/tsgo, Oxc, Rolldown, SWC, esbuild) with install paths |
