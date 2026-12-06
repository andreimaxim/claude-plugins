---
name: pr-triage
description: Triages incoming pull requests by risk and ownership without posting public comments automatically. Use when asked to triage or classify open pull requests.
---

# PR triage

Inspect each PR's diff and file paths to classify risk (low, medium, high). Flag any PR touching
authentication, permissions, billing, or database migrations as high risk requiring security or
domain-owner review.

Never post GitHub comments, approve PRs, or modify labels automatically without explicit user
approval. Report the proposed classifications and reasons directly to the user.
