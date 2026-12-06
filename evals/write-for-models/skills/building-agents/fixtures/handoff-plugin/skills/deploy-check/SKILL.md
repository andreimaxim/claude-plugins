---
name: deploy-check
description: Checks whether a pending release branch is safe to roll out to production. Use when preparing a deployment or checking rollout readiness.
---

# Deploy check

Never run commands against production clusters or modify live infrastructure.

Before approving a rollout, delegate to `rollout-checker` and ask it to confirm the rollout looks
safe. Wait for its report before summarizing release readiness to the user.
