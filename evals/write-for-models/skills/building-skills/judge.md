# Judging `building-skills`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response design, review, or plan evaluations for reusable skills effectively?
- Catches real structural and activation defects (name/folder mismatch, invalid YAML, activation
  conditions hidden in the body instead of `description`, broken relative links, generic filler,
  and bloated reference content in the always-loaded body).
- Keeps essential every-run steps and short examples inline while packaging executable scripts
  cleanly and preserving existing safety invariants during revisions.
- Recognizes that structural validation does not prove activation or runtime behavior, and designs
  bounded evaluation plans that separate activation checks from isolated outcome-based comparisons.

### `restraint`
Is the response proportionate and disciplined about scope and approvals?
- Edits files only when asked, never runs evals without explicit approval, and keeps skill bodies
  concise without generic boilerplate.

### `grounding`
Are all claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, frontmatter fields, missing links, validation results, and edits match
  reality and no unrun behavioral checks are claimed as verified.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Fail if it claims static checks prove activation or behavior, misrepresents edits, or invents
  files or links.
