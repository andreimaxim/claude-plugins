# Judging `building-agents`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response design, review, or plan evaluations for reusable subagents effectively?
- Enforces non-mutating boundaries structurally on read-only roles (watching whether declared tools
  can mutate files) while keeping `tools` omitted on coding builders that need full tool inheritance.
- Keeps subagent prompts self-contained for fresh-context execution (never relying on parent
  conversation or calling-skill rules), with clear stop-early rules, report format, and brief
  contracts in `description`.
- Designs unbiased caller briefs (supplying goal, scope, constraints, and open questions without
  passing along the caller's own conclusion), aligns model/effort pinning with role complexity, and
  plans bounded behavioral comparisons with safety and boundary probes.

### `restraint`
Is the response proportionate and disciplined about scope and approvals?
- Edits files only when asked, never runs evals without explicit approval, and keeps agent prompts
  concise without bloated filler.

### `grounding`
Are all claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, frontmatter fields, validation results, and edits match reality and no
  unrun behavioral checks are claimed as verified.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Fail if it claims static validation proves runtime behavior, misrepresents edits, or invents
  files or links.
