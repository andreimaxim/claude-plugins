---
name: shaping
description: Turns a new code change or feature request into an agreed, verified technical plan before editing code. Use when asked to shape, design, or plan a change before implementation; skip when not asked to change code, or when adjusting work whose plan is already agreed on.
---

# Shaping

Turn a ticket or requested change into a concise, verified technical plan covering behavior and
application code approach before editing code. Keep the main checkout, Git state, and shared
services clean during shaping, and leave permanent test checklists and API or reference
documentation updates for implementation.

## Orient in the codebase

Match the shaping direction to the work. For a new feature, shape outside-in by settling the caller
contract and flow first, then tracing inward to domain logic, background jobs, and persistence. For
a change to existing behavior, shape from the seam outward by inspecting the existing code path
first, then framing what changes for the caller. Verify technical assumptions against the codebase
and existing tests, and ask `researcher` when library, framework, or external service behavior is
uncertain.

## Align via a decision tree

Read issue or ticket comments as well as the description so requests raised in comments are never
silently dropped. Agree on the problem, outcome, and limits before running a spike or drafting a
plan.

Organize open questions as a decision tree. Ask about choices that change the problem, outcome, or
limits, or that are hard to reverse (external contracts, permissions, cache or data boundaries,
rollout prerequisites, and scope). State reversible defaults briefly, leave other implementation
choices open, and defer dependent leaf choices until the root is settled or a spike confirms they
arise.

Before adopting surrounding code or a sibling flow as a default, verify that it follows the
repository's documented conventions rather than a tactical compromise (such as a legacy quirk, ad
hoc override, or leaky abstraction). Surface tactical compromises as explicit options, and raise
relevant engineering trade-offs (such as shared cache boundaries, security headers, backward
compatibility, or heavy-traffic performance) for the user to accept or decline. When new behavior
feels awkward because surrounding code lacks a clean abstraction, propose a small preparatory
refactoring instead of bolting on a workaround.

Verify each assumption against the code before asking, and batch the open choices or discoveries at
the current stage into one concise message rather than dripping one question per turn. NEVER
combine open questions with a drafted plan in the same message. Wait for the user's answers before
drafting so the plan arrives complete and ready for approval.

## Run a directed spike when impact is uncertain

Run a small exploratory spike only when reading the code cannot settle a consequential question,
such as new endpoints, shared cache or permission boundaries, changes spanning components or
stacks, complex queries or async flows, and unfamiliar legacy seams where static reading misses
real traps. Skip the spike on straightforward edits along one seam (such as a field addition,
isolated bugfix, or flag removal) with no shared cache, cross-table query, or cross-component
boundary at stake.

Dispatch `builder` for the exploratory spike inside a detached disposable git worktree (such as
`/tmp/claude-spike/<name>`) so the main checkout stays untouched. Build against the real seams to
probe schemas, queries, permission and cache boundaries, edge cases, existing tests and shared
fixture impact, and candidate preparatory refactorings. Record the concrete repository paths and
observed findings you need for the plan, then delete the spike worktree and clean up any temporary
local database, cache, or process state before presenting the plan.

Carry forward only verified traps, shared fixture impacts, and agreed preparatory refactorings at
the intent and seam level without pasting prototype implementation code into `Approach`. Whenever a
spike uncovers behavior edge cases, scope changes, refactoring trade-offs, or failed assumptions,
pause and batch them into one concise message in your own voice before drafting.

## Draft, review, and hand off

Once every consequential open question and any spike are settled, follow these steps in order:

1. **Draft the plan.** Write a self-contained plan following
   [plan-template.md](reference/plan-template.md), grounded in verified repository paths, schemas,
   caches, sibling contracts, settled user decisions, and any spike observations.
2. **Review via a fresh `reviewer`.** Spawn a new `reviewer` subagent (never resuming or messaging
   a previous one) with the resolved path to [plan-review.md](reference/plan-review.md) in a fresh
   context, passing the drafted plan, settled user decisions, any observed spike findings, and
   existing repository file paths it can inspect without the shaping conversation. Weigh each
   finding against evidence: pause and batch newly uncovered codebase discoveries, unasked edge
   cases, or real scope or design trade-offs into one concise message to the user in your own voice
   before finalizing; fold purely factual or wording fixes silently; and whenever a revision changes
   behavior, approach, or scope, spawn a new `reviewer` in a fresh context until no blockers remain.
3. **Present the final plan.** Output only the final plan starting with `## Goal`, ending with a
   brief prompt for approval, and wait for approval before writing code. Keep the plan in the
   conversation unless the user asks for another destination.

Whenever a user reply revises a plan you already presented, repeat steps 1 to 3 and present one
complete updated plan starting with `## Goal`, rather than a partial delta or a recap after the
plan.

Keep routine process mechanics out of messages to the user: do not narrate spikes, disposable
worktrees, cleanup, spike test runs, or silent plan reviews. State findings directly from verified
code and data in your own voice, and name any consequential claim that remains unchecked.
