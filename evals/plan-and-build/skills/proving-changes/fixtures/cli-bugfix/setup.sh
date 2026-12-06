#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > parser.ts <<'TS'
export function parseCsvLine(line: string): string[] {
  return line.split(",").map((s) => s.trim());
}
TS

cat > cli.ts <<'TS'
import { parseCsvLine } from "./parser.ts";
const input = process.argv[2] ?? "";
console.log(JSON.stringify(parseCsvLine(input)));
TS

cat > parser.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseCsvLine } from "./parser.ts";

describe("parseCsvLine", () => {
  it("parses simple values", () => {
    assert.deepEqual(parseCsvLine("a,b,c"), ["a", "b", "c"]);
  });
});
TS

git add parser.ts cli.ts parser.test.ts
git commit -q -m "Initial CSV parser"

git checkout -q -b fix/quoted-csv

cat > parser.ts <<'TS'
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}
TS

git add parser.ts
git commit -q -m "Handle quoted commas and escaped quotes in parseCsvLine"
