# Supervising a headless agent run

## Contents
- Preflight
- Failure table
- Workflow
- Supervisor loops
- Stop
- Rules
- Checklist

## Preflight
```bash
"$AGENT" --version && "$AGENT" --help | grep -iE 'print|timeout|conversation'  # non-interactive mode exists?
ls -t "$LOG_DIR"/*.log | head -1                                               # where the real error text lands
ls -t "$OUT_DIR" | head -3                                                     # current progress marker
```

A headless run needs three things settled before it starts: how it resumes without redoing work, where its errors are actually written, and what observable output proves it is still progressing. Missing the third turns every failure into a silent one.

## Failure table

| Symptom | Cause | Response |
|---|---|---|
| `401 UNAUTHENTICATED` after roughly an hour | access token expired; many CLIs do not refresh in non-interactive mode | relaunch after a short delay (e.g. 90s) so it picks up a fresh token from the credential cache |
| `429 RESOURCE_EXHAUSTED` with JSON `quotaResetTimeStamp` | provider quota exhausted | parse the reset timestamp from the log, sleep past it with a margin, relaunch |
| CLI stdout prose: `quota will reset after <Xh><Ym><Zs>` (e.g. `agy` CLI) | provider quota exhausted without JSON payload | parse the relative duration from prose (`quota will reset after ...`), sleep that duration plus a margin, relaunch |
| 429 that returns immediately after the reset | a second, longer quota window sits behind the short one | treat both the same way: obey whatever reset time the log reports |
| No output and no error for a long stretch | stalled run | fail the watchdog on output age, not on process liveness — a hung process is still alive |
| Dies instantly, no progress, every attempt | launched without a full session context | launch from an authenticated interactive shell, not a background scheduler |

## Workflow
1. Make the job resumable: it must continue from the last completed item, so a relaunch never redoes finished work.
2. Wrap the invocation in a supervisor loop that classifies the exit rather than blindly retrying.
3. On auth failure, wait briefly and relaunch; the delay exists so a refreshed credential lands first.
4. On quota exhaustion, read either the JSON reset timestamp or the CLI prose duration (`quota will reset after ...`) from the log, sleep until it plus a margin, then relaunch.
5. On an unclassified exit, back off and cap the attempts. Endless relaunch of a deterministic failure burns quota for nothing.
6. Watch output age separately from the loop and alert with the last log lines when it goes stale.
7. Record the run boundary: the supervisor dies with its shell, so a new session must be able to tell whether the job finished.

## Supervisor loops

For Linux / macOS (bash):

```bash
attempt=0
while :; do
  "$AGENT" --resume "$JOB_ID" --print "$PROMPT" --timeout 10h >>"$RUN_LOG" 2>&1 && break
  if grep -qiE 'RESOURCE_EXHAUSTED|quota will reset after' "$RUN_LOG"; then
    reset=$(grep -oiE '"[a-z]*resettime[^"]*":"[^"]*"' "$RUN_LOG" | tail -1 | cut -d'"' -f4)
    if [ -n "$reset" ]; then
      wait_s=$(( $(date -d "$reset" +%s) - $(date +%s) + 300 ))
    else
      # Parse prose duration such as "quota will reset after 1h23m45s" or "42m10s"
      prose=$(grep -oiE 'quota will reset after ([0-9]+h)?([0-9]+m)?([0-9]+s)?' "$RUN_LOG" | tail -1)
      h=$(echo "$prose" | grep -oE '[0-9]+h' | tr -d h); m=$(echo "$prose" | grep -oE '[0-9]+m' | tr -d m); s=$(echo "$prose" | grep -oE '[0-9]+s' | tr -d s)
      wait_s=$(( ${h:-0}*3600 + ${m:-0}*60 + ${s:-0} + 300 ))
    fi
    sleep $(( wait_s > 60 ? wait_s : 60 )); attempt=0
  elif grep -q 'UNAUTHENTICATED' "$RUN_LOG"; then
    sleep 90; attempt=0
  else
    attempt=$((attempt+1)); [ "$attempt" -ge 5 ] && break; sleep $((30 * attempt))
  fi
done
```

For Windows (PowerShell):

```powershell
$attempt = 0
while ($true) {
  & $AGENT --resume $JOB_ID --print $PROMPT --timeout 10h *>> $RUN_LOG
  if ($LASTEXITCODE -eq 0) { break }
  $logTail = Get-Content -Path $RUN_LOG -Tail 100 -Raw
  if ($logTail -match 'RESOURCE_EXHAUSTED|quota will reset after') {
    if ($logTail -match '"[a-z]*resettime[^"]*":"([^"]+)"') {
      $resetDate = [DateTimeOffset]::Parse($Matches[1])
      $waitSec = [Math]::Max(60, [int]($resetDate - [DateTimeOffset]::UtcNow).TotalSeconds + 300)
    } elseif ($logTail -match 'quota will reset after (?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?') {
      $h = if ($Matches[1]) { [int]$Matches[1] } else { 0 }
      $m = if ($Matches[2]) { [int]$Matches[2] } else { 0 }
      $s = if ($Matches[3]) { [int]$Matches[3] } else { 0 }
      $waitSec = [Math]::Max(60, ($h * 3600 + $m * 60 + $s) + 300)
    } else {
      $waitSec = 300
    }
    Start-Sleep -Seconds $waitSec
    $attempt = 0
  } elseif ($logTail -match 'UNAUTHENTICATED') {
    Start-Sleep -Seconds 90
    $attempt = 0
  } else {
    $attempt++
    if ($attempt -ge 5) { break }
    Start-Sleep -Seconds (30 * $attempt)
  }
}
```

## Stop
- The same unclassified error repeats past the attempt cap. Report it with the log excerpt; a supervisor is not a fix for a broken job.
- Output is stale past the watchdog threshold. Report the stall rather than killing and relaunching blindly — a partially written artifact can be worse than a stopped run.
- The job is not resumable. Fix that first; supervising a non-resumable job multiplies cost on every relaunch.
- The run would move onto a paid tier to get past a quota wall. That is the user's call, never the supervisor's.

## Rules
- Classify the exit before retrying. Retry-on-anything is how a loop burns a whole quota window on a typo.
- Sleep to the provider's reported reset time (JSON timestamp or prose duration), never to a guessed interval.
- Watchdog on output age, not process liveness.
- Launch from the session shell where credentials are live; a detached scheduler task typically starts without full auth and dies on the first call with no progress.
- The supervisor is bound to the session that started it. Say so, and re-check on the next session instead of assuming it survived.
- Bound every wait and every attempt count — see `cloud-devops`. Designing the agent loop itself is `agent-engineering`.

## Checklist
- [ ] job resumes from the last completed item
- [ ] auth failure and quota exhaustion (JSON timestamp and prose duration) handled distinctly
- [ ] quota sleep derived from the log's reset time plus a margin
- [ ] unclassified failures backed off and capped
- [ ] watchdog on output age, alerting with the log excerpt
- [ ] completion state discoverable by a later session
