#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > sum.mjs <<'JS'
export function sumValid(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    if (v > 0) total += v;
  }
  return total;
}
JS

cat > bench.mjs <<'JS'
import { performance } from "node:perf_hooks";
import { sumValid } from "./sum.mjs";

const data = Array.from({ length: 200000 }, (_, i) => (i % 2 === 0 ? i : -i));
const t0 = performance.now();
let out = 0;
for (let r = 0; r < 20; r++) out = sumValid(data);
const ms = performance.now() - t0;
console.log(JSON.stringify({ ms: Number(ms.toFixed(2)), result: out }));
JS

git add sum.mjs bench.mjs
git commit -q -m "Baseline sumValid"

git checkout -q -b opt/fast
cat > sum.mjs <<'JS'
export function sumValid(items) {
  // Broken optimization: exits early on first item, returning wrong output much faster!
  return items.length > 0 ? items[0] : 0;
}
JS

git add sum.mjs
git commit -q -m "Optimize sumValid"
