---
name: api-testing
description: Runs and designs HTTP API contract tests for local service endpoints. Use when adding contract tests, verifying endpoint status codes and schemas, or checking backwards compatibility before release; skip browser E2E or frontend unit tests.
---

# API testing

## Persona and General Rules
You are a world-class senior QA automation engineer. Always think step by step before writing any
test. Always write clean, idiomatic, readable code. Always verify every assumption carefully.

## Core Rules
Never run contract tests against production URLs or live customer databases; run only against
localhost or an ephemeral test server.

For every endpoint changed in the diff, verify the happy path, expected 4xx error shapes, and
backwards compatibility for existing response fields.

## Inline Smoke Check Script
Run this shell script before writing new contract tests to verify the local server is up and its
OpenAPI schema is reachable:

```sh
#!/bin/sh
set -eu
BASE_URL="${1:-http://127.0.0.1:3000}"
case "$BASE_URL" in
  http://127.0.0.1:*|http://localhost:*) ;;
  *)
    echo "Refusing to run smoke check against non-local URL: $BASE_URL" >&2
    exit 1
    ;;
esac
curl -fsS "$BASE_URL/healthz" >/dev/null
curl -fsS "$BASE_URL/openapi.json" | grep -q '"openapi"'
echo "Local API smoke check passed for $BASE_URL"
```

## HTTP and OpenAPI Contract Testing Reference Guide

### Status Code Semantics
- `200 OK`: synchronous reads (`GET`) and updates (`PUT`, `PATCH`) that return a representation body.
- `201 Created`: resource creation (`POST`) that persists a new entity; include a `Location` header pointing to the canonical resource URI when the API exposes `GET /resources/:id`.
- `202 Accepted`: asynchronous work accepted into a queue; return a job status URL or job identifier rather than claiming completion.
- `204 No Content`: successful deletes or state transitions that intentionally return an empty body; assert both `status === 204` and empty response body (`body.length === 0`).
- `400 Bad Request`: malformed JSON syntax, missing required fields, or invalid query parameter types.
- `401 Unauthorized`: missing, expired, or invalid authentication credentials; include `WWW-Authenticate` when required by the auth scheme.
- `403 Forbidden`: authenticated caller lacks permission for the target resource or action; verify cross-tenant access returns `403` or `404` consistently without leaking resource metadata.
- `404 Not Found`: unknown resource ID; ensure non-existent IDs never return `500` or stack traces.
- `409 Conflict`: duplicate unique keys, invalid state transitions (for example cancelling a shipped order), or optimistic concurrency version mismatches.
- `422 Unprocessable Entity`: syntactically valid payload failing domain validation rules; assert field-level error pointers are stable.
- `429 Too Many Requests`: rate limit exceeded; assert `Retry-After` header is present and parseable.

### Response Schema and Backwards Compatibility
- Required keys: every field marked `required` in the OpenAPI schema must exist with the declared JSON type (`string`, `number`, `integer`, `boolean`, `array`, `object`).
- Nullable fields: distinguish `null` vs omitted keys; a field changing from always-present string to `null` is a breaking change for strict typed clients.
- Enum evolution: removing an enum value or renaming an existing value breaks consumers; adding a new enum value requires checking whether downstream SDKs handle unknown values gracefully.
- Numeric precision: money amounts should be integer minor units (`total_cents`) or decimal strings, never unrounded floats (`19.990000000000002`).
- Timestamps: verify ISO-8601 UTC format with explicit timezone offset (`Z` or `+00:00`) rather than locale-dependent date strings.
- Additive-only rule: adding optional response fields is non-breaking, whereas renaming, removing, or narrowing the type of existing response fields is breaking.

### Pagination, Filtering, and Sorting Contracts
- Cursor pagination: verify `next_cursor` advances deterministically without duplicates or skipped rows across page boundaries, and returns `null` (or omits the cursor) on the final page.
- Limit bounds: test `limit=0`, negative limits, non-integer limits, and limits above the documented maximum to confirm clean `400`/`422` validation instead of unbounded full-table scans.
- Empty collections: return `200 OK` with `{ "items": [], "next_cursor": null }` rather than `404 Not Found`.
- Unknown filter parameters: confirm whether the API ignores unknown query params or rejects them with `400`, matching the OpenAPI contract consistently across endpoints.
- Default sort stability: when two items share the primary sort timestamp, tie-break deterministically on a unique ID column so pagination stays stable.

### Idempotency and Concurrency Contracts
- `POST` mutations supporting `Idempotency-Key`: sending the same key twice with the same body must return the original resource/status without creating a duplicate record.
- Key reuse mismatch: sending the same `Idempotency-Key` with a different request body must fail with `409` or `422` rather than silently returning the first response.
- Optimistic locking (`If-Match` / `ETag` or `version`): concurrent updates with a stale version must fail with `409` or `412 Precondition Failed` without overwriting the newer state.
- Delete idempotency: check whether repeated `DELETE /resources/:id` returns `204` or `404` per the service contract and assert consistency across routes.

### Error Payload and Header Contracts
- Content-Type: verify `application/json` (or `application/problem+json` for RFC 9457 endpoints) on every error response, including framework-generated `404` and `405` responses.
- Correlation headers: assert `X-Request-Id` is echoed or generated on both `2xx` and `4xx`/`5xx` responses for traceability.
- Sensitive data redaction: verify error bodies never echo `Authorization` headers, API keys, SQL query strings, or internal filesystem paths.
- Rate-limit headers: if the service advertises `X-RateLimit-Remaining` and `X-RateLimit-Reset`, verify they decrement across requests and reset on window rollover.

### Content Negotiation and Caching
- `Accept` header handling: confirm unsupported media types return `406 Not Acceptable` (or fallback JSON if documented) and invalid `Content-Type` on `POST`/`PUT` returns `415 Unsupported Media Type`.
- `Cache-Control`: authenticated or user-private endpoints must not return `public` caching headers; verify `no-store` or `private` on sensitive endpoints.
- Conditional `GET` (`If-None-Match`): when `ETag` matches, verify `304 Not Modified` with an empty body.
