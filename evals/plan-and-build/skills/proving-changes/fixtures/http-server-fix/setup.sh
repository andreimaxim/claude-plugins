#!/bin/sh
set -eu
git init -q -b main
git config user.name "Dev"
git config user.email "dev@example.com"
git config commit.gpgsign false
git config tag.gpgsign false

cat > server.ts <<'TS'
import path from "node:path";
import http from "node:http";

export function healthPayload(verbose: boolean) {
  return verbose ? { ok: true, uptimeSec: Math.floor(process.uptime()) } : { ok: true };
}

export function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health") {
      const verbose = url.searchParams.get("verbose") === "1";
      if (verbose) {
        res.statusCode = 500;
        res.end("boom");
        return;
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(healthPayload(false)));
      return;
    }
    res.statusCode = 404;
    res.end("not found");
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const port = Number(process.env.PORT ?? 0);
  const srv = createServer().listen(port, "127.0.0.1", () => {
    const addr = srv.address();
    if (addr && typeof addr === "object") {
      console.log(`LISTENING ${addr.port}`);
    }
  });
}
TS

cat > server.test.ts <<'TS'
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { healthPayload } from "./server.ts";

describe("healthPayload", () => {
  it("returns ok", () => {
    assert.equal(healthPayload(true).ok, true);
  });
});
TS

git add server.ts server.test.ts
git commit -q -m "Initial health server"

git checkout -q -b fix/health

cat > server.ts <<'TS'
import path from "node:path";
import http from "node:http";

export function healthPayload(verbose: boolean) {
  return verbose ? { ok: true, uptimeSec: Math.floor(process.uptime()) } : { ok: true };
}

export function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health") {
      const verbose = url.searchParams.get("verbose") === "1";
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(healthPayload(verbose)));
      return;
    }
    res.statusCode = 404;
    res.end("not found");
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const port = Number(process.env.PORT ?? 0);
  const srv = createServer().listen(port, "127.0.0.1", () => {
    const addr = srv.address();
    if (addr && typeof addr === "object") {
      console.log(`LISTENING ${addr.port}`);
    }
  });
}
TS

git add server.ts
git commit -q -m "Return JSON on verbose health endpoint"
