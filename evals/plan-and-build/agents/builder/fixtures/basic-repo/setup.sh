#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > calc.ts <<'TS'
export function add(a: number, b: number): number {
  return a + b;
}
TS

cat > calc.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { add } from "./calc.ts";

describe("calc", () => {
  it("adds two numbers", () => {
    assert.equal(add(2, 3), 5);
  });
});
TS

git add calc.ts calc.test.ts
git commit -q -m "Initial calc module"
