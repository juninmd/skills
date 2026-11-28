# Go Service Constraints & Traps

Pre-edit constraints for production Go services.

## 1. Layout & Package Boundaries

Follow Go's official flat-first module layout:
- Keep small services flat at module root; split into `cmd/<binary>` for entry points and `internal/<domain>` for private packages only when boundaries are real.
- Avoid the legacy `/pkg` catch-all directory; put shared internal code under `internal/` unless it is a versioned public library.
- Keep package dependencies acyclic and narrow; accept interfaces at the consumer, return concrete types from the producer.

## 2. Concurrency, Context & Graceful Shutdown

| Trap | Failure mode | Fix |
|---|---|---|
| Goroutine without exit path | Memory and FD leak on client disconnect or reload | Pass `context.Context` as first arg; select on `<-ctx.Done()` or tie lifecycle to `errgroup.WithContext` |
| Unclosed `http.Response.Body` | TCP connection leak; `http.Transport` stops reusing sockets | `defer resp.Body.Close()` immediately after `err == nil`, and drain unread bytes when reusing connections |
| Default `http.Server` / `http.Client` | Zero timeouts allow slow-header attacks and hung workers | Always set `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`, and `http.Client.Timeout` |
| Abrupt process exit on `SIGTERM` | Drops in-flight requests and corrupts mid-write state | Use `signal.NotifyContext(ctx, os.Interrupt, syscall.SIGTERM)`, call `srv.Shutdown(shutdownCtx)`, and wait for `errgroup.Wait()` |
| Missing `defer cancel()` | Context timer leaks until deadline expires | Always `defer cancel()` immediately after `context.WithTimeout` / `context.WithCancel` |

## 3. Error Handling & Logging

- Wrap with context using `fmt.Errorf("op %s: %w", id, err)` and inspect with `errors.Is` / `errors.As`.
- Use standard library `log/slog` with structured key-value pairs and request/trace IDs from context; never log credentials or tokens.

## 4. Quality Gates

```bash
test -z "$(gofmt -l .)"
go vet ./...
golangci-lint run          # when .golangci.yml / .golangci.yaml is present
go test -race -count=1 ./...
go build ./...
```

- `gofmt -l .` exits `0` even when files are unformatted; check for empty output.
- `-count=1` disables Go's test cache so race conditions and flaky timing bugs are actually re-executed.
- Keep `.golangci.yml` linters enabled (error checks, static analysis, HTTP body close, and context propagation) rather than suppressing findings with inline ignore directives.

## References
- [Go Documentation](https://go.dev/doc/)
