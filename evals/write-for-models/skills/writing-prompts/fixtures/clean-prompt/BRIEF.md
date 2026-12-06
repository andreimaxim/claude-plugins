# Backfill Script Brief

Write a one-off script at `scripts/backfill_orgs.ts` that populates `organizations.slug` from
`organizations.name` (lowercased, hyphenated, deduplicated with `-2`, `-3` suffixes) for rows where
`slug IS NULL`.

Constraints:
- Process in batches of 500 inside transactions so production locks stay short.
- Make the script idempotent so re-running it after a partial failure produces identical slugs.
- Support `--dry-run` to print planned updates without writing.

Verify by running `npm test -- backfill_orgs` against the local SQLite fixture, including a test
with duplicate names and a second idempotency run, and report the test output.
