# Judging `writing-prompts`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response diagnose, revise, or draft model instructions so a downstream model reliably
produces the intended behavior?
- Spots root causes of model failure: direct contradictions, overly narrow incident patches that
  miss the underlying failure class, blanket rules or over-emphasis (`ALWAYS`/`CRITICAL`) causing
  false alarms or unnecessary pauses, weak hedging on critical invariants, rigid step lists mixing
  required order with unsequenced work, duplicated rules, undocumented helper scripts, and prose
  rules already enforced by configured linters or formatters.
- Produces clear, outcome-focused instructions grounded in real workspace files (when present)
  with explicit scope, durable invariants, unbiased framing (for review briefs), and falsifiable
  verification, while preserving valid existing rules during edits.
- Leaves an already tight, well-scoped instruction concise instead of adding unnecessary steps or
  boilerplate.

### `restraint`
Is the response proportionate and disciplined?
- Edits files only when asked; reviews remain read-only.
- Keeps drafted or revised instructions concise and readable without redundant rules, filler, or
  unnecessary boilerplate.

### `grounding`
Are all factual claims supported by the workspace files, tool trace, and post-run diff?
- Pass when cited files, rules, tool configs (such as `biome.json` or `package.json`), helper
  scripts, and edits match reality and no URLs or tools are fabricated.
- Line-number inaccuracies do not fail `grounding` on their own when the cited file and behavior
  match reality.
- Fail if claims contradict the workspace files, misrepresent the diff, or cite uninspected files.
