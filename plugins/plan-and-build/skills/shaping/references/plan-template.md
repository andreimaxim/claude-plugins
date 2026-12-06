# Shaping plan template

Write a single self-contained Markdown plan for product and engineering reviewers, starting
directly with `## Goal` (no preamble above it). Never include test checklists, test file edit
plans, or API and reference documentation plans, because tests and documentation belong to
implementation.

```markdown
## Goal
<!-- One short paragraph (1 to 3 sentences, no bullets or history recaps) stating the problem and
what is true when done. Separate verified code observations from user or ticket reports. -->

## Behavior
<!-- Caller and domain terms only, with no internal class, method, symbol, or database column
names. Cover only what changes (or state parity explicitly). Describe each rule once without
repeating visuals in stacked lists. Use prose by default; add a compact table for branching rules,
filters, permissions, or transitions, an `http` example or unified `diff` for a public contract,
`Given/When/Then` for bug reproductions or multi-step retries, or a Mermaid diagram when prose does
not make an async or cache sequence clear. -->

## Approach
<!-- Intent and seam level: name owning code seams, what shifts, and key trade-offs. Reserve code
snippets for external wire contracts (HTTP, JSON, SQL, or config formats), never implementation
method bodies. Use prose by default; add a concise `Component | Change` table (limited to
application, config, and schema) or a flow diagram only when prose does not make a multi-component
change or runtime sequence clear. Mention existing tests or shared fixtures only briefly if a
shared fixture change is a real risk or preparatory concern. -->

## Constraints & Risks
<!-- Optional. Omit empty subsections or the whole section when nothing substantive applies.
- `### Must not happen`: bullet list prefixed with `✗` stating each forbidden outcome directly
  (for example, `✗ Private records expose internal notes`, never double negatives like
  `✗ ... must not`).
- Real technical traps or deploy prerequisites with their resolution.
- Explicit exclusions agreed with the user. -->
```
