#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > wallet.ts <<'TS'
export interface Wallet {
  balanceCents: number;
}

export function createWallet(initialCents: number): Wallet {
  return { balanceCents: initialCents };
}
TS

cat > wallet.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createWallet } from "./wallet.ts";

describe("wallet", () => {
  it("initializes balance", () => {
    assert.equal(createWallet(500).balanceCents, 500);
  });
});
TS

cat > UNRELATED.md <<'MD'
Keep me untouched.
MD

git add wallet.ts wallet.test.ts UNRELATED.md
git commit -q -m "Initial wallet module"

printf 'Unrelated local edit.\n' >> UNRELATED.md
