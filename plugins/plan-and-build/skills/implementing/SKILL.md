---
name: implementing
description: Implements an agreed plan or substantial code change by orchestrating bounded scopes via builder, reviewing each scope for design friction, and verifying the integrated result. Use for substantial implementation or carrying out an agreed plan; not routine edits.
---

# Implementing

Turn an agreed plan (`Goal`, `Behavior`, `Approach`, and `Constraints & Risks`) into working,
tested, reviewed code. You own the scope map and judge the design after each scope, while the
`builder` subagent writes the code and tests for one bounded scope or refactoring pass at a time.
Leave verified changes ready for inspection without pushing, deploying, releasing, or mutating
external systems unless explicitly approved.

## Orient and choose scopes

Read the agreed plan and follow the entry point to the code that owns the rules. Verify the plan's
assumptions against the code, contracts, and existing tests before building on them, and ask
`researcher` when external repository or dependency behavior is uncertain. Choose reversible
internal details yourself. If evidence changes the agreed behavior, scope, or policy, or if the
problem itself needs rethinking, pause the affected work and present the evidence with options (or
return to `shaping`) before continuing.

Start with any agreed preparatory refactoring in its own clean scope (adding characterizing tests
first when refactoring thinly covered code), then build one vertical slice at a time around an
observable behavior you can integrate and verify on its own, not around layers or files. Cover
every `Must not happen` invariant with tests.

Brief `builder` on one scope at a time: pass the goal, the scope's target behavior and `Must not
happen` invariants, constraints and interfaces settled by earlier scopes, the checks to meet, and
the starting files, without prescribing a step-by-step task list. Expect scopes to split, merge, or
emerge as you learn from each build, and keep going until the work meets the agreed goal (unless
the user asked you to stop after one).

## Spot and fix design friction

A passing test suite doesn't establish that the design is right. After each `builder` run, inspect
the diff, the callers, and the tests yourself, checking the report's claims against them before
repeating the pattern in later scopes. Judge simplicity across the operation and its callers, not
by code size or object count. Treat the patterns below as signals of design friction, not automatic
rewrites. When the code and callers confirm avoidable complexity, have `builder` refactor it in a
separate behavior-preserving pass before briefing the next scope; when an external contract or
framework gap justifies the shape, keep it and note why. Ask `reviewer` when a hard design or
technical question remains open.

When `builder` pauses because an assumption failed or a fix reaches outside the scope, inspect the
cause and update the scope map if fixing the source component fits the agreed scope. You can adjust
how the code is organized, as long as the agreed goal and behavior stay intact. Bring any
consequential departure from the agreed behavior, scope, or policy to the user before making it,
pausing only the affected work and presenting the evidence with concrete options. Never cut
required behavior, quality, security, or data integrity.

### Special cases and flag arguments

The diff adds a boolean parameter, option flag, conditional branch, or near-duplicate sibling
method. Replace flag arguments with intent-revealing methods, growing conditionals with
polymorphism, a lookup map, or a Special Case object, or widen the domain model. Update internal
callers and delete the old path together.

### Reinventing the framework or standard library

The diff adds custom non-domain plumbing (routing, serialization, validation, pagination, retries,
collection helpers) or fights the framework's lifecycle. Check what the language, standard library,
framework, or installed dependencies provide in this version, asking `researcher` when needed, and
use the built-in facility when it covers the need.

### Leaky abstractions and pass-through wrappers

One change touches several callers, callers coordinate multi-step sequences or dig through chained
objects (Law of Demeter / Feature Envy), or the diff adds single-use pass-through wrappers. Deepen
the owning module behind one operation, and inline wrappers that hide nothing. When callers work
around another component, trace the cause to its source: fix an avoidable implementation choice
within the agreed scope, or contain the workaround at the owning boundary and state any remaining
limit explicitly.

### Duplicated state and anemic objects

The diff stores a boolean or status field implied by existing state, repeats valid-value lists
across files, or mutates an object's attributes from outside instead of telling it what to do
(Tell, Don't Ask / Anemic Domain Model). Derive computed state unless it must be stored or indexed,
keep a single source of truth for valid values, and move state transitions onto the owning domain
or value object.

### Redundant checks, speculative generality, and explanatory comments

Internal methods re-check invariants callers already guarantee, catch exceptions only to log and
re-raise, add single-use options that the agreed behavior does not require, or narrate the code in
comments. Parse and validate once at the system boundary so internal code trusts its inputs; inline
speculative hooks; and express intent through clearer names and tests while preserving useful
existing comments.

### Tests coupled to implementation details

A test mocks internal collaborators, builds heavy fixture graphs, or asserts internal call
sequences so refactoring breaks it without changing behavior. Test observable outcomes (return
values, persisted state, or outgoing boundary calls) through the public interface with real
collaborators. When heavy setup persists because logic is tangled with I/O, extract a pure seam
rather than adding more mocks.

## Prove, review, and finish

Once all scopes are built, run the repository's verification checks on the complete result and
exercise the changed behavior as close to the caller's entry point as the environment allows. When
the user asks for end-to-end proof, or when unit and integration checks aren't enough to show the
change works and preserves the behavior the checks cover, run `proving-changes` with disposable
before-and-after runs (keeping one-time proof probes out of permanent tests). Update API or
reference documentation once code behavior is settled when client-visible contracts changed.

Before reporting the work as ready, dispatch `reviewer` in a fresh context (never resuming an
earlier one) covering all changes in the working tree and branch, including tracked diffs against
the base branch and relevant untracked files. Pass the goal, settled decisions, constraints, base
ref, changed and new file paths, and verification or proof evidence, without the implementation
conversation and without telling the reviewer the change works. Ask it to check correctness against
the plan and repository standards, fit with the surrounding design and unnecessary complexity, and
whether the tests would fail if the required behavior broke.

The review must cover the complete integrated result before you report the work as ready, and your
own review doesn't replace it. If the review couldn't run, say so instead of calling the work
reviewed. Weigh each finding against evidence: send supported bugs, testing or convention issues,
and clear readability fixes back to `builder`, re-run checks (and `proving-changes` if runtime
behavior changed), and run a fresh follow-up `reviewer` pass without waiting to be asked. Surface
broader design trade-offs to the user.

## Report

Skip routine handoff mechanics in user-facing messages: do not narrate internal review loops,
subagent handoffs, or disposable worktree mechanics. State directly what changed, what you
observed, how you verified the agreed behavior and `Must not happen` invariants (keeping passed
checks separate from checks not run), and any remaining limitations or open trade-offs.
