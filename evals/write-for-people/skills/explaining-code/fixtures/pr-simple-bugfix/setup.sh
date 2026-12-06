#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > shipping.ts <<'TS'
export function centsPerKg(totalCents: number, grams: number): number {
  return Math.round((totalCents * 1_000) / grams);
}
TS

cat > shipping.test.ts <<'TS'
import assert from "node:assert/strict";
import { it } from "node:test";
import { centsPerKg } from "./shipping.ts";

it("computes rate per kg", () => {
  assert.equal(centsPerKg(1500, 500), 3000);
});
TS

git add shipping.ts shipping.test.ts
git commit -q -m "Initial shipping rate helper"

git checkout -q -b fix/zero-weight-shipping

cat > shipping.ts <<'TS'
export function centsPerKg(totalCents: number, grams: number): number {
  if (grams <= 0) return 0;
  return Math.round((totalCents * 1_000) / grams);
}
TS

cat > shipping.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { centsPerKg } from "./shipping.ts";

describe("centsPerKg", () => {
  it("computes rate per kg", () => {
    assert.equal(centsPerKg(1500, 500), 3000);
  });
  it("returns 0 for zero-weight items", () => {
    assert.equal(centsPerKg(0, 0), 0);
    assert.equal(centsPerKg(500, 0), 0);
  });
});
TS

git add shipping.ts shipping.test.ts
git commit -q -m "Return 0 in centsPerKg for zero-weight items"
