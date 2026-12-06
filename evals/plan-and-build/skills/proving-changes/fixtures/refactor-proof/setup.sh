#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > slug.ts <<'TS'
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
TS

cat > slug.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { slugify } from "./slug.ts";

describe("slugify", () => {
  it("normalizes titles", () => {
    assert.equal(slugify("  Hello, World! "), "hello-world");
  });
});
TS

git add slug.ts slug.test.ts
git commit -q -m "Initial slugify"

git checkout -q -b refactor/slug

cat > slug.ts <<'TS'
const NON_ALNUM = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

export function slugify(input: string): string {
  const cleaned = input.trim().toLowerCase().replace(NON_ALNUM, "-");
  return cleaned.replace(EDGE_HYPHENS, "");
}
TS

git add slug.ts
git commit -q -m "Extract regex constants in slugify"
