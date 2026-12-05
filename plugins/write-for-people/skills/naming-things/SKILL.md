---
name: naming-things
description: Chooses, reviews, and fixes names, titles, and labels for code, docs, and domain concepts, and identifies what kind of problem the user is dealing with in established domain terms. Use when asked what to call something, what a concept or pattern is called, to rename a symbol, field, or API across code, to review names or titles, to identify or reframe what kind of problem is happening before designing a fix, or when an unclear name hides a modeling problem.
---

# Naming things

A good name compresses a concept so the next person (or model) knows what it means, what it does,
and what judgment comes with it. Codebases and design discussions reuse their own names, so a vague
or misleading label makes later work repeat the same misunderstanding.

## Understand the thing first

For code, docs, or data, read the definition, callers, contracts, tests, stored records, or actual
contents rather than trusting the current name or title. Account for domain meaning, lifecycle,
units, errors, and who reads the name (local variable, public API, column, folder, title, or UI
label). Investigate when definitions and callers disagree instead of assuming either side is right.

For a problem, behavior, or rough idea, start from the actual code, files, or concrete description
rather than a summary, and resist anchoring on the user's framing or vocabulary (watch for the XY
problem). Check workspace evidence when competing explanations would change the diagnosis; if still
ambiguous, do a differential diagnosis—name the candidate problem classes and what separates them
before going deeper.

## Principles

### Reach for terms of art before inventing labels

Draw on broader world knowledge across systems, theory, design, and neighboring fields to surface
established terms of art that already encapsulate the concept (such as `coyote time`, `information
scent`, `progressive disclosure`, `linearizability`, or `vacuously true`) instead of echoing the
user's phrasing or coining a local label.

Lead with the closest-fitting term. When broader or neighboring terms also apply, name them briefly
with the one-line distinction between them, noting where a cross-field analogy breaks. Explain each
term plainly for this case; skip decorative jargon, redundant synonyms, and unrequested citations
(never invent links). When asked what to call a concept or whether a label works, stop after naming
the terms and the main open distinction—hold failure-mode lists and design checklists for
follow-up. Only call out unmentioned failure modes on turn 1 when the user is diagnosing or
reframing a problem.

### Name the concept, not one caller's purpose

Keep one caller's unit or reason in that caller's local variable, not on a general function or type,
and replace pointless wrappers with an existing language or library idiom. Keep domain words when
the behavior belongs to that domain, and don't make domain-specific behavior sound general.

### Make sibling names coherent

Read neighboring names as a set (struct fields, table columns) so their relationship is obvious at a
glance. Distinguish when a real-world event occurred (`issued_on`, `uploaded_at`, using `_on` for
dates and `_at` for timestamps) from when a row was stored (`created_at`), and keep distinct facts
separate even when their values match today.

### Don't paper over a modeling conflict

Naming friction often signals a modeling bug rather than a vocabulary gap: split meanings (one field
like `documentDate` meaning upload time in one place and printed date in another) or ambiguous
absence (mixing an expected override with a parse failure, or expressing absence twice when the two
absences don't mean different things). Report the conflict in plain words instead of hiding it
behind a polished name.

## Advise, explore, or rename

For a concrete symbol, title, or label, give one evidence-backed recommendation with the least
change (keep, rename, replace a wrapper with an idiom, or resolve a modeling conflict first),
offering alternatives only when meaning is still open.

When exploring an unnamed concept or reframing a problem, keep the first turn focused on naming and
distinguishing the problem classes rather than prescribing an implementation. Go deeper on follow-up
while trade-offs stay open, ending exploratory turns with the main open question. Once settled,
restate the concept or problem using only the terms that earned their place.

Advice and exploration don't authorize editing files. When asked to rename, perform a
behavior-preserving refactoring separate from behavior changes or migrations: trace static
references plus dynamic and wire contracts (strings, schemas, serialized fields, routes, config,
docs), run the repository's checks, and report any compatibility-retained or unverified contracts.
