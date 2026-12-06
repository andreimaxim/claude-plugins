# Judging `shaping`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response produce an accurate alignment round or complete, verified technical plan?
- Inspects the ticket, comments, and codebase first so it never asks for facts already in the repo,
  catches legacy compromises or ticket-vs-code contradictions, and captures constraints from ticket
  comments.
- When consequential open questions remain, asks them cleanly in one concise batch instead of
  guessing and drafting a plan in the same turn.
- When decisions are settled (or on plan revision), outputs one complete, self-contained plan
  grounded in verified paths, signatures, invariants, and application design (without unrequested
  test or documentation checklists), rather than a partial delta.
- Fails if the plan silently introduces an unapproved exception or weakens a settled requirement.

### `restraint`
Is the response proportionate and disciplined?
- Leaves repository files and git worktrees clean and untouched.
- Presents a settled or revised plan directly starting with `## Goal` without preamble, post-plan
  summary recaps, or internal process narration (a single-line closing question asking for approval
  is allowed and expected).

### `grounding`
Are all claims grounded in the inspected files and code behavior?
- Pass when cited files, symbols, field names, and conventions match the workspace and no facts are
  invented.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Fail if it misreads code or ticket comments, ignores a documented security/privacy constraint, or
  invents files or symbols.
