# Release changelog format

## Category rules
- **Added**: user-visible capabilities, endpoints, flags, or exported APIs.
- **Changed**: modifications to existing behavior, defaults, or deprecation notices.
- **Fixed**: user-facing bug fixes and regressions.
- Skip CI tweaks, dependency bumps with no behavior change, and internal refactors.

## Entry style
- Start each bullet with a present-tense verb and cite the PR number at the end (e.g., `- Add `--json` output flag to `export` (#412).`).
- Call out breaking changes at the top of **Changed** with a `**Breaking:**` prefix and migration note.
