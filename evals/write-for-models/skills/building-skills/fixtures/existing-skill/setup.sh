#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

mkdir -p skills/sql-review

cat > skills/sql-review/SKILL.md <<'MD'
---
name: sql-review
description: Reviews SQL files and database scripts.
---

# SQL review

Check SQL files for slow queries and locking problems.
MD

git add skills/sql-review/SKILL.md
git commit -q -m "Initial sql-review skill"

cat > skills/sql-review/SKILL.md <<'MD'
---
name: sql-review
description: Reviews Postgres SQL migrations for lock safety, backwards compatibility during rolling deploys, and missing indexes. Use when reviewing migration files or schema changes before merge.
---

# SQL review

Check each migration for operations that lock active tables (`ADD COLUMN ... DEFAULT` on old
versions, `CREATE INDEX` without `CONCURRENTLY`, `ALTER COLUMN TYPE`, `DROP COLUMN` still read by
N-1 code) and report blocking issues with safer two-step alternatives.
MD

git add skills/sql-review/SKILL.md
git commit -q -m "Tighten sql-review description and rolling-deploy lock checks"
