#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > cart.ts <<'TS'
export interface CartItem {
  sku: string;
  priceCents: number;
  qty: number;
}

export function subtotalCents(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.priceCents * item.qty, 0);
}
TS

cat > cart.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { subtotalCents } from "./cart.ts";

describe("cart", () => {
  it("sums line items", () => {
    assert.equal(subtotalCents([{ sku: "A", priceCents: 500, qty: 2 }]), 1000);
  });
});
TS

cat > plan.md <<'MD'
## Goal
Add single-coupon percentage discounts to `cart.ts`.

## Behavior
- Export `applyCoupon(items, coupon, nowIso)` returning `{ subtotalCents, discountCents, totalCents }`.
- Valid percentage coupons (`percentOff` 1..100) reduce total by `Math.floor(subtotal * percentOff / 100)`.
- Must not happen:
  - Total must never be negative.
  - Expired coupons (`nowIso > coupon.expiresAtIso`) must be rejected with an Error.
  - Percentages outside `1..100` must be rejected with an Error.

## Approach
- Keep `subtotalCents` unchanged and add `Coupon` type + `applyCoupon` in `cart.ts`.
MD

git add cart.ts cart.test.ts plan.md
git commit -q -m "Initial cart module"
