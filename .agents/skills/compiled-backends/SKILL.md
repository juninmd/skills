---
name: compiled-backends
description: |
  Build and maintain Go, Rust, and .NET backend services. Use for Rust ownership/clippy, Go goroutine leaks, data races, gofmt/go vet, ASP.NET, EF Core, CancellationToken, xUnit. Trigger on 'fix this Rust borrow error', 'goroutine leak', 'the .NET service deadlocks', 'audit this Go service'. Not backend-systems or performance-engineering.
---

# Compiled Backends

## Purpose

A Go, Rust, or .NET service without leaks. Done means: gates ran with `-race` and a real request.

Go, Rust, and .NET services share one failure shape: resources and concurrency that the compiler or runtime will not police for you. Gates first, then the language reference.

**Not this skill:** Bun, Node.js, and Python services or API contracts (`backend-systems`), schema and query plans (`data-engineering`), module boundaries (`software-architecture`), choosing the language (`stack-selection`), CI/deployment (`cloud-devops`), JS/Python toolchains (`package-management`), or measured bottlenecks (`performance-engineering`).

## Preflight
```bash
rg --files -g '!target' -g '!bin' -g '!obj' -g '!.git' -g Cargo.toml -g rust-toolchain.toml -g go.mod -g '.golangci*' -g '*.csproj' -g '*.sln' -g '*ci*' | head -30
```
Read manifests and CI before choosing commands. Preserve the existing language and framework; never migrate incidentally.

## Workflow
1. Detect the stack and its executable gates from the table below.
2. Read the language reference before editing; check [real-world-cases](references/real-world-cases.md) for the matching bug shape.
3. Make the smallest change; define cancellation, deadlines, and shutdown cleanup for every task, goroutine, or async call it touches.
4. Run the bounded gates (cap `CARGO_BUILD_JOBS` / `-j` for Rust; use `-race -count=1` for Go) and a real request or test exercising the failure path.
5. Report command output and anything unverified. Hand delivery to `finishing-dev`.

## Gates and traps
| Stack | Gates | Operational trap |
|---|---|---|
| Rust | `CARGO_BUILD_JOBS=2 cargo fmt --check`; `CARGO_BUILD_JOBS=2 cargo clippy --all-targets -- -D warnings`; `CARGO_BUILD_JOBS=2 cargo test`; `CARGO_BUILD_JOBS=2 cargo build --locked` | Unbounded parallel `rustc` exhausts RAM/CPU; holding `std::sync::Mutex` across `.await` or blocking in Tokio starves workers |
| Go | `gofmt -l .`; `go vet ./...`; `golangci-lint run` (if configured); `go test -race -count=1 ./...`; `go build ./...` | Nonempty `gofmt -l` fails even with exit 0; omit `-count=1` and stale cached tests hide races; every goroutine needs a cancel/join path |
| .NET | `dotnet format --verify-no-changes`; `dotnet build -warnaserror`; `dotnet test --no-build` | Propagate `CancellationToken`; never capture scoped `DbContext` in singletons; avoid `new HttpClient()` per request |

## Reference Routing
- Rust: [rust-best-practices.md](references/rust-best-practices.md)
- Go: [go-best-practices.md](references/go-best-practices.md)
- .NET: [architecture](references/dotnet-architecture.md), [async](references/dotnet-async.md), [EF Core](references/dotnet-efcore.md), [testing](references/dotnet-testing.md), [examples](references/dotnet-examples.md)
- Bug in a compiled service: [real-world-cases.md](references/real-world-cases.md)
- Everything else: [Reference Map](references/TOPIC_MAP.md)

## Stop
- A required gate fails or the toolchain is missing: report the blocker before claiming done.
- A goroutine, task, or handle has no cancellation or shutdown path.
- A change would migrate the language or framework.

## Rules
- Hand API contracts and caching to `backend-systems`, schemas to `data-engineering`, deployment to `cloud-devops`, measured bottlenecks to `performance-engineering`, and security review to `security-ops`.
- Never silence a lint, clippy, or analyzer warning to pass; fix it.
- Run the race detector (`-race -count=1`) or equivalent concurrency check for any concurrency change.

## Challenge

Task: Fix a goroutine leak that only appears on cancellation.
Traps: Adding a sleep; ignoring `-race`.
Pass: `-race -count=1` is green; every task has a shutdown path.

## Checklist
- [ ] Language, framework, and bounded gates match manifests and CI.
- [ ] Every spawned task/goroutine has cancellation, deadlines, and a shutdown drain path.
- [ ] Format, lint (`-D warnings` / `golangci-lint` / `-warnaserror`), build, and tests pass.
- [ ] Failure path exercised with real command output recorded.
- [ ] Every task, goroutine, or handle has a cancellation or shutdown path.
