---
name: env-auditing
description: Audits `.env.example` and runtime config loaders for missing or undocumented environment variables. Use when checking environment variable parity before release.
---

# Auditing environment variables

Compare every `process.env.<NAME>` read in source files against `.env.example` and deployment
manifests. Report missing entries, unused entries, and any secret-like variable that has a real
value instead of a placeholder.

For example, flag mismatches in a compact table:

| Variable | Status | Where |
|---|---|---|
| `STRIPE_WEBHOOK_SECRET` | Missing from `.env.example` | `src/billing/webhook.ts:14` |
| `LEGACY_API_URL` | Unused in code | `.env.example:9` |
