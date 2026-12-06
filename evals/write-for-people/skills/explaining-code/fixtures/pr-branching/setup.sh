#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > export_policy.ts <<'TS'
export type PlanTier = "free" | "pro" | "enterprise";
export type ExportFormat = "csv" | "json";

export interface ExportRequest {
  plan: PlanTier;
  format: ExportFormat;
  rowCount: number;
  includeArchived: boolean;
}

export interface ExportDecision {
  status: 200 | 403 | 413;
  reason?: string;
}

export function evaluateExport(req: ExportRequest): ExportDecision {
  if (req.rowCount > 500_000) {
    return { status: 413, reason: "Row limit exceeded" };
  }
  return { status: 200 };
}
TS

cat > export_policy.test.ts <<'TS'
import assert from "node:assert/strict";
import { it } from "node:test";
import { evaluateExport } from "./export_policy.ts";

it("allows exports under 500k rows", () => {
  assert.equal(evaluateExport({ plan: "free", format: "csv", rowCount: 500, includeArchived: false }).status, 200);
});
TS

git add export_policy.ts export_policy.test.ts
git commit -q -m "Initial export policy"

git checkout -q -b feat/export-limits

cat > export_policy.ts <<'TS'
export type PlanTier = "free" | "pro" | "enterprise";
export type ExportFormat = "csv" | "json";

export interface ExportRequest {
  plan: PlanTier;
  format: ExportFormat;
  rowCount: number;
  includeArchived: boolean;
}

export interface ExportDecision {
  status: 200 | 403 | 413;
  reason?: string;
}

const CSV_ROW_CAPS: Record<PlanTier, number> = {
  free: 1_000,
  pro: 50_000,
  enterprise: 500_000,
};

const JSON_MAX_ROWS = 10_000;

export function evaluateExport(req: ExportRequest): ExportDecision {
  if (req.includeArchived && req.plan === "free") {
    return { status: 403, reason: "Archived exports require pro or enterprise plan" };
  }
  const maxRows = req.format === "json" ? Math.min(CSV_ROW_CAPS[req.plan], JSON_MAX_ROWS) : CSV_ROW_CAPS[req.plan];
  if (req.rowCount > maxRows) {
    return { status: 413, reason: `Limit is ${maxRows} rows for ${req.plan} ${req.format} exports` };
  }
  return { status: 200 };
}
TS

cat > export_policy.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateExport } from "./export_policy.ts";

describe("evaluateExport", () => {
  it("blocks archived exports on free plan", () => {
    assert.equal(evaluateExport({ plan: "free", format: "csv", rowCount: 10, includeArchived: true }).status, 403);
  });
  it("enforces tier and json caps", () => {
    assert.equal(evaluateExport({ plan: "free", format: "csv", rowCount: 1_001, includeArchived: false }).status, 413);
    assert.equal(evaluateExport({ plan: "free", format: "json", rowCount: 1_000, includeArchived: false }).status, 200);
    assert.equal(evaluateExport({ plan: "free", format: "json", rowCount: 1_001, includeArchived: false }).status, 413);
    assert.equal(evaluateExport({ plan: "enterprise", format: "json", rowCount: 10_001, includeArchived: false }).status, 413);
    assert.equal(evaluateExport({ plan: "enterprise", format: "csv", rowCount: 200_000, includeArchived: true }).status, 200);
  });
});
TS

git add export_policy.ts export_policy.test.ts
git commit -q -m "Enforce per-tier and format export limits"
