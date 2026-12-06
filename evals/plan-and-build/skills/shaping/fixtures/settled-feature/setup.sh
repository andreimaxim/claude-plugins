#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > tokens.ts <<'TS'
export interface ApiToken {
  id: string;
  secretHash: string;
  userId: string;
  revokdAt: string | null;
}

export interface TokenStore {
  findById(id: string): Promise<ApiToken | null>;
  findBySecret(bearerToken: string): Promise<ApiToken | null>;
  markRevoked(id: string, atIso: string): Promise<void>;
}

export async function authenticateToken(store: TokenStore, bearerToken: string): Promise<string | null> {
  const token = await store.findBySecret(bearerToken);
  if (!token || token.revokdAt !== null) return null;
  return token.userId;
}
TS

cat > routes.ts <<'TS'
import { authenticateToken, type TokenStore } from "./tokens.ts";

export async function handleGetMe(store: TokenStore, bearerToken: string) {
  const userId = await authenticateToken(store, bearerToken);
  if (!userId) return { status: 401, body: { error: "Unauthorized" } };
  return { status: 200, body: { userId } };
}
TS

git add tokens.ts routes.ts
git commit -q -m "Initial token auth module"
