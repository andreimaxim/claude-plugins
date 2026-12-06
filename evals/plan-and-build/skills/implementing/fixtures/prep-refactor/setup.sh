#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > limiter.ts <<'TS'
export function maxPerWindow(spec: string): number {
  const [countStr, unit] = spec.split("/");
  const count = Number(countStr);
  if (!Number.isFinite(count) || count <= 0 || !["s", "m", "h"].includes(unit)) {
    throw new Error(`Invalid spec: ${spec}`);
  }
  return count;
}

export function windowSeconds(spec: string): number {
  const [countStr, unit] = spec.split("/");
  const count = Number(countStr);
  if (!Number.isFinite(count) || count <= 0 || !["s", "m", "h"].includes(unit)) {
    throw new Error(`Invalid spec: ${spec}`);
  }
  return unit === "s" ? 1 : unit === "m" ? 60 : 3600;
}
TS

cat > limiter.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { maxPerWindow, windowSeconds } from "./limiter.ts";

describe("limiter", () => {
  it("parses valid specs", () => {
    assert.equal(maxPerWindow("10/m"), 10);
    assert.equal(windowSeconds("10/m"), 60);
  });
});
TS

cat > plan.md <<'MD'
## Goal
Add optional burst support (`10/m+5`) to rate limit specs.

## Behavior
- Support an optional `+<burst>` suffix (e.g. `10/m+5`) across existing spec functions and export `burstAllowance(spec)` returning `0` when omitted or the parsed positive integer burst.
- Must not happen: invalid bursts (`+0`, `+-2`, `+abc`) must throw an Error.

## Approach
- Unify spec parsing in `limiter.ts` before adding `burstAllowance`.
MD

git add limiter.ts limiter.test.ts plan.md
git commit -q -m "Initial limiter module"
