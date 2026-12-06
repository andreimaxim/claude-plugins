#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > summarize.ts <<'TS'
import { readFileSync } from "node:fs";
const data = JSON.parse(readFileSync(process.argv[2], "utf8")) as { items?: number[] };
const items = data.items ?? [];
console.log(JSON.stringify({ count: items.length, sum: items.reduce((a, b) => a + b, 0) }));
TS

cat > sample.json <<'JSON'
{"items": []}
JSON

git add summarize.ts sample.json
git commit -q -m "Initial summarize script"

git checkout -q -b fix/empty-input

cat > summarize.ts <<'TS'
import { readFileSync } from "node:fs";
const data = JSON.parse(readFileSync(process.argv[2], "utf8")) as { items?: number[] };
const items = Array.isArray(data.items) ? data.items : [];
console.log(JSON.stringify({ count: items.length, sum: items.reduce((a, b) => a + b, 0) }));
TS

git add summarize.ts
git commit -q -m "Guard non-array items"
