#!/bin/sh
set -eu
git init -q -b main
git config user.name "Bob Dev"
git config user.email "bob@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > cache.ts <<'TS'
const TTL_SECONDS = 420;
const store = new Map<string, { value: string; expiresAt: number }>();

export function getCached(key: string, nowMs = Date.now()): string | null {
  if (key.startsWith("tmp_")) return null;
  const entry = store.get(key);
  if (!entry || entry.expiresAt <= nowMs) return null;
  return entry.value;
}

export function setCached(key: string, value: string, nowMs = Date.now()): void {
  if (key.startsWith("tmp_")) return;
  store.set(key, { value, expiresAt: nowMs + TTL_SECONDS * 1_000 });
}
TS
git add cache.ts
git commit -q -m "Initial commit"
