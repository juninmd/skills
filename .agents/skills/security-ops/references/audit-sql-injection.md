# SQL Injection Detection (Dynamic, Detection-Only)

Open when an authorized defensive check must answer one question about the user's own application: is this parameter injection-prone? This reference is dynamic detection only — it reads and changes no data and stops at the verdict. Static source review, prevention guidance, and remediation live in `authorized-audit.md`; the audit workflow's live-probe prohibition in `audit-workflow.md` still holds for audit runs — this detection window is a separate, separately approved activity.

## Contents

- Safety and authorization gate
- Automated detection profile (operator-run)
- Manual confirmation probes (read nothing, change nothing)
- Recording the finding (masked evidence)
- Remediation
- Retest and closing criteria
- Stop

## Safety and authorization gate

Before any request leaves the machine, confirm every item below. If one is missing, stop and record the gap; a missing gate item is never resolved by probing first.

- **Ownership.** The target application and its backing database are owned or administered by the user's organization. Third-party, customer-shared, or SaaS-hosted components outside that control are out of scope.
- **Written authorization.** A signed scope document (ticket, test plan, or rules-of-engagement memo) names the exact hosts, environments, and parameters in scope, the test window, and an on-call contact who can abort the run.
- **Environment.** Prefer staging with production-like data volume and DBMS version. Production testing requires explicit sign-off in the scope document.
- **Rate budget.** Keep the request rate low and serial. Time-based probes add intentional latency per request; budget for it.
- **Stop at the verdict.** The goal is a yes/no answer — is this parameter injection-prone? No data extraction, no schema enumeration, no OS or file interaction. The moment the verdict is in, stop.
- **Guard hook.** The repository's offensive-tool guard denies agent-launched calls that start scanners and exploitation tools, including `sqlmap`. Never disable, edit, or bypass it: the authorized operator runs the command below by hand, in an isolated lab, against the approved target. The agent prepares the command, records the plan, and reads masked output only. Containment guidance is in `offensive-tool-containment.md`.

## Automated detection profile (operator-run)

Run against one URL and one parameter at a time, with a profile that cannot extract data:

```bash
sqlmap -u "https://staging.example.com/search?q=1" \
  --batch \
  --level=1 \
  --risk=1 \
  --technique=BT \
  --delay=2 \
  --threads=1 \
  -o \
  --output-dir=./sqlmap-evidence
```

| Flag | Why it is in the profile |
|---|---|
| `--batch` | Non-interactive: never prompts and never accepts an interactive escalation path |
| `--level=1` | Minimal payload set against the single named parameter |
| `--risk=1` | Low-risk payloads only: no OR-based or UPDATE-style payloads that could touch rows |
| `--technique=BT` | Boolean and time-based blind only. Excludes error (`E`), union (`U`), and stacked-query (`S`) techniques; stacked queries are the write/execute path, so excluding them removes it |
| `--delay=2` / `--threads=1` | Serial requests two seconds apart; honors the rate budget |

Hard-forbidden flags — never add them, in any mode, for any reason:

```
--dump --dump-all --dump-table --dump-query
--os-shell --os-pwn --os-cmd
--sql-shell --sql-query
--file-read --file-write --file-dest
--common-tables --columns --schema --banner --current-db --current-user
--dns-domain
```

Anything past the initial "parameter is injection-prone" verdict is out of scope. The tool normally stops after confirming the verdict anyway — do not follow it further. If it reports the verdict, keep the console output and the generated session files under `--output-dir` as evidence, mask them per the next section, and move to manual confirmation. Do not let it escalate.

## Manual confirmation probes (read nothing, change nothing)

Use exactly one of these probes. Each proves the backend parses the input as SQL without extracting or modifying anything. Send them from the project's own test client or the operator's dedicated client — never as an improvised one-liner pasted into a shared shell, and never against a target outside the approved window. Record which probe produced the verdict and discard the rest.

**Error trigger.** Submit a value containing a single apostrophe, for example a name like `O'Brien`, in the parameter. A 500 response carrying a raw DBMS message (unterminated string, syntax error near …) shows the apostrophe broke out of a string literal and reached the SQL parser. Raw DBMS errors in client responses are themselves a finding — note it for the remediation step.

**Boolean pair.** Send two requests that differ only in truth value, for example one parameter value that closes a true condition and one that closes a false condition, with everything else identical. Different content, length, or status between the two responses — while the baseline requests are identical — is the boolean-blind signature. This reads no data: it only reflects a conditional the caller controls.

**Measured delay.** Only when the first two probes are inconclusive, and only within the rate budget. Compare the response time of one delay payload against an unmodified baseline request; a consistent delta of the payload's stated duration confirms the time-based signature. One probe; do not loop it. Per-DBMS delay functions differ (`SLEEP` in MySQL, `pg_sleep` in PostgreSQL, `WAITFOR DELAY` in MSSQL); verify the function and syntax against the target DBMS documentation before use, and prefer a boolean-cast form where the platform rejects stacked statements.

## Recording the finding (masked evidence)

Store findings in the internal tracker with evidence scrubbed of anything exploitable:

- Mask host, path, and parameter values: `https://<staging-app>/search?q=<param>`. Keep the structure, drop the exact strings.
- Keep the facts remediation needs: timestamp (UTC), environment, HTTP method, parameter name and position (query/body/header/cookie), DBMS class if an error revealed it (MySQL/PostgreSQL/MSSQL — not the version), the confirmed technique (`boolean` / `time` / `error`), and the proof type (`500-on-quote`, `bool-delta`, `delay vs baseline`).
- Never store payloads that work end-to-end against production, extraction output, schema names, or credentials found incidentally. If the tool's session files contain them, redact before archiving or delete the session files after the ticket is written.
- Severity follows the CVSS-like bands in the Severity triage and confidence section of `authorized-audit.md`: High at minimum; Critical only when the parameter is reachable unauthenticated in production and the evidence is confirmed.

## Remediation

Fix at the query-construction layer with the controls in the SQL injection prevention and remediation section of `authorized-audit.md`: parameterized queries and prepared statements as the primary fix, ORM bound-parameter APIs, allowlists for non-bindable identifiers, boundary validation as defense in depth, a least-privilege database account per `iam-least-privilege.md`, and generic client errors with server-side DBMS logging. Add the defensive regression test that section defines — benign fixtures, query text stays constant, values pass as bound data — with no payloads and no live requests in the project suite.

## Retest and closing criteria

Re-run the exact same detection-only profile from above against the fixed parameter in staging, plus the same manual probe that produced the original verdict. Close the finding only when all three hold:

- the tool reports the parameter as not injection-prone, and
- the apostrophe probe returns no raw DBMS error, and
- the boolean pair produces identical responses, or the delay probe shows no delta.

Attach the before/after masked evidence to the ticket in the Report format and retest shape of `authorized-audit.md` — command, environment, tool version, and a redacted output excerpt — then close. The authorization gate stays standing for every future parameter tested under this reference.

## Stop

- Ownership or written authorization is missing, or the target is a third-party host or production without explicit sign-off.
- The guard hook denies the run and the only proposed path forward is to disable or bypass it.
- The request shifts from a verdict to extraction: schema enumeration, data dumps, OS or file interaction, or any write path.
- A probe would loop, run unthrottled, or exceed the approved test window.
- Session files or console output contain live credentials or working end-to-end payloads: redact or delete them before the evidence leaves the lab.
- The fix cannot be retested with the same profile, or the closing criteria fail after remediation.
