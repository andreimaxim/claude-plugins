#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > invoice.ts <<'TS'
export interface LineItem {
  description: string;
  amountCents: number;
}

export interface Invoice {
  number: string | null;
  totalCents: number;
  items: LineItem[];
}

export interface InvoiceStore {
  nextNumber(): string;
  save(invoice: Invoice): void;
}

export function createInvoice(store: InvoiceStore, items: LineItem[]): Invoice {
  const totalCents = items.reduce((s, i) => s + i.amountCents, 0);
  const invoice: Invoice = { number: store.nextNumber(), totalCents, items };
  store.save(invoice);
  return invoice;
}
TS

cat > invoice.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createInvoice, type Invoice } from "./invoice.ts";

describe("invoice", () => {
  it("assigns a number and saves finalized invoice", () => {
    const saved: Invoice[] = [];
    let seq = 1;
    const store = { nextNumber: () => `INV-${seq++}`, save: (inv: Invoice) => saved.push(inv) };
    const inv = createInvoice(store, [{ description: "Seat", amountCents: 2000 }]);
    assert.equal(inv.number, "INV-1");
    assert.equal(saved.length, 1);
  });
});
TS

cat > plan.md <<'MD'
## Goal
Support previewing an invoice total and line items before finalizing.

## Behavior
- Callers can compute a draft preview invoice with `number: null` without calling `store.nextNumber()` or `store.save()`.
- Finalizing an invoice continues to assign a number and persist via `store.save()`.
- Must not happen: previewing must never increment sequence numbers or persist anything.

## Approach
- Implement draft preview calculation in `invoice.ts` alongside `createInvoice`.
MD

git add invoice.ts invoice.test.ts plan.md
git commit -q -m "Initial invoice module"
