# .NET Service Constraints & Traps

Pre-edit constraints for modern .NET (8+) backend services.

## 1. API Surface & Project Layout

- Prefer **Minimal APIs** with typed results (`Results<Ok<T>, NotFound, ValidationProblem>`) and endpoint groups for new HTTP services; preserve Controllers where an existing service standardizes on them.
- Organize by vertical feature slice or clear Domain / Application / Infrastructure / API boundaries without pass-through repository wrappers that hide EF Core capabilities.
- Enable `<Nullable>enable</Nullable>` and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` in `Directory.Build.props` or `.csproj`.

## 2. DI Lifetimes, DbContext & Streaming Traps

| Trap | Failure mode | Fix |
|---|---|---|
| Capturing `Scoped` (`DbContext`) in a `Singleton` | Cross-request state corruption and thread-safety crashes | Enable `ValidateScopes` + `ValidateOnBuild`; use `IDbContextFactory<T>` or `IServiceScopeFactory` inside singletons and `BackgroundService` |
| `DbContext` allocation churn on hot paths | High GC pressure per request | Use `AddDbContextPool<T>` when the context holds no per-request constructor state |
| Buffering large queries with `ToListAsync()` | LOH allocations and OOM spikes | Stream with `IAsyncEnumerable<T>` (`AsAsyncEnumerable()`) and `[EnumeratorCancellation] CancellationToken` |
| `new HttpClient()` per request | `TIME_WAIT` socket exhaustion | Register typed/named clients via `IHttpClientFactory` with resilience handlers (timeouts, bounded retries) |
| Direct `DateTime.UtcNow` / `Task.Delay` | Flaky, slow time-dependent tests | Inject `TimeProvider` and swap `FakeTimeProvider` in tests |

## 3. Native AOT, Performance & Service Defaults

- Use source-generated `System.Text.Json` (`JsonSerializerContext`) and `[LoggerMessage]` source generators on high-throughput or Native AOT services to avoid reflection overhead and trim warnings.
- When using .NET Aspire or shared service defaults, wire OpenTelemetry traces/metrics, `/health` + `/alive` endpoints, and graceful `IHostApplicationLifetime` shutdown.
- Validate all external payloads at the endpoint boundary; never log tokens, connection strings, or PII.

## 4. Quality Gates

```bash
dotnet format --verify-no-changes
dotnet build -warnaserror
dotnet test --no-build
```
