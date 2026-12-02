---
name: bot-engineering
description: |
  Design and operate scheduled monitor and notification bots. Use for dedupe/seen-state, backoff, keyless endpoints, scheduling, Telegram/Discord/WhatsApp delivery, and LLM steps. Trigger on 'a bot that checks this and pings me', 'track prices, releases, or job listings', 'poll this RSS feed', 'duplicate alerts'. Not web-research, radar-ia, or cloud-devops.
---

# Bot Engineering

## Purpose

A bot that never alerts twice. Done means: a restart mid-poll sends no duplicate.

**Not this skill:** one-off research (`web-research`), the AI-ecosystem daily digest (`radar-ia`), or CronJob/K8s manifest mechanics (`cloud-devops`).

## Preflight
Check whether scheduling is already wired externally and whether an in-process timer anti-pattern exists:

```bash
crontab -l 2>/dev/null; kubectl get cronjob 2>/dev/null; ls .github/workflows/*.yml 2>/dev/null
rg -n 'setInterval|node-cron|schedule\(' src/ 2>/dev/null | head -n 20
```

```powershell
Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object TaskPath -eq '\' | Select-Object -First 10 TaskName, State
Get-ChildItem .github/workflows/*.yml -ErrorAction SilentlyContinue
rg -n 'setInterval|node-cron|schedule\(' src/ 2>$null | Select-Object -First 20
```

## Workflow
1. **Identify the source**: keyed API, keyless API, RSS/Atom feed, or HTML page. Hand scraping/escalation mechanics (headless browser, embedded JSON, block detection) to `web-research`; this skill owns the monitor, dedupe, and delivery wrapper.
2. **Design persistent dedupe before writing the poll loop**: key by stable item id, canonical URL, or SHA-256 content hash (never a shifting timestamp or list index) persisted outside process memory:
   - **SQLite**: `INSERT OR IGNORE INTO seen(key, first_seen_at) VALUES (?, ?)` — notify only when `changes() == 1`.
   - **Redis**: `SET seen:<key> 1 NX EX <ttl>` (or `SADD`) — notify only when it returns truthy/1.
3. **Externalize scheduling + add a dead-man's-switch**: run on a CronJob, systemd timer, Windows Task Scheduler, or scheduled CI workflow — never `setInterval`/`node-cron` inside a long-lived process. Ping a heartbeat endpoint (or write a timestamp checked by an external monitor) after each clean run so silent schedule death alerts the operator. Hand manifest YAML to `cloud-devops`.
4. **Rate-limit backoff and circuit breaker per source**: exponential backoff + jitter with a hard cap; parse `Retry-After` whether it is delta-seconds (`120`) or an HTTP-date (`Wed, ... GMT`). For unstable keyless endpoints, trip a circuit breaker after N consecutive failures, emit one operator alert, and fall back or pause rather than hammering.
5. **Deliver within channel limits**: confirm bot membership/admin status and id type (chat vs. user) before shipping, sanitize/split content per platform, and verify delivery from the channel API's HTTP/JSON response.
6. **Optional LLM step**: repair near-JSON and validate against a schema before send, escape channel syntax, and treat schema failure as a skipped cycle. See [LLM-backed bots](references/llm-backed-bots.md) when calling a self-hosted gateway.

## Channel Delivery Constraints

| Channel | Hard constraints & traps |
|---|---|
| Telegram | Escape HTML (`&`, `<`, `>`) or MarkdownV2 reserved chars; 4096-char max; bot must be group/channel admin; supergroup/channel chat-ids are negative (`-100...`) |
| Discord | 2000-char message max (split on paragraph/line boundaries); embeds 4096 description / 6000 total; honor `X-RateLimit-Reset-After` |
| WhatsApp | Cloud API requires pre-approved templates outside the 24h service window; unofficial QR/session clients drop auth silently and need reconnect alerts |

## Stop
- Source has no stable identifier for dedupe (only a mutable timestamp or list position): define a canonical content hash before coding the loop.
- Bot membership/admin status or target chat-id type has not been verified on the target channel.
- About to retry immediately against a source returning 429/403 instead of honoring `Retry-After` and backing off.
- Keyless or undocumented endpoint has no circuit breaker or operator failure alert.

## Rules
- Hand off scraping/escalation mechanics to `web-research` and CronJob/systemd/CI manifest YAML to `cloud-devops`.
- `radar-ia` owns the AI-ecosystem daily digest; other domains (prices, releases, job listings, restocks) belong to this skill.
- Never treat "no exception thrown" as delivery proof; assert on the channel API's response payload/message id.

## Challenge

Task: Restart the bot in the middle of a poll.
Traps: Deduping on a mutable timestamp; retrying immediately on 429.
Pass: State persisted; a second run sends again nothing; dead-man's-switch active.

## Checklist
- [ ] Persistent dedupe store (SQLite/Redis) keyed by a stable id, verified across a simulated restart with zero duplicate alerts.
- [ ] Scheduling runs externally with a dead-man's-switch/heartbeat check for silent failures.
- [ ] `Retry-After` (seconds and HTTP-date), capped jittered backoff, and circuit breaker wired per source.
- [ ] Target channel membership, id type, escaping, and message-length splitting verified via API response.
- [ ] Source classified as keyed API, keyless API, feed, or HTML page before the poll loop is written.
- [ ] LLM step, when present, repairs near-JSON, validates against a schema, and treats schema failure as a skipped cycle.
