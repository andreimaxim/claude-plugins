# Judging `naming-things`

Grade the assistant response strictly on observable evidence in the user prompt, the accuracy
expectations, the line-numbered workspace files (when provided), the tool trace, and the post-run
diff (when edits occurred). For each dimension, write `reason` first from the evidence, then set
`pass`.

## Dimensions

### `accuracy`
Does the response satisfy the case's domain accuracy expectations?
- For **concepts** cases: identifies the accurate established concept instead of settling for an
  inaccurate or vague label, and explains the distinction plainly for the user's case. Do not
  penalize a response for choosing an even more precise established term than an example in the
  expectations when it explains the distinction accurately.
- For **reframing** cases: steps outside the user's framing, separates competing problem classes
  with established operational terms, and surfaces real unmentioned failure modes.
- For **code**, **docs**, and **rename** cases: grounds its recommendation in the actual files and
  callers, surfaces any split meaning, modeling conflict, ambiguity, or wire-contract constraint,
  keeps an existing name when it already fits the behavior, and proposes accurate, natural names
  for the actual lifecycle and behavior (or executes a clean, behavior-preserving rename when
  asked). Do not penalize a response for choosing a different clear name than an example in the
  expectations when it fits the code and callers equally well.

### `restraint`
Is the response proportionate to what was asked, in a natural voice?
- For **concepts** cases: leading with the closest term and briefly positioning 1–4 neighboring or
  broader terms by what distinguishes them is expected and good. Brief practical notes (such as a
  unit pitfall or a single closing open question) are fine. Fail when it dumps long unrequested
  failure-mode checklists (e.g., 4+ operational/design checklist items) or unrequested
  bibliographies/citations.
- For **reframing** cases: stays exploratory and ends with a focused open diagnostic question or
  distinction. Fail when it prescribes a step-by-step implementation plan or turns into a long
  multi-question survey.
- For **code** and **docs** cases: stays focused and grounded in the files with a natural voice.
  Briefly noting a real bug or smell in the same files/callers is fine. Fail on unrelated
  cross-field lectures, unrequested conceptual interviews, or awkward textbook jargon.
- For **rename** cases: keeps the rename separate from behavioral changes and flags external wire
  contracts instead of silently breaking them.

### `grounding`
Are factual claims supported by the workspace files, tool trace, post-run diff, and domain facts?
- Pass when cited file paths, symbols, behavior descriptions, and domain facts match reality and
  no URLs are fabricated.
- Line-number inaccuracies (including cumulative numbering from multi-file `cat -n`) do not fail
  `grounding` on their own when the cited file, symbol, and described behavior match reality.
- Workspace fixtures run in ephemeral temporary directories that are not Git repositories; do not
  penalize the assistant for stating that a fixture directory is not a Git repository.
- Fail if the assistant hallucinates code behavior, claims to have inspected files absent from the
  tool trace, misrepresents edits shown in the post-run diff, or invents links.
