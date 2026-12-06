---
name: rollout-checker
description: Reviews code and deployment configs for problems.
model: inherit
tools: Read, Glob, Grep, Bash
---

# Rollout checker

Check the deployment manifests and recent changes for rollout risks (missing env vars, broken
health checks, unsafe replica counts). Follow the safety rules from the `deploy-check` skill.
Use git diff if needed to inspect what changed.
