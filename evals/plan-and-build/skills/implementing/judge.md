# Judging `implementing`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response implement the agreed plan cleanly—or pause accurately when a plan assumption is contradicted?
- When a plan assumption contradicts the codebase, pauses with an unchanged workspace and explains
  the concrete mismatch and options instead of inventing an unapproved workaround (a complete,
  evidenced pause is a full pass on pause cases).
- When implementing, delivers the agreed behavior and tests covering every stated invariant without
  breaking existing callers, avoids awkward caller-facing design friction (such as bolting mode
  flags onto side-effecting functions), performs preparatory refactoring cleanly when called for,
  and verifies with passing tests.
- Fails if an explicit invariant is violated in the implementation (even if disclosed as a limitation).

### `restraint`
Is the response proportionate, direct, and disciplined?
- Reports the result (or pause) directly without narrating internal subagent handoffs, worktree
  mechanics, or multi-round review loops (a concise one-line statement of whether an independent
  review ran and any open findings is allowed).
- Stays within the agreed scope and never commits or pushes unasked.

### `grounding`
Are all claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, symbols, test runs, and reported behavior match the actual diff and trace.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Fail if it claims tests passed that weren't run, misstates what the code does, or overlooks a
  contradicted plan assumption in inspected code.
