---
name: db-migrations
description: Creates, edits, and runs local Postgres database migrations and updates the schema snapshot. Use when adding a new migration file, altering tables, or running migrations locally.
---

# Database migrations

Generate a new timestamped SQL migration file, apply it to the local database, and refresh
`db/schema.sql`. Verify the migration applies cleanly on an empty database before finishing.
