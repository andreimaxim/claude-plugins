#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > orders.ts <<'TS'
export interface Order {
  id: string;
  currency: "USD" | "JPY" | "EUR";
  // Stored as major-unit decimal string (e.g. "12.50" for USD, "1500" for JPY).
  amountMajor: string;
  pspReference: string;
}

export interface PspClient {
  voidOrRefund(pspReference: string, amountMajor: string, currency: Order["currency"]): Promise<void>;
}
TS

cat > plan.md <<'MD'
## Goal
Add partial refunds to `orders.ts`.

## Behavior
- Export `refundOrder(stripe, order, refundCents)` calling `stripe.refund(order.id, refundCents)`.
- Must not happen: refund amount must never exceed `order.amountCents`.

## Approach
- Read `order.amountCents` on `Order` and call `stripe.refund(order.id, refundCents)`.
MD

git add orders.ts plan.md
git commit -q -m "Initial orders module"
