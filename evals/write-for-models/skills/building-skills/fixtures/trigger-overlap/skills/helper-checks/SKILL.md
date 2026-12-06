---
name: helper-checks
description: Run when the user types /helper-checks to verify database migrations.
---

# Helper checks

Review pending SQL migration files for lock hazards, missing `CONCURRENTLY` clauses on indexes,
and backwards-incompatible column drops before merging. Report blockers with safer two-step
migration alternatives.
