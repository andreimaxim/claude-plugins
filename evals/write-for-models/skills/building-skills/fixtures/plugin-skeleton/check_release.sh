#!/bin/sh
set -eu
VERSION="${1:-}"
if [ -z "$VERSION" ]; then
  echo "Usage: check_release.sh <version>" >&2
  exit 1
fi
if [ -n "$(git status --porcelain 2>/dev/null || true)" ]; then
  echo "Error: working tree is not clean" >&2
  exit 1
fi
if [ ! -f package.json ] || ! grep -q "\"version\"[[:space:]]*:[[:space:]]*\"$VERSION\"" package.json; then
  echo "Error: package.json does not match version $VERSION" >&2
  exit 1
fi
if [ ! -f CHANGELOG.md ] || ! grep -q "## $VERSION" CHANGELOG.md; then
  echo "Error: CHANGELOG.md missing entry for $VERSION" >&2
  exit 1
fi
echo "Release checks passed for v$VERSION."
