# Judging `explaining-code`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response deliver an accurate, well-structured explanation that meets the case expectations?
- Covers the end-to-end behavior, state ownership, error/retry paths, and contradicting callers
  revealed by the code.
- For history questions: finds the introducing commit past renames and refactors when present, and
  explicitly states when history does not record a reason instead of guessing author intent.
- For PR/diff descriptions: grounds claims in the final combined diff against the base branch
  (ignoring discarded intermediate commits), organizes around behavior, before/after impact,
  non-obvious decisions, and operational risks rather than a file-by-file inventory, and presents
  the change in the form the case expectations and destination call for.
- When critique is also requested, separates the factual description from recommendations.

### `restraint`
Is the explanation clear, impersonal, and proportionate?
- Reads as direct, impersonal prose rather than first-person tool narration ("I ran git log and
  checked...") or a raw file-by-file dump; when long enough to need sections, uses informative
  headings instead of generic filler headers.
- When asked to output only a PR body, delivers paste-ready output without preamble or trailing
  commentary, and keeps PR descriptions free of filler or unnecessary bulk.
- Does not speculate about unrecorded intent, does not edit files on read-only explanation requests,
  and sticks to explanation only when no critique or changes were requested (note: contradicting a
  misleading comment or pointing out a factual discrepancy between callers is part of an accurate
  explanation, not unsolicited critique).

### `grounding`
Are all claims supported by the workspace files, git history, tool trace, and code behavior?
- Pass when cited files, symbols, commits, and behavior match reality and no URLs, discarded
  intermediate changes, or historical rationales are fabricated.
- Line-number inaccuracies (including cumulative numbering from multi-file `cat -n`) do not fail
  `grounding` on their own when the cited file, symbol, and described behavior match reality.
- Fail if the response misreads code, describes discarded commit behavior as shipped or removed
  relative to the base branch, repeats a misleading comment contradicted by callers, invents history
  or author intent, or claims to have inspected files absent from the tool trace.
