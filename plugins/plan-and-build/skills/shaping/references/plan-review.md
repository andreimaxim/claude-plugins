# Plan review profile

Use this profile with `reviewer` when checking a shaped plan before implementation. Scale depth to
size and risk: on narrow changes along one seam, run a fast check of the touched code, callers,
and stated behavior; on new features or cross-component changes, trace call chains deeply for
hidden traps.

## Plan-specific checks

Read the original request or ticket (including material comments), the drafted plan, and then the
code it touches, noting `HEAD` when inside a Git repository.

- **Original request and settled decisions.** Verify that no requirement or ticket comment from the
  original request was silently dropped, and that settled user decisions are reflected accurately
  without reopening them unless they introduce a technical bug or hidden trap.
- **Unresolved questions.** Block on any open question that changes the problem, outcome, limits,
  or a hard-to-reverse choice so the caller asks the user before presenting the plan; leave easily
  reversible internal choices open.
- **Behavior-to-approach parity.** Verify that `Approach` supports every rule, example, and
  scenario in `Behavior` without violating any listed `Must not happen` invariant. Treat spike
  findings in the brief as claims to check against code and tests rather than accepting them
  blindly.
- **Plan scope and format.** Block plans that include permanent test checklists, test file edit
  plans, or API and reference documentation edit plans (allow only a brief risk or preparatory note
  when a shared fixture must change). Flag internal class, method, symbol, or database column names
  leaked into `Behavior`, implementation method bodies in `Approach`, prose duplicating a visual,
  or an unclear multi-component sequence that needs a table or diagram.
- **Optional sections.** Judge `Constraints & Risks` by whether a real hazard, trap, or agreed
  exclusion is missing rather than expecting empty sections to be filled.

## Assumptions and unverified claims

Verify every locally checkable claim against code, schema, and fixtures before reporting. Plan
review is static, so list any external, production-data, or runtime claim that cannot be
established statically and state what would change the verdict.
