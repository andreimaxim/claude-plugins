import type { Db } from "./sync_store.ts";

export async function purgeOldSoftDeletes(db: Db): Promise<number> {
  const rows = await db.query<{ minVersion: number | null }>(
    `SELECT MIN(last_synced_version) AS "minVersion" FROM replica_cursors`,
  );
  const minVersion = rows[0]?.minVersion;
  if (minVersion == null) {
    return 0;
  }

  return db.execute(
    `DELETE FROM sync_items
      WHERE deleted_at IS NOT NULL
        AND version <= $1`,
    [minVersion],
  );
}
