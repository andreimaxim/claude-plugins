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
- B-tree: default for equality and range queries (`=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `IN`).
- Hash: equality only, smaller than B-tree for long strings, WAL-logged since Postgres 10.
- GIN: inverted index for JSONB, arrays, full-text search (`tsvector`). Slow writes; consider `fastupdate`.
- GiST: geometric data, ranges, nearest-neighbor (`<->`), exclusion constraints.
- BRIN: tiny block-range index for huge append-only time-series tables correlated with physical order.
- Partial index: `WHERE status = 'pending'` keeps index tiny for sparse subsets.
- Covering index: `INCLUDE (col)` enables index-only scans without bloating the sort key.
- Expression index: `CREATE INDEX ON users (lower(email))` matches case-insensitive lookups.
- Multi-column order: equality columns first, range columns last; leftmost prefix rule applies.
- Lock safety: always use `CREATE INDEX CONCURRENTLY` on live production tables; cannot run inside a transaction block.
- Fillfactor: lower from 90 to 70 on hot-updated tables to preserve HOT updates.
- Autovacuum stats: stale `pg_statistic` causes bad plans; run `ANALYZE` after bulk loads.
- Sequential scan vs index scan: small tables (<1000 rows) or high selectivity (>15-20%) legitimately prefer Seq Scan.
- Bitmap heap scan: combines multiple indexes or reduces random I/O on medium selectivity.
- Index bloat: monitor with `pgstattuple` and rebuild with `REINDEX INDEX CONCURRENTLY`.
