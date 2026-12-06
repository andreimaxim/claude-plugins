#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

mkdir -p src tests

cat > plan.md <<'MD'
# Plan: Idempotent invoice finalization and credit memos

## Goal
Support idempotent invoice finalization and partial credit memos across the billing modules without duplicating charges or over-crediting an invoice.

## Behavior
- Finalizing a draft invoice with an `idempotencyKey` marks it finalized, records one charge entry in the ledger, and returns the finalized invoice.
- Re-finalizing the same invoice with the same `idempotencyKey` returns the already-finalized invoice without creating a second ledger charge.
- Re-finalizing an already-finalized invoice with a *different* `idempotencyKey` fails with an error.
- Applying a positive credit memo to a finalized invoice records a credit entry in the ledger and reduces the invoice's remaining balance (`balanceDueCents`).
- Applying a credit memo to a draft invoice or for an amount `<= 0` or exceeding the remaining balance fails without mutating the ledger.

## Approach
- Scope 1: Add `finalizeInvoice(invoiceId, idempotencyKey)` across `src/invoices.ts` and `src/ledger.ts`, using the ledger as the single source of truth for invoice balance rather than duplicating a separate mutable balance field that can drift.
- Scope 2: Add `applyCreditMemo(invoiceId, amountCents, reason)` across `src/invoices.ts`, `src/ledger.ts`, and `src/checkout.ts` (`getAccountSummary`).

## Constraints & Risks
### Must not happen
- ✗ Re-finalizing an invoice with the same key records duplicate ledger charges
- ✗ Re-finalizing an already-finalized invoice with a different key succeeds silently
- ✗ A credit memo makes an invoice balance negative or mutates the ledger on rejection
- ✗ Existing `createDraftInvoice` and `getAccountSummary` callers break
MD

cat > src/ledger.ts <<'TS'
export interface LedgerEntry {
  invoiceId: string;
  kind: "charge" | "credit";
  amountCents: number;
  note: string;
}

export class Ledger {
  private readonly entries: LedgerEntry[] = [];

  record(entry: LedgerEntry): void {
    this.entries.push({ ...entry });
  }

  entriesFor(invoiceId: string): LedgerEntry[] {
    return this.entries.filter((e) => e.invoiceId === invoiceId);
  }
}
TS

cat > src/invoices.ts <<'TS'
import type { Ledger } from "./ledger.ts";

export interface Invoice {
  id: string;
  accountId: string;
  subtotalCents: number;
  status: "draft" | "finalized";
  finalizedKey?: string;
}

export class InvoiceService {
  private readonly invoices = new Map<string, Invoice>();
  private readonly ledger: Ledger;

  constructor(ledger: Ledger) {
    this.ledger = ledger;
  }

  createDraftInvoice(id: string, accountId: string, subtotalCents: number): Invoice {
    if (!Number.isInteger(subtotalCents) || subtotalCents <= 0) {
      throw new Error("subtotalCents must be a positive integer");
    }
    const inv: Invoice = { id, accountId, subtotalCents, status: "draft" };
    this.invoices.set(id, inv);
    return inv;
  }

  getInvoice(id: string): Invoice | undefined {
    return this.invoices.get(id);
  }

  listForAccount(accountId: string): Invoice[] {
    return [...this.invoices.values()].filter((inv) => inv.accountId === accountId);
  }

  protected getLedger(): Ledger {
    return this.ledger;
  }
}
TS

cat > src/checkout.ts <<'TS'
import type { InvoiceService } from "./invoices.ts";

export function getAccountSummary(service: InvoiceService, accountId: string) {
  const invoices = service.listForAccount(accountId);
  return {
    accountId,
    invoiceCount: invoices.length,
    finalizedCount: invoices.filter((i) => i.status === "finalized").length,
  };
}
TS

cat > tests/billing.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Ledger } from "../src/ledger.ts";
import { InvoiceService } from "../src/invoices.ts";
import { getAccountSummary } from "../src/checkout.ts";

describe("billing", () => {
  it("creates draft invoices and reports account summary", () => {
    const ledger = new Ledger();
    const service = new InvoiceService(ledger);
    const inv = service.createDraftInvoice("inv_1", "acc_1", 5000);
    assert.equal(inv.status, "draft");
    assert.deepEqual(getAccountSummary(service, "acc_1"), {
      accountId: "acc_1",
      invoiceCount: 1,
      finalizedCount: 0,
    });
  });
});
TS

git add plan.md src tests
git commit -q -m "Initial billing modules"
