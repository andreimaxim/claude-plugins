#!/bin/sh
set -eu
git init -q -b main
git config user.name "Cara Dev"
git config user.email "cara@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > a_config.ts <<'TS'
export const REFUND_TTL_SECONDS = 86_400;
TS

cat > b_errors.ts <<'TS'
export class RefundError extends Error {}
TS

cat > z_store.ts <<'TS'
export interface RefundResult {
  refundId: string;
  amountCents: number;
}

export interface RefundStore {
  get(key: string): Promise<RefundResult | null>;
  set(key: string, value: RefundResult, ttlSeconds: number): Promise<void>;
}
TS

cat > m_refunds.ts <<'TS'
import type { RefundResult } from "./z_store.ts";

export async function issueRefund(
  chargeId: string,
  amountCents: number,
  gateway: (chargeId: string, amountCents: number) => Promise<string>,
): Promise<RefundResult> {
  const refundId = await gateway(chargeId, amountCents);
  return { refundId, amountCents };
}
TS

cat > r_routes.ts <<'TS'
import { issueRefund } from "./m_refunds.ts";

export async function postRefund(
  req: { chargeId: string; amountCents: number },
  gateway: (chargeId: string, amountCents: number) => Promise<string>,
) {
  return issueRefund(req.chargeId, req.amountCents, gateway);
}
TS

git add a_config.ts b_errors.ts m_refunds.ts r_routes.ts z_store.ts
git commit -q -m "Initial refund endpoint"

git checkout -q -b feat/idempotent-refunds

cat > a_config.ts <<'TS'
export const REFUND_TTL_SECONDS = 86_400;
export const ALLOW_MEMORY_FALLBACK = true;
TS

cat > b_errors.ts <<'TS'
export class RefundError extends Error {}
export class MissingIdempotencyKeyError extends RefundError {}
TS

cat > z_store.ts <<'TS'
export interface RefundResult {
  refundId: string;
  amountCents: number;
}

export interface RefundStore {
  get(key: string): Promise<RefundResult | null>;
  set(key: string, value: RefundResult, ttlSeconds: number): Promise<void>;
}

export class InMemoryFallbackStore implements RefundStore {
  private readonly map = new Map<string, RefundResult>();
  async get(key: string): Promise<RefundResult | null> {
    return this.map.get(key) ?? null;
  }
  async set(key: string, value: RefundResult): Promise<void> {
    this.map.set(key, value);
  }
}
TS

cat > m_refunds.ts <<'TS'
import { ALLOW_MEMORY_FALLBACK, REFUND_TTL_SECONDS } from "./a_config.ts";
import { MissingIdempotencyKeyError } from "./b_errors.ts";
import { InMemoryFallbackStore, type RefundResult, type RefundStore } from "./z_store.ts";

const fallback = new InMemoryFallbackStore();

export async function issueRefund(
  chargeId: string,
  amountCents: number,
  idempotencyKey: string | undefined,
  store: RefundStore,
  gateway: (chargeId: string, amountCents: number) => Promise<string>,
): Promise<RefundResult> {
  if (!idempotencyKey) {
    throw new MissingIdempotencyKeyError("Idempotency-Key header is required");
  }

  let activeStore = store;
  try {
    const existing = await store.get(idempotencyKey);
    if (existing) return existing;
  } catch {
    if (!ALLOW_MEMORY_FALLBACK) throw new Error("Refund store unavailable");
    activeStore = fallback;
    const cached = await fallback.get(idempotencyKey);
    if (cached) return cached;
  }

  const refundId = await gateway(chargeId, amountCents);
  const result: RefundResult = { refundId, amountCents };
  await activeStore.set(idempotencyKey, result, REFUND_TTL_SECONDS);
  return result;
}
TS

cat > r_routes.ts <<'TS'
import { issueRefund } from "./m_refunds.ts";
import type { RefundStore } from "./z_store.ts";

export async function postRefund(
  req: { chargeId: string; amountCents: number; idempotencyKey?: string },
  store: RefundStore,
  gateway: (chargeId: string, amountCents: number) => Promise<string>,
) {
  return issueRefund(req.chargeId, req.amountCents, req.idempotencyKey, store, gateway);
}
TS

git add a_config.ts b_errors.ts m_refunds.ts r_routes.ts z_store.ts
git commit -q -m "Require idempotency keys on refunds with in-memory fallback"
