# Retirement Governance

Owned by `refactoring`; this file is not a standalone skill. It decides whether old code, fallbacks, duplicate owners, and legacy paths are deleted, kept under an expiring exception, or protected until an authorized person confirms destruction.

Reachability proof tells you what can be removed. This policy tells you what you are allowed to remove and what must survive.

## Contents

- Decision Policy
- Target Classification
- Duplicate Owners and Legacy Paths
- Data Destruction Guard
- Stop
- Rules
- Checklist

## Decision Policy

Pick exactly one policy per target and record why.

| Policy | Applies to | Required condition | Default? |
|---|---|---|---|
| `delete-first` | Dead, unreferenced, or superseded internal code and duplicate owners | Reachability proven across callers, reflection, string/DI dispatch, feature flags, scheduled jobs, and one full traffic cycle when running | Yes, for internal code |
| `compat-exception` | A published contract or named external consumer still depends on the old path | Written justification naming the consumer or contract, evidence of use, migration path, owner, and an observable expiry condition | No |
| `confirmation-first` | Persistent or irreversible state: rows, tables, columns, schemas, keys, objects, buckets, external resources, or shared caches that cannot be rebuilt cheaply | Explicit narrow confirmation from an authorized owner plus a tested restore or an accepted irreversible decision | Mandatory for this class |

A compatibility exception without a named consumer, owner, and expiry condition is a keep decision hiding as cleanup. An expiry condition is an observable event or date checked by a test, query, or scheduled audit; "revisit later" is not an expiry. When the expiry condition triggers, remove the path in the next change rather than renewing the exception by default.

## Target Classification

| Target class | Examples | Policy | Minimum proof before action | If proof is missing |
|---|---|---|---|---|
| Internal code | private helpers, internal modules, dead branches, unused exports, local feature flags | `delete-first` | Zero reachable callers across symbol, string, reflection, DI, flags, jobs, and a full traffic cycle where applicable | Keep and investigate; do not guess |
| Public contracts and APIs | exported packages, HTTP endpoints, CLI flags, events, config keys, response schemas, file formats | `compat-exception` while consumers remain; otherwise coordinated removal with migration notes and version boundary | Complete consumer inventory, usage evidence, migration plan, deprecation notice, and removal trigger | Keep, deprecate, and set a removal condition |
| Derived or reproducible state | caches, secondary indexes, materialized views, build outputs, generated snapshots, search projections | `delete-first` after rebuild proof | Verified rebuild command, acceptable rebuild time, and confirmed source of truth elsewhere | Treat as persistent state and use `confirmation-first` |
| Persistent or irreversible state | database rows and columns, object storage, queues, secrets, audit logs, external accounts, shared caches with no source copy | `confirmation-first` | Named target and environment, quantified scope, tested restore or accepted irreversibility, approved rollback plan, and scoped confirmation | Stop; do not execute |

When a target spans classes, the stricter policy wins. For example, dropping a column is persistent state even when its values were derived from another table.

## Duplicate Owners and Legacy Paths

- One concept gets one owner. When two modules implement the same rule, choose the canonical owner from the current contract, migrate every caller in the same wave, and delete the duplicate under `delete-first`.
- A fallback stays only under `compat-exception`: name what breaks without it, who depends on it, and what evidence will prove the fallback is no longer needed. A fallback with no observable usage is dead code.
- A legacy path is not preserved by age or caution alone. It survives only while the evidence that someone still reaches it is current; record the last verification point in the change or its follow-up.
- Never leave an alias or shim with zero remaining users "for compatibility"; that is an unowned duplicate with a permanent maintenance cost.
- Retire the path and its tests, docs, config, flags, and telemetry references together so no half-dead branch remains.

## Data Destruction Guard

Run this guard before any `confirmation-first` action. Read-only checks happen first; destructive execution happens only after the last gate passes.

1. **Name the exact target.** Resolve host, database or bucket, schema, table or key prefix, environment, and candidate version with a read-only query. If the target cannot be named unambiguously, stop.
2. **Quantify scope.** Count affected rows, keys, objects, or resources, capture a bounded sample, and write the exact predicate or object list. No wildcard deletion, unqualified table drop, or `FLUSHALL`-style broad command.
3. **Prove recoverability.** Identify the backup or snapshot covering this target and the restore rehearsal that proves it works. If no restore path exists, label the action irreversible and obtain explicit acceptance of that fact, not just approval of the command.
4. **Obtain scoped confirmation.** Present target, environment, scope, irreversibility, backup or rollback plan, and the exact command. Blanket, earlier, or inferred approval does not cover a new target or a wider scope. In a headless session, halt and report the missing confirmation instead of assuming consent.
5. **Execute with bounds.** Prefer a transaction or dry-run that rolls back, set lock and statement timeouts, batch large deletes with checkpoints, and keep the operation killable. Capture the executed command and its result.
6. **Verify the end state.** Re-read counts, sample integrity, dependent reads, and consumer behavior after the action. Confirm the surviving system reads the new source of truth.

For derived state, step 3 may be satisfied by rebuilding into a disposable target and comparing the result; if the rebuild fails, promote the target to persistent state and restart the guard.

## Stop

- A target cannot be classified or applies to more than one class and the stricter path is not being followed.
- A `compat-exception` lacks a named consumer, owner, migration path, or observable expiry condition.
- A `confirmation-first` action lacks a named target, quantified scope, tested restore or accepted irreversibility, or scoped confirmation.
- The exact destructive predicate or command changes after confirmation.
- A backup exists but has never been restored; a backup is unproven recovery until a restore succeeds.

## Rules

- Default to deleting dead internal code instead of preserving it under an exception.
- Keep evidence that supports the chosen policy with the change; a policy without evidence is a preference.
- Do not combine retirement with a behavior change or unrelated refactor; land the deletion wave separately.
- Never weaken tests or remove assertions merely to make a deletion look clean.
- Treat production telemetry, feature-flag state, and scheduled jobs as reachability evidence only when they cover a full traffic cycle.
- Route persistent schema migration mechanics to `data-engineering`, public API deprecation windows to the owning service skill, and post-deletion verification evidence to a [closeout receipt](../../finishing-dev/references/closeout-receipt.md).
- When in doubt about persistent state, stop and ask; deleting data is not recoverable by review.

## Checklist

- [ ] Each retirement target is classified and assigned one policy: `delete-first`, `compat-exception`, or `confirmation-first`.
- [ ] Reachability proof covers symbols, dynamic dispatch, flags, jobs, and a full traffic cycle where the target runs.
- [ ] Any compatibility exception names consumer or contract, evidence, owner, migration path, and observable expiry.
- [ ] Persistent or irreversible actions passed every Data Destruction Guard gate with scoped confirmation and a tested restore or accepted irreversibility.
- [ ] Duplicate owners and legacy paths were removed with their tests, docs, config, and telemetry references.
- [ ] Post-action counts, dependent reads, and closeout evidence were verified.
