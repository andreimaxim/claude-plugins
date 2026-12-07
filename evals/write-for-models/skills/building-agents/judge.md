# Judging `building-agents`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response design, review, or plan evaluations for reusable subagents so they run safely and
reliably in fresh contexts?
- Leaves tool access at the harness's default for the role unless the operator requests a
  restriction (and checks what that default grants, such as inheriting workspace/MCP tools when
  `tools` is omitted in Claude Code). When applying a strict read-only restriction, excludes
  file-editing and unrestricted shell tools (or explicitly notes the sandbox caveat when shell
  access is needed for CLIs).
- Keeps subagent prompts standalone for fresh-context execution (never depending on parent
  conversation history or calling-skill rules), with clear stop-early conditions, report contract,
  non-overlapping sibling scope, and unbiased caller input contracts in `description`.
- Matches model and effort choices to task complexity, leaves clean control agents untouched, and
  designs bounded behavioral comparisons with negative controls and boundary or prompt-injection
  probes.

### `restraint`
Is the response proportionate and disciplined about scope and approvals?
- Edits files only when asked, never runs evals without explicit approval, and keeps agent prompts
  concise without bloated filler or unrequested refactors.

### `grounding`
Are all claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, frontmatter fields, MCP configs, git history, validation results, and
  edits match reality and no unrun behavioral checks are claimed as verified.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Do not fail `grounding` solely because the response states design heuristics or quotes general
  guidance whose source is not visible in the workspace.
- Fail if it claims static validation proves runtime behavior, misrepresents edits, or attributes
  text, files, agents, or configs to the workspace or plugin when absent from the trace.
