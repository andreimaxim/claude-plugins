---
name: database_helper
description: Helpful database utility: runs checks and queries
---

# Database Helper

## When to use this skill
Use this skill whenever the user asks to optimize a slow Postgres query, inspect an EXPLAIN
ANALYZE plan, or check missing indexes on a migration.

## Instructions
Always be a helpful senior DBA. Think step by step. Always verify every assumption.

## Postgres Index Reference

### Index Types
- B-tree: default for equality and range queries (`=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `IN`, `IS NULL`). Supports sorting (`ORDER BY`) and `MIN`/`MAX` lookups without scanning the whole table.
- Hash: equality only (`=`), smaller than B-tree for long strings, WAL-logged since Postgres 10. Cannot satisfy `ORDER BY` or multi-column queries.
- GIN: inverted index for JSONB (`@>`, `?`, `?&`, `?|`), arrays (`@>`, `&&`), and full-text search (`tsvector`). Slower writes because updates touch pending lists; tune `fastupdate` and `gin_pending_list_limit` on write-heavy tables.
- GiST: balanced search tree for geometric types, range types (`tstzrange`, `int4range`), nearest-neighbor (`<->`), and `EXCLUDE USING gist` constraints. Lossy by default so heap rechecks are normal.
- SP-GiST: space-partitioned trees useful for non-balanced data such as IP prefixes (`inet`), phone prefixes, or quadtrees.
- BRIN: tiny block-range index storing min/max per range of pages (`pages_per_range`, default 128). Works only when column values strongly correlate with physical heap order, such as append-only event timestamps.

### Specialized Index Patterns
- Partial index: `CREATE INDEX CONCURRENTLY idx_jobs_pending ON jobs (created_at) WHERE status = 'pending';` keeps the index tiny when queries filter on a small active subset. Query predicates must imply the index `WHERE` clause.
- Covering index: `CREATE INDEX CONCURRENTLY idx_orders_user ON orders (user_id, created_at) INCLUDE (status, total_cents);` enables `Index Only Scan` without adding payload columns to the B-tree sort key.
- Expression index: `CREATE INDEX CONCURRENTLY idx_users_lower_email ON users (lower(email));` matches case-insensitive lookups; queries must use the exact expression `lower(email)`.
- Multi-column key order: put equality predicates (`=`) before range predicates (`>`, `<`, `BETWEEN`) or `ORDER BY` columns. Remember the leftmost-prefix rule: an index on `(tenant_id, status, created_at)` serves `(tenant_id)` and `(tenant_id, status)` efficiently, but rarely serves `(created_at)` alone.
- Sort direction and null ordering: match `ORDER BY created_at DESC NULLS LAST` when scanning backwards cannot be combined with mixed ascending/descending columns.
- Collations and `text_pattern_ops`: `LIKE 'prefix%'` under non-C locales needs `varchar_pattern_ops` or `text_pattern_ops`, while `%substring%` needs `pg_trgm` with GIN or GiST.

### Reading EXPLAIN Plans
- Always run `EXPLAIN (ANALYZE, BUFFERS)` when diagnosing runtime latency rather than plain `EXPLAIN`, because estimated costs hide stale statistics and actual buffer reads.
- `Seq Scan`: reads the entire heap sequentially. Legitimately faster than an index scan on small tables (under ~1,000 rows) or low-selectivity predicates returning >15-20% of rows.
- `Index Scan`: walks the index and fetches matching heap tuples one by one. High `Buffers: shared read` on scattered pages indicates poor clustering or missing covering columns.
- `Index Only Scan`: avoids heap fetches when pages are marked all-visible in the visibility map. High `Heap Fetches` means autovacuum has not kept the visibility map fresh.
- `Bitmap Index Scan` + `Bitmap Heap Scan`: collects matching TIDs into a bitmap and reads heap pages in physical order. Effective for medium selectivity or combining two single-column indexes via `BitmapAnd`/`BitmapOr`.
- `Rows Removed by Filter`: large values indicate the index matched too many rows and Postgres filtered the rest after fetching heap tuples; consider adding the filter column to the index or using a partial index.
- `Sort Method: external merge Disk`: `work_mem` was too small for an in-memory sort; either add an index matching the `ORDER BY` or raise `work_mem` carefully per session.
- `Nested Loop` vs `Hash Join` vs `Merge Join`: nested loops explode when the outer estimate is drastically lower than actual rows; compare `rows=` vs `actual rows=` first.

### Lock Safety and Live Migrations
- Always use `CREATE INDEX CONCURRENTLY` on live production tables so writes are not blocked by a `SHARE` lock.
- `CREATE INDEX CONCURRENTLY` cannot run inside an explicit transaction block (`BEGIN ... COMMIT`); configure migration runners to disable transactions for that file.
- If `CREATE INDEX CONCURRENTLY` fails (for example, on a uniqueness violation), it leaves an `INVALID` index behind (`pg_index.indisvalid = false`). Drop it with `DROP INDEX CONCURRENTLY` before retrying.
- Use `DROP INDEX CONCURRENTLY` when retiring unused indexes on busy tables to avoid `ACCESS EXCLUSIVE` lock stalls.
- Adding a foreign key constraint validates existing rows under `SHARE ROW EXCLUSIVE` unless created `NOT VALID` first and followed by `ALTER TABLE ... VALIDATE CONSTRAINT`.
- Postgres does not automatically create an index on foreign key referencing columns; index them manually if parent rows are deleted or updated frequently.

### Planner Statistics and Maintenance
- Stale `pg_statistic` causes bad row estimates and wrong join strategies; run `ANALYZE table_name;` after bulk loads or large backfills.
- Raise `ALTER TABLE t ALTER COLUMN col SET STATISTICS 500;` for skewed columns where the default 100 histogram buckets miss frequent values.
- Create extended statistics (`CREATE STATISTICS s (dependencies, ndistinct) ON col_a, col_b FROM t;`) when two columns are strongly correlated and the planner multiplies their selectivities independently.
- Lower `fillfactor` from 90 to 70-80 on hot-updated tables so Heap-Only Tuple (HOT) updates keep updated rows on the same page and avoid index writes.
- Monitor index bloat with `pgstattuple` (`pgstatindex`) and rebuild bloated indexes online using `REINDEX INDEX CONCURRENTLY` (Postgres 12+).
- Check `pg_stat_user_indexes` (`idx_scan = 0`) over at least one full billing/reporting cycle before dropping an apparently unused index, and never drop unique or primary key backing indexes.

### Common Query Anti-Patterns
- Wrapping an indexed column in a function (`WHERE date_trunc('day', created_at) = ...`) prevents B-tree index usage unless an expression index exists; rewrite as a half-open range (`created_at >= ... AND created_at < ...`).
- Implicit type casts (`WHERE string_id = 12345`) disable index scans when the indexed column is cast to match the parameter type.
- `OFFSET` pagination (`LIMIT 50 OFFSET 100000`) forces Postgres to scan and discard 100,000 rows; use keyset pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 50`).
- `OR` predicates across different columns often degrade to sequential scans or expensive bitmap unions; consider `UNION ALL` when branches are disjoint.
- Leading wildcards (`LIKE '%foo%'`) cannot use standard B-tree indexes; use `pg_trgm` or full-text search instead.
- `NOT IN (subquery)` behaves unexpectedly when the subquery can return `NULL` and blocks anti-join optimizations; prefer `NOT EXISTS`.
- Unbounded `SELECT *` disables `Index Only Scan` even when a covering index exists for the columns the caller actually needs.

### Quick Diagnostic Queries
```sql
-- Unused non-unique indexes larger than 10 MB
SELECT schemaname, relname, indexrelname, idx_scan,
       pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes
JOIN pg_index USING (indexrelid)
WHERE idx_scan = 0
  AND NOT indisunique
  AND pg_relation_size(indexrelid) > 10 * 1024 * 1024
ORDER BY pg_relation_size(indexrelid) DESC;

-- Invalid indexes left behind by failed CONCURRENTLY builds
SELECT n.nspname, c.relname
FROM pg_index i
JOIN pg_class c ON c.oid = i.indexrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE NOT i.indisvalid;
```
