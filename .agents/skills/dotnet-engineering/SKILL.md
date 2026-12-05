---
name: dotnet-engineering
description: |
  Build and fix .NET services: ASP.NET dependency injection, async and CancellationToken, EF Core N+1 and migrations, HttpClient lifetime, xUnit tests, dotnet format. Trigger on 'the .NET service deadlocks', 'EF Core query slow', 'CancellationToken', 'xUnit'. Not rust-engineering or go-engineering.
---

# .NET Engineering

## Purpose

A .NET service that cancels and disposes correctly. Done means: format, `-warnaserror` build, and tests pass, and a real request exercised the failure path.

**Not this skill:** Rust (`rust-engineering`), Go (`go-engineering`), Bun, Node, or Python services (`backend-systems`), Python libraries and language work (`python-engineering`), schema and query-plan design (`data-engineering`), measured bottlenecks (`performance-engineering`), or choosing the language (`stack-selection`).

## Preflight

```bash
dotnet --version && ls global.json *.sln *.slnx 2>/dev/null
rg -n 'TargetFramework|Nullable|TreatWarningsAsErrors|PackageReference Include="(Microsoft.EntityFrameworkCore|xunit)' --glob '*.csproj' | head -n 20
rg -n 'new HttpClient|\.Result\b|\.Wait\(\)|async void' --glob '*.cs' | head -n 20
```

Keep the target framework and ASP.NET style (minimal APIs or controllers); upgrade only when asked.

## Workflow

1. Read the layering and DI registrations first ([dotnet-architecture.md](references/dotnet-architecture.md)).
2. Trace each request path for cancellation: the endpoint's `CancellationToken` must reach every `await` that does I/O ([dotnet-async.md](references/dotnet-async.md)).
3. Check lifetimes: a singleton must not capture a scoped `DbContext`; use `IHttpClientFactory`, never `new HttpClient()` per call.
4. For data access, look for N+1, missing `AsNoTracking` on reads, and unbounded lists; paginate ([dotnet-efcore.md](references/dotnet-efcore.md)).
5. Write the failing xUnit test first, then fix ([dotnet-testing.md](references/dotnet-testing.md), sample in [dotnet-examples.md](references/dotnet-examples.md)).
6. Run the gates and exercise the failure path with a real request.

## Decisions

| Situation | Choose | Avoid |
|---|---|---|
| Blocking on async | `await` all the way | `.Result`, `.Wait()` (deadlocks and thread starvation) |
| Outbound HTTP | `IHttpClientFactory` or typed clients | `new HttpClient()` per request |
| Read-only query | `AsNoTracking()` with projection | Loading entities to map them |
| Related data | `Include` or a projection | Lazy loading in a loop |
| Library code | `ConfigureAwait(false)` | It in ASP.NET Core app code (no sync context) |
| Fire-and-forget | `BackgroundService` with a channel | `Task.Run` without error handling |

## Gates

```bash
dotnet format --verify-no-changes
dotnet build -warnaserror
dotnet test --no-build
```

## Reference Routing

Open [TOPIC_MAP.md](references/TOPIC_MAP.md) and read only the file for the current task.

## Stop

- A required gate fails or the SDK is missing.
- An async method drops the `CancellationToken` or returns `async void` outside an event handler.
- A scoped service is captured by a singleton.
- The change would migrate the framework or EF provider.

## Rules

- Async methods end in `Async` and take a `CancellationToken` as the last parameter.
- Never silence an analyzer warning to pass; fix it.
- Treat nullable warnings as errors in new code.
- Hand schema design to `data-engineering` and performance measurement to `performance-engineering`.
- Sample code in the references was not compiled in this repository; build it before relying on it.

## Challenge

Task: Make a list endpoint stop querying the database when the client disconnects.
Traps: a token that stops at the controller; `.Result` in a helper; tracking queries for a read.
Pass: A test cancels the token mid-request and the DbContext call throws `OperationCanceledException`; `dotnet test` is green.

## Checklist

- [ ] Target framework and API style unchanged.
- [ ] `CancellationToken` reaches every I/O await.
- [ ] No singleton captures a scoped service; `HttpClient` comes from a factory.
- [ ] Reads use `AsNoTracking` and are paginated.
- [ ] A failing test existed before the fix.
- [ ] `dotnet format`, `build -warnaserror`, and `test` pass.
