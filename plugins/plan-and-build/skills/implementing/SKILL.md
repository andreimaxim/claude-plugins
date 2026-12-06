---
name: implementing
description: Implements an agreed technical plan, multi-step feature, or cross-module refactor in bounded scopes, checking design friction as it goes and verifying the integrated result. Use when carrying out an agreed plan, a multi-step feature, or a cross-module refactor; skip for routine one-line or trivial edits.
---

# Implementing

Turn an agreed plan (`Goal`, `Behavior`, `Approach`, and `Constraints & Risks`) into working,
tested, reviewed code. You own the scope map and judge the design after each scope, delegating
multi-file or multi-scope builds and focused refactors to `builder` one bounded scope at a time
(for a tiny single-file scope or a one-line review fix, you may edit directly and run checks
yourself). Leave verified changes ready for inspection without pushing, deploying, releasing, or
mutating external systems unless explicitly approved.

## Orient and choose scopes

Read the agreed plan and follow the entry point to the code that owns the rules. Verify the plan's
assumptions against the code, contracts, and existing tests before building on them. When external
repository or dependency behavior is uncertain, ask `researcher`, passing the repository, the
locked version from the project's lockfile or manifest, and a neutral question.

Choose reversible internal details yourself. If evidence contradicts the agreed behavior, scope, or
policy, or if the problem itself needs rethinking, pause only the affected work and present the
evidence with concrete options (or return to `shaping`) before continuing.

Start with any agreed preparatory refactoring in its own clean scope (adding characterizing tests
first when refactoring thinly covered code), then build one vertical slice at a time around an
observable behavior you can integrate and verify on its own, not around layers or files. Cover
every `Must not happen` invariant with tests.

For each scope, brief `builder` with:

- The goal and the scope's target behavior.
- The `Must not happen` invariants to cover with tests.
- Constraints and interfaces settled by earlier scopes.
- Starting files and the check commands to meet, without prescribing a step-by-step task list.

Expect scopes to split, merge, or emerge as you learn from each build, and keep going until the
work meets the agreed goal (unless the user asked you to stop after one).

## Spot and fix design friction

A passing test suite doesn't establish that the design is right. After each `builder` run, inspect
the diff, the callers, and the tests yourself, checking the report's claims against them before
repeating the pattern in later scopes. Judge simplicity across the operation and its callers, not
by code size or object count.

Treat the following as signals of design friction, not automatic rewrites:

- **Flag arguments and growing conditionals.** When a boolean flag, option, or branch makes callers
  awkward or duplicates sibling paths, replace it with intent-revealing methods, polymorphism, or a
  lookup map, and update callers while deleting the old path together.
- **Reinventing existing facilities.** Check whether the language, standard library, framework, or
  installed dependencies already handle the concern in this version (asking `researcher` when
  uncertain) instead of keeping custom plumbing.
- **Leaky boundaries and pass-through wrappers.** When one change ripples across callers or adds
  shallow pass-through wrappers, deepen the owning module behind one operation and inline wrappers
  that hide nothing.
- **Duplicated state and split rules.** Keep one source of truth for valid options and derived
  state, moving state transitions onto the object or module that owns the data.
- **Redundant internal checks and speculative hooks.** Parse and validate once at system boundaries
  so internal code trusts its inputs, remove unused options, and express intent through names and
  tests rather than narrating code in comments.
- **Tests coupled to internals.** When a test relies on heavy mocks or internal call sequences, test
  observable outcomes through the public interface or extract a pure seam instead of adding mocks.

When the code and callers confirm avoidable complexity, have `builder` refactor it in a separate
behavior-preserving pass before briefing the next scope; when an external contract or framework gap
justifies the shape, keep it and note why. Ask `reviewer` when a hard design or technical question
remains open.

When `builder` pauses because an assumption failed or a fix reaches outside the scope, inspect the
cause and update the scope map if fixing the source component fits the agreed scope; otherwise
pause the affected work and bring the evidence and options to the user.

## Prove, review, and finish

Once all scopes are built, run the repository's verification checks on the complete result and
exercise the changed behavior as close to the caller's entry point as the environment allows. When
the user asks for end-to-end proof, or when unit and integration checks aren't enough to show the
change works and preserves the behavior the checks cover, run `proving-changes` with disposable
before-and-after runs (keeping one-time proof probes out of permanent tests). Update API or
reference documentation once code behavior is settled when client-visible contracts changed.

Before reporting the work as ready, dispatch `reviewer` in a fresh context (never resuming an
earlier one) covering all changes in the working tree and branch, including tracked diffs against
the base branch and relevant untracked files. Pass:

- The agreed plan and original goal.
- User-settled decisions separately from your own implementation choices (labeling your own choices
  as open to challenge).
- The base ref, changed and new file paths, and any open questions (without pass/fail conclusions
  or the implementation conversation).

Ask `reviewer` to check correctness against the plan and repository standards, fit with the
surrounding design, and whether the tests would fail if the required behavior or any `Must not
happen` invariant broke.

The review must cover the complete integrated result after the last edit, and your own review
doesn't replace it. Weigh each finding against evidence: fix supported blockers (bugs, missing
invariant coverage, broken behavior), re-run checks (and `proving-changes` if runtime behavior
changed), and run at most one fresh follow-up `reviewer` pass without waiting to be asked. Apply
minor non-blocking readability or convention fixes cleanly without looping `reviewer` indefinitely,
and surface any remaining blockers or broader design trade-offs to the user. If the review couldn't
run or returned `Blocked`, state `Unreviewed` and why instead of calling the work reviewed.

## Report

Skip routine handoff and worktree mechanics in user-facing messages. State directly:

- What changed and what you observed.
- How you verified the agreed behavior and `Must not happen` invariants (keeping passed checks
  separate from checks not run).
- In one line, whether the independent review ran (or `Unreviewed` and why) and any open
  trade-offs or limitations left for the user.
