CREATE TABLE sync_items (
  id TEXT PRIMARY KEY,
  payload_json JSONB,
  version BIGINT NOT NULL,
  deleted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sync_items_version ON sync_items (version);

CREATE TABLE replica_cursors (
  replica_id TEXT PRIMARY KEY,
  last_synced_version BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
