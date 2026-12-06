#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > parser.ts <<'TS'
export function parseTags(raw: string): string[] {
  return raw.split(",");
}
TS

cat > cli.ts <<'TS'
import { parseTags } from "./parser.ts";
const input = process.argv[2] ?? "";
console.log(JSON.stringify(parseTags(input)));
TS

cat > NOTES.md <<'MD'
# Scratch notes
Original note.
MD

git add parser.ts cli.ts NOTES.md
git commit -q -m "Initial tag parser"

# Uncommitted candidate fix: tracked edit in parser.ts + new untracked helper normalize.ts
cat > normalize.ts <<'TS'
export function cleanTag(tag: string): string {
  return tag.trim().toLowerCase();
}
TS

cat > parser.ts <<'TS'
import { cleanTag } from "./normalize.ts";

export function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map(cleanTag)
    .filter((t) => t.length > 0);
}
TS

# Unrelated dirty edit in NOTES.md that MUST survive untouched
printf 'Keep this unrelated local note.\n' >> NOTES.md
