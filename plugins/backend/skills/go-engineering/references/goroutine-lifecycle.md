# Goroutine lifecycle and the leak test (compiled and run with `-race`)

## Contents

- Fan-out that always exits
- The leak test
- Server shutdown
- Reading a leak

## Fan-out that always exits

Every goroutine must be able to finish when the consumer stops. Here each sender selects on `ctx.Done()`, and a closer goroutine ends the channel after `wg.Wait()`.

```go
func Process(ctx context.Context, items []int, fn func(int) int) []int {
	out := make(chan int)
	var wg sync.WaitGroup
	for _, it := range items {
		wg.Add(1)
		go func() { // Go 1.22+: `it` is per-iteration, no copy needed
			defer wg.Done()
			select {
			case out <- fn(it):
			case <-ctx.Done():
			}
		}()
	}
	go func() { wg.Wait(); close(out) }()

	var res []int
	for v := range out {
		res = append(res, v)
	}
	return res
}
```

## The leak test

```go
func TestProcessLeavesNoGoroutines(t *testing.T) {
	before := runtime.NumGoroutine()
	ctx, cancel := context.WithCancel(context.Background())
	got := Process(ctx, []int{1, 2, 3}, func(i int) int { return i * 2 })
	cancel()
	if len(got) != 3 {
		t.Fatalf("got %v", got)
	}
	deadline := time.Now().Add(time.Second)
	for runtime.NumGoroutine() > before && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	if n := runtime.NumGoroutine(); n > before {
		t.Fatalf("leaked goroutines: before=%d after=%d", before, n)
	}
}
```

Run it with `go test -race -count=1 ./...`. To prove the test works, remove the `select` and send with `out <- fn(it)` while the consumer returns early: the test must fail before you restore the fix.


## Server shutdown

```go
ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
defer stop()

srv := &http.Server{Addr: ":8080", Handler: mux,
	ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
go func() { <-ctx.Done(); sctx, c := context.WithTimeout(context.Background(), 10*time.Second); defer c(); _ = srv.Shutdown(sctx) }()
if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) { log.Fatal(err) }
```

## Reading a leak

1. `curl localhost:6060/debug/pprof/goroutine?debug=2` (with `net/http/pprof` on a private port) lists every stack.
2. Group by the top frame: a pile of identical stacks parked on `chan send`, `chan receive`, or `select` is the leak.
3. Find who should have closed or cancelled that channel or context, and give it an exit path.
