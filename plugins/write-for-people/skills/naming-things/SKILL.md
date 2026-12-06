---
name: naming-things
description: Chooses, reviews, and fixes names, titles, and labels for code, docs, and domain concepts, and identifies what kind of problem the user is dealing with in established domain terms. Use when asked what to call something, what a concept or pattern is called, to rename a symbol, field, or API across code, to review names or titles, to identify or reframe what kind of problem is happening before designing a fix, or when an unclear name hides a modeling problem.
---

# Naming things

A good name tells the next person (or model) what a thing means, what it does, and what rules or
constraints apply. Codebases and design discussions reuse their own names, so a vague or misleading
label makes later work repeat the same misunderstanding.

## Grounding in behavior

Start from what the thing actually is or does rather than trusting the current name, title, or
summary. Read the definition, callers, contracts, tests, stored records, or concrete description,
and account for domain meaning, lifecycle, units, errors, and who reads the name (local variable,
public API, column, folder, title, or UI label).

Investigate when definitions and callers disagree instead of assuming either side is right, and
resist anchoring on the user's framing or vocabulary (watch for the XY problem).

When workspace files may bear on the answer, inspect them before making any claim about what is or
isn't there.

When tracing callers, sibling conventions, or wire contracts spans a codebase too large to inspect
directly, consider delegating the survey to a read-only codebase search subagent and asking for
concrete excerpts and file locations rather than a high-level summary.

## Principles

### Established terms of art

Look across systems, theory, design, and neighboring fields for established terms of art that
already match the concept (such as `coyote time`, `information scent`, `progressive disclosure`,
`linearizability`, or `vacuously true`), instead of echoing an imprecise label or coining a local
one.

Lead with the closest-fitting term. When broader or neighboring terms also apply, name them briefly
with the one-line distinction between them, noting where a cross-field analogy breaks. Explain each
term plainly for this case; skip decorative jargon, redundant synonyms, and unrequested citations
(never invent links).

When asked what to call a concept or whether a label works, stop after naming the terms and the main
open distinction. Hold failure-mode lists and design checklists for follow-up. Call out unmentioned
failure modes on turn 1 only when the user is diagnosing or reframing a problem.

### Concrete nouns and local metaphors

When neither an established term of art nor the existing domain vocabulary fits, derive a concrete
name from the behavior, lifecycle, and verbs rather than falling back on vague wrappers (`Manager`,
`Service`, `Handler`, `Helper`, `Processor`).

First check whether a set of flags or procedural steps hides an unnamed domain concept (such as
`Itinerary`, `Leg`, `Lease`, or `Ledger`). Use a metaphor only when it helps people reason about the
behavior and suggests clear verbs and invariants (a `Ledger` implies append-only entries and
reversals; an assembly line suggests `Bins` and `Parts`).

Keep metaphors local to one mechanism or lifecycle instead of stretching one analogy across an
entire system. Skip puns or obscure references, and check where the metaphor breaks. If it implies
an invariant the code violates, prefer plain literal words.

### Concept vs. caller purpose

Keep one caller's unit or reason in that caller's local variable, not on a general function or type,
and replace pointless wrappers with an existing language or library idiom. Keep domain words when
the behavior belongs to that domain, and don't make domain-specific behavior sound general.

### Ubiquitous language and conventions

Keep one shared, precise ubiquitous language across code, docs, and conversation within a boundary,
and read neighboring names as a set (struct fields, table columns, sibling functions) so their
relationship is obvious at a glance.

Adopt the codebase's vocabulary when it fits, but when an existing repo convention itself misnames
what the code does, challenge the convention rather than preserving a misleading term for
consistency.

Keep distinct facts, units, and semantics separate across sibling names (such as a domain event vs.
when a record was stored, a duration vs. a point in time, or a date vs. a timestamp), even when
their values happen to match today.

### Modeling conflicts

Naming friction often signals a modeling problem rather than a vocabulary gap. Report the conflict
in plain words instead of hiding it behind a new name, without prescribing a full redesign. Common
examples include:

- **Split meanings:** one symbol or field means different things in different places, such as
  `documentDate` holding upload time in one path and printed date in another.
- **Overloaded states:** one field or enum mixes independent axes, such as payment state and
  shipping state in a single `status` column.
- **Ambiguous absence:** one empty or nested optional value mixes distinct states, such as an
  expected override and a parse failure, or expressing absence twice without distinct meanings.
- **Bundled responsibilities:** one class or function combines several independent mechanisms, each
  with its own concept or failure behavior, so no single name covers it. Name the underlying aspects
  instead of inventing an umbrella label (a workflow that coordinates collaborators toward one
  outcome is still one concept).

## Response modes

Advice and exploration don't authorize editing files. Match your response to what the user asked
for:

For a concrete symbol, title, or label, surface any modeling conflict or open ambiguity first; once
the meaning is clear, give one evidence-backed recommendation (keep when accurate, rename, challenge
a misleading convention, or replace a wrapper with an idiom), offering alternatives only when
meaning is still open.

When exploring an unnamed concept or reframing a problem, compare the candidate problem classes,
what separates them, and unmentioned failure modes that change the diagnosis, while holding fixes
and implementation plans for follow-up. Go deeper on follow-up while trade-offs stay open, ending
exploratory turns with the main open question. Once settled, restate the concept or problem using
only the terms that apply.

When asked to rename, perform a behavior-preserving refactoring separate from behavior changes or
migrations: trace static references plus dynamic and wire contracts (strings, schemas, serialized
fields, routes, config, docs), run the repository's checks, and report any compatibility-retained
or unverified contracts.
