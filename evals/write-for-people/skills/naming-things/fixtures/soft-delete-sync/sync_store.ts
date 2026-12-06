export interface LiveRow {
  id: string;
  version: number;
  payload: Record<string, unknown>;
  deletedAt: null;
}

export interface SoftDeletedRow {
  id: string;
  version: number;
  payload: null;
  deletedAt: string;
}

export type SyncChange = LiveRow | SoftDeletedRow;

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<number>;
}

export async function softDeleteItem(db: Db, id: string, nextVersion: number): Promise<void> {
  await db.execute(
    `UPDATE sync_items
        SET payload_json = NULL,
            deleted_at = NOW(),
            version = $2,
            updated_at = NOW()
      WHERE id = $1`,
    [id, nextVersion],
  );
}

export async function listChangesSince(db: Db, sinceVersion: number): Promise<SyncChange[]> {
  return db.query<SyncChange>(
    `SELECT id,
            version,
            payload_json AS payload,
            deleted_at AS "deletedAt"
       FROM sync_items
      WHERE version > $1
      ORDER BY version ASC`,
    [sinceVersion],
  );
}
