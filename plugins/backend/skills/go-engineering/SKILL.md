---
name: go-engineering
description: |
  Build and fix Go services: goroutine leaks, data races, context cancellation, http.Server timeouts, graceful shutdown, errgroup, slog, gofmt, go vet, golangci-lint. Trigger on 'goroutine leak', 'data race', 'go test -race', 'audit this Go service'. Not rust-engineering or dotnet-engineering.
---

# Go Engineering

## Purpose

A Go service with no leaked goroutines. Done means: `go test -race -count=1 ./...` is green and the failure path ran.

**Not this skill:** Rust (`rust-engineering`), .NET (`dotnet-engineering`), Bun, Node, or Python services (`backend-systems`), Python libraries and language work (`python-engineering`), measured bottlenecks (`performance-engineering`), or choosing the language (`stack-selection`).

## Preflight

```bash
go version && head -n 5 go.mod
ls .golangci.y*ml 2>/dev/null; rg -n 'errgroup|slog|net/http/pprof' --glob '*.go' -l | head -n 10
test -z "$(gofmt -l .)" && echo gofmt-clean
```

Keep the module's Go version and layout; do not migrate frameworks incidentally.

## Workflow

1. Detect gates from the manifest and CI; run them once to learn the baseline.
2. For each goroutine the change touches, name who starts it, who stops it, and which `context.Context` carries the cancel ([goroutine-lifecycle.md](references/goroutine-lifecycle.md)).
3. Write the failing test first: a leak test or a `-race` reproduction that fails before the fix.
4. Fix with the simplest ownership: pass `ctx` first, select on `ctx.Done()`, tie groups with `errgroup.WithContext`, `defer cancel()` right after creating a context.
5. Set timeouts on every `http.Server` and `http.Client`; close and drain response bodies.
6. Wrap errors with `%w`, inspect with `errors.Is` and `errors.As`, log with `slog` and request IDs ([go-best-practices.md](references/go-best-practices.md)).
7. Run the gates and record real output.

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| Goroutines with shared failure | `errgroup.WithContext` | Bare `go` with ignored errors |
| Bounded parallelism | `errgroup.SetLimit(n)` or a semaphore channel | One goroutine per input without a cap |
| Shared counter or map | `sync.Mutex`, `atomic`, or confine to one goroutine | Unsynchronized map writes |
| Signal handling | `signal.NotifyContext` plus `srv.Shutdown` | `os.Exit` in a handler |
| Optional config | Functional options or a config struct | Many positional bool params |
| Package layout | Flat module; `cmd/` and `internal/` only when boundaries are real | A catch-all `/pkg` |

## Gates

```bash
test -z "$(gofmt -l .)"       # gofmt -l exits 0 even when files are unformatted
go vet ./...
golangci-lint run             # when configured
go test -race -count=1 ./...  # -count=1 defeats the test cache that hides races
go build ./...
```

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task.

## Stop

- A goroutine has no cancel or join path.
- A required gate fails or `-race` was skipped for a concurrency change.
- A fix adds `time.Sleep` to hide ordering, or an inline `//nolint` without a reason.
- The change would swap the framework or Go major layout.

## Rules

- `context.Context` is the first argument; never store it in a struct.
- Never ignore an error from `Close` on a writer; for readers `defer Close()` is fine.
- Default `http.Client` and `http.Server` have no timeouts: always set them.
- Hand profiling to `performance-engineering` and vulnerability scans to `security-ops`.

## Challenge

Task: Fix a goroutine leak that appears only when the client disconnects.
Traps: adding a sleep; ignoring `-race`; trusting the cached test result.
Pass: A test that fails before the fix and passes after, run with `-race -count=1`; goroutine count returns to baseline.

## Checklist

- [ ] Gates match `go.mod` and CI; baseline recorded.
- [ ] Every goroutine has a start, a stop, and a context.
- [ ] A leak or race test failed before the fix.
- [ ] Servers and clients have timeouts; bodies are closed.
- [ ] Errors are wrapped with `%w`; logs use `slog` without secrets.
- [ ] `gofmt`, `go vet`, and lint pass.
- [ ] `-race -count=1` and the build pass; output recorded.
