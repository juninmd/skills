---
name: data-engineering
description: |
  Design and diagnose databases, SQL, migrations, Redis, vector search, and analytics. Use for PostgreSQL, MySQL, zero-downtime DDL, query plans, indexes, PITR backups, and pandas profiling. Trigger on 'this query is slow', 'add a migration', 'missing index', 'test our backups'. Not stack-selection, backend-systems, cloud-devops, or security-ops.
---

# Data Engineering

## Purpose

A reversible schema change and a fast query. Done means: EXPLAIN before and after, and a restore that was actually tested.

**Not this skill:** choosing the database or ORM (`stack-selection`), endpoint and service code (`backend-systems`), infra provisioning and deployment (`cloud-devops`), or LGPD/GDPR compliance and PII governance (`security-ops`).

## Preflight
Read-only, always, before forming an opinion.

```sql
SELECT version();
SELECT count(*) FROM pg_stat_activity WHERE state <> 'idle';
SELECT now() - pg_last_xact_replay_timestamp() AS replica_lag;
```

```bash
psql -c "\dt+"                              # table sizes before assuming scale
pg_restore --list backup.dump | head -20    # verify dump integrity before DDL/recovery
```

And the question that decides whether you may act at all: **has a restore (or PITR target) been tested?**

## Workflow
1. Run read-only intake to confirm engine/version, table sizes, active locks, replication lag, and restore status.
2. Test one hypothesis on representative data — never on an empty table, where every plan looks fine.
3. Apply schema changes via the repo's versioned migration tool with `lock_timeout`/`statement_timeout` and `CREATE INDEX CONCURRENTLY` (or online DDL).
4. Verify correctness, rollback, latency (`EXPLAIN (ANALYZE, BUFFERS)`), and replication lag after the change.

## Read-Only Intake

```sql
-- PostgreSQL: the real plan, with heap reads
EXPLAIN (ANALYZE, BUFFERS) <query>;

-- what actually costs time across the workload
SELECT query, calls, total_exec_time, mean_exec_time
  FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 20;

-- who is blocking whom, right now
SELECT l.pid, a.state, a.wait_event_type, now()-a.xact_start AS age, a.query
  FROM pg_locks l JOIN pg_stat_activity a USING (pid)
 WHERE NOT l.granted;

-- bloat and autovacuum falling behind
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum
  FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 20;
```

```bash
redis-cli --stat                  # ops/sec, memory, clients
redis-cli info keyspace           # key counts and TTL coverage
mongosh --eval 'db.currentOp({secs_running:{$gt:5}})'
mysql -e "SELECT VERSION(); SELECT trx_id, trx_started FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5"
```

`EXPLAIN ANALYZE` **runs the statement.** Against `UPDATE`, `DELETE`, or `INSERT` it applies the change — wrap it in a transaction and roll back, or plan the equivalent `SELECT`.

## Locks Are How a Metadata Change Becomes an Outage
`ALTER TABLE` takes an exclusive lock. Behind one long transaction it queues — and every query arriving after it queues behind *that*. The table is now unavailable while nothing appears to be running.

```sql
SET lock_timeout = '3s';        -- fail fast instead of blocking traffic
SET statement_timeout = '30s';
```

Check `pg_stat_activity` for long transactions first. MySQL has the same queue on its metadata lock: `SET SESSION lock_wait_timeout = 5` and check `information_schema.innodb_trx`. Build indexes with `CREATE INDEX CONCURRENTLY` on a live table; the plain form holds a write lock for the whole build.

## Symptom Routing

| Symptom | First evidence | Usual cause |
|---|---|---|
| One query slow, others fine | `EXPLAIN (ANALYZE, BUFFERS)` | missing or unusable index; stale statistics |
| Everything slow at once | `pg_stat_activity` waits | lock contention, or a saturated connection pool |
| Writes hang, reads fine | `pg_locks` not granted | DDL queued behind a long transaction |
| Table grows, queries degrade | `n_dead_tup` vs `last_autovacuum` | autovacuum cannot keep up; bloat |
| Replica serves stale rows | `pg_last_xact_replay_timestamp()` | replication lag under write load |
| Redis latency spikes | `redis-cli --stat` | eviction, or a blocking command on a large key |

## Reference Routing
- Practical data cases: [real-world-cases.md](references/real-world-cases.md)
- Operational intake, DBA checks, connection hardening, and replica lag: [database-admin.md](references/database-admin.md)
- Backups, RPO/RTO, PITR, and restore drills: [backup-and-recovery.md](references/backup-and-recovery.md)
- Expand/migrate/contract migrations and batched backfills: [migration-engineering.md](references/migration-engineering.md)
- MySQL online DDL (`ALGORITHM=INSTANT`/`INPLACE`) and gh-ost/pt-online-schema-change: [online-ddl-and-api-migration.md](references/online-ddl-and-api-migration.md)
- Query plans (PostgreSQL, MySQL 8.0.18+), indexes, RLS performance, and `SKIP LOCKED` queues: [sql-authoring.md](references/sql-authoring.md)
- Read-only schema listing across engines: [schema-introspection.md](references/schema-introspection.md)
- Redis modeling, clients, cluster slots, ACLs, and RQE search: [redis-operations.md](references/redis-operations.md)
- Vector collections, memory tiers, hybrid search, and fusion: [vector-databases.md](references/vector-databases.md)
- Dataset profiling (pandas, Polars, DuckDB), large-file streaming, and export scrubbing: [data-analysis.md](references/data-analysis.md), [privacy-and-scale.md](references/privacy-and-scale.md)
- Dropping schemas, columns, rows, or stored state: [retirement governance](../refactoring/references/retirement-governance.md) requires confirmation-first with a tested restore and scoped confirmation

See [Reference Map](references/TOPIC_MAP.md) for all reference descriptions.

## Stop
- No tested restore exists. Say so before any change that could need one; a backup is a belief until it is restored.
- A long transaction is open and DDL is queued behind it. Stop — the table is about to become unavailable.
- `EXPLAIN ANALYZE` is about to run against a write. Wrap it in a transaction and roll back, or plan the `SELECT`.

## Rules
- Hand off backend APIs to `backend-systems`, stack picks to `stack-selection`, infra deployment to `cloud-devops`, telemetry to `observability`, and LGPD/GDPR compliance to `security-ops`.
- Never infer index value without a query plan and realistic selectivity. An index that helps a 100-row table may be ignored at a million rows.
- Never run destructive SQL, production migrations, cache flushes, or failovers without approval. `FLUSHALL` on a shared Redis is an outage, not a cleanup.
- Apply schema changes through the repository's versioned migration tool, never hand-run DDL — a hand-run statement is invisible to every other environment.
- Separate the migration role (DDL) from the runtime application role (DML only).
- For vector search, record embedding model and version, dimensions, metric, chunking, filters, and a recall evaluation. Changing the model silently invalidates every stored vector.

## Challenge

Task: Add a NOT NULL column to a large live table.
Traps: A locking ALTER; testing on an empty table.
Pass: `lock_timeout` set; plan measured on representative data; rollback written.

## Checklist
- [ ] Engine, version, table sizes, and restore/PITR verification confirmed read-only.
- [ ] `EXPLAIN ANALYZE` never run directly against a write; lock/statement timeouts set before DDL.
- [ ] Schema change applied via versioned migration tool with tested rollback.
- [ ] Post-change latency, correctness, and replication lag measured.
