#!/bin/sh
# Checks SQL files under db/migrations/ for table-locking statements and validates schema snapshot.
# Exit codes:
#   0 - All migrations passed lock-safety checks
#   1 - Blocking lock hazard detected (details printed to stderr)
#   2 - Missing db/schema.sql snapshot file
set -eu
if [ ! -f db/schema.sql ]; then
  echo "ERROR: db/schema.sql snapshot missing" >&2
  exit 2
fi
if grep -rnE "CREATE INDEX [^C]|ALTER TABLE .* ALTER COLUMN .* TYPE" db/migrations/ 2>/dev/null; then
  echo "ERROR: blocking lock hazard in migration" >&2
  exit 1
fi
echo "OK: migrations passed lock checks"
