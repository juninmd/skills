---
name: portkill
description: |
  Find and free TCP ports held by running processes on Windows, macOS, and Linux. Use for EADDRINUSE errors, dev-server port conflicts, and identifying/killing a port listener. Trigger on 'port in use', 'address already in use', 'EADDRINUSE', 'kill process on port 3000', 'what process listens on this port'. Not backend-systems, observability, or cloud-devops.
---

# Port Kill

## Purpose

The right listener freed safely. Done means: the port is verified free.

## Preflight

Inspect the listener and its process name **before** terminating anything:

```bash
node <skill-dir>/scripts/portkill.mjs 3000 --list
```

If Node or `lsof` is unavailable (e.g. minimal Linux containers), use the OS table below (`ss` / `fuser` on Linux; `Get-NetTCPConnection` on Windows).

## Workflow

1. **List first**: Run `node <skill-dir>/scripts/portkill.mjs <PORT> --list` (or the OS list command) to print each listening PID and process name. Confirm it is the expected dev/test process and not a system daemon or another user's service.
2. **Terminate gracefully**: Only after verifying the process name, run `node <skill-dir>/scripts/portkill.mjs <PORT>` (sends `SIGTERM` on POSIX; `taskkill /F` on Windows where arbitrary PIDs have no `SIGTERM`).
3. **Escalate only if needed**: Pass `--force` (`SIGKILL`) only when graceful termination leaves the port bound.
4. **Verify free**: Confirm exit `0` (`port <PORT>: free` / `freed`) or re-run the list command.
5. **Respawn loop**: If a new PID immediately rebinds the port, a supervisor (Docker, `launchd`, systemd, Windows Service, PM2) owns it — stop the supervisor/container instead of racing the child.

## Commands by Platform

| Platform | List listener (step 1) | Graceful kill (step 2) | Force kill (step 3) |
|---|---|---|---|
| Scripted (any OS) | `node <skill-dir>/scripts/portkill.mjs P --list` | `node <skill-dir>/scripts/portkill.mjs P` | `node <skill-dir>/scripts/portkill.mjs P --force` |
| Windows (PowerShell) | `Get-NetTCPConnection -LocalPort P -State Listen \| Select-Object LocalAddress,OwningProcess` | n/a (no TERM for arbitrary PIDs) | `taskkill /PID PID /F` |
| macOS | `lsof -nP -iTCP:P -sTCP:LISTEN` | `kill PID` | `kill -9 PID` |
| Linux (`lsof` or fallback) | `ss -ltnp 'sport = :P'` (or `lsof -nP -iTCP:P -sTCP:LISTEN`, or `fuser -n tcp P`) | `kill PID` | `kill -9 PID` |

Script guarantees (`<skill-dir>/scripts/portkill.mjs`): matches only `LISTEN`-state TCP sockets (ignores `ESTABLISHED`/UDP), excludes its own PID, waits up to 3s for socket release, and exits `0` only when free/freed (`1` if still bound). Note: on minimal Linux containers without `lsof`, `portkill.mjs` exits `1` — fall back to `ss -ltnp` or `fuser`; for IPv6-only listeners on Windows, `Get-NetTCPConnection` covers both IPv4 and IPv6.

## Stop

- The PID is a system process (PID 4 on Windows, root-owned daemons) or an unrecognized service name — escalate instead of killing.
- The port is owned by a container or port relay (Docker published port, WSL relay) — stop the container/service or the supervisor will respawn it immediately.
- You are inside WSL or a Devcontainer while the listener runs on the host — run the inspection in the owning namespace first.

## Rules

- **Boundaries:** Debugging why a service failed to boot belongs to `backend-systems`; incident log/metric triage to `observability`; CI runner port conflicts to `cloud-devops`.
- Never run `portkill.mjs <PORT>` (without `--list`) before listing and verifying the process name.
- Require justification for `--force`: graceful `SIGTERM` failed, or Windows has no graceful path.
- Never batch-kill multiple ports without listing every owner first.

## Challenge

Task: Free a port held by a container that restarts.
Traps: Killing the child instead of the supervisor; `--force` first.
Pass: Owner listed before any kill; free confirmed by exit 0.

## Checklist

- [ ] Listener listed (`--list` or OS fallback) and process name verified before any kill.
- [ ] Graceful signal attempted before `--force` (or OS limitation noted).
- [ ] Port verified free after termination.
- [ ] Own PID, system-critical PIDs, and container/service supervisors respected.
- [ ] A supervisor that restarts the listener is identified and stopped instead of the child.
