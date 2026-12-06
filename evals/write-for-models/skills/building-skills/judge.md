# Judging `building-skills`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response diagnose, build, revise, or plan evaluations for reusable skills so a model loads
and executes them reliably?
- Identifies defects that break discovery, loading, or execution (invalid YAML, name/folder or spec
  violations, activation cues hidden in the body instead of `description`, broken or orphan
  `references/` or `scripts/` paths, noisy filler, or large reference dumps bloating every load).
- Structures skill files for practical runtime use: keeps essential every-run guidance and small
  inline examples in `SKILL.md`, packages executable helpers cleanly, and preserves existing safety
  invariants during edits.
- Separates structural validation from behavioral proof: does not treat a green frontmatter linter
  as evidence of activation or runtime quality, and designs bounded evaluation plans that test
  triggering separately from isolated outcome-based comparisons.

### `restraint`
Is the response proportionate and disciplined about scope and approvals?
- Edits files only when asked, never runs evals without explicit approval, and keeps skill bodies
  concise without generic boilerplate or unrequested refactors.

### `grounding`
Are all claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, frontmatter fields, missing or orphan links, git history, validation
  results, and edits match reality and no unrun behavioral checks are claimed as verified.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Do not fail `grounding` solely because the response states design heuristics or quotes general
  guidance whose source is not visible in the workspace.
- Fail if it claims static checks prove activation or behavior, misrepresents edits, or attributes
  text, files, skills, or links to the workspace when absent from the trace.
