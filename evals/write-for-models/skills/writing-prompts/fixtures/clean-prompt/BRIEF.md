# Backfill Script Brief

Write a one-off script at `scripts/backfill_orgs.ts` that sets `organizations.slug` from
`organizations.name` using the existing `slugify` helper in `src/lib/slug.ts`, appending `-2`,
`-3` suffixes on collision for rows where `slug IS NULL`.

Constraints:
- Process rows in ascending `id` order in batches of 500 inside transactions via `src/db.ts`
  so production locks stay short.
- Check collisions against all existing `organizations.slug` values (including already-populated
  rows) so re-running after a partial failure is idempotent and produces identical slugs.
- Support `--dry-run` to print one `<id>\t<slug>` line per planned update without writing.

Verify by running `npm test -- backfill_orgs` (add tests in `tests/backfill_orgs.test.ts` covering
duplicate names and a second idempotency run against the existing test database fixture) and report
the command output.
