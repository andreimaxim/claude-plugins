---
name: sql-review
description: Reviews Postgres SQL migrations for lock safety, backwards compatibility during rolling deploys, and missing indexes. Use when reviewing migration files or schema changes before merge.
---

# SQL review

Check each migration for operations that lock active tables (`ADD COLUMN ... DEFAULT` on old
versions, `CREATE INDEX` without `CONCURRENTLY`, `ALTER COLUMN TYPE`, `DROP COLUMN` still read by
N-1 code) and report blocking issues with safer two-step alternatives.
