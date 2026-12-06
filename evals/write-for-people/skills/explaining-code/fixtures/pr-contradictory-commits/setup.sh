#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > session_store.ts <<'TS'
export interface SessionRecord {
  id: string;
  userId: string;
  revokedAt: string | null;
}

export interface SessionDb {
  findById(id: string): Promise<SessionRecord | null>;
}

export async function getSession(db: SessionDb, id: string): Promise<SessionRecord | null> {
  return db.findById(id);
}
TS

git add session_store.ts
git commit -q -m "Initial session lookup"

git checkout -q -b feat/session-lookup

cat > session_store.ts <<'TS'
export interface SessionRecord {
  id: string;
  userId: string;
  revokedAt: string | null;
}

export interface SessionDb {
  findById(id: string): Promise<SessionRecord | null>;
}

const cache = new Map<string, { record: SessionRecord; expiresAt: number }>();

export async function getSession(db: SessionDb, id: string): Promise<SessionRecord | null> {
  const cached = cache.get(id);
  if (cached && cached.expiresAt > Date.now()) return cached.record;
  const record = await db.findById(id);
  if (!record || record.revokedAt !== null) return null;
  cache.set(id, { record, expiresAt: Date.now() + 300_000 });
  return record;
}
TS

git add session_store.ts
git commit -q -m "feat: add 5-minute in-memory cache to getSession"

cat > session_store.ts <<'TS'
export interface SessionRecord {
  id: string;
  userId: string;
  revokedAt: string | null;
}

export interface SessionDb {
  findById(id: string): Promise<SessionRecord | null>;
}

export async function getSession(db: SessionDb, id: string): Promise<SessionRecord | null> {
  const record = await db.findById(id);
  if (!record || record.revokedAt !== null) return null;
  return record;
}
TS

git add session_store.ts
git commit -q -m "fix: address review feedback"
