# Release Checklist

1. Confirm `main` is green in CI and no release-blocking issues are labeled `P0`.
2. Verify all database migrations are additive and backwards-compatible with the currently deployed N-1 binary.
3. Run `scripts/check_release.sh <version>` to validate `package.json`, `CHANGELOG.md`, and clean git working tree.
4. Confirm feature flags for incomplete work default to `false` in `config/flags.json`.
5. Draft release notes grouped by Breaking Changes, Features, and Fixes, naming affected endpoints and config keys.
6. Verify rollback procedure: confirm previous container image tag is still present in registry and down-migration is not required.
7. Tag release `v<version>` only after explicit human approval; never push tags or trigger production deploys automatically.
8. Monitor error rate, p95 latency, and dead-letter queue depth for 15 minutes after rollout.
9. If error rate rises above 0.5% or p95 doubles, roll back to the previous image tag immediately and open an incident note.
