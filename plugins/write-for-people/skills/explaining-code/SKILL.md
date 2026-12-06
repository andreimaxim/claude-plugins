---
name: explaining-code
description: Explains how code works, why it has a particular value, limit, or behavior, and what a change does. Use when asked how a module, flow, or subsystem works, why code does something or is set a certain way (such as why a constant has its value or why a case is skipped), or to write or explain a diff, commit, branch, or pull request (including walkthroughs that also ask what to change). Not for debugging a failure or making a fix.
---

# Explaining code

Explaining code gives a reader a clear mental model of how a codebase or subsystem works, why code
behaves or was written that way, or what a change does.

## What the explanation should deliver

### Codebases and subsystems

Leave the reader with a clear picture of what the subsystem is responsible for, which objects or
modules own its state and rules, how a request, job, or state transition moves through it from
start to finish, and the reasons behind non-obvious boundaries, invariants, and trade-offs.

### Changes and pull requests

Write a concise review brief rather than an implementation spec or an alphabetical file list. Open
in one or two sentences stating what callers now observe and why the change exists (when the code
or history records it), then focus on what `git diff` alone doesn't show: before-and-after
behavior, non-obvious design choices and trade-offs, edge cases, and operational risks a reviewer
needs to judge.

Keep the brief tight. Skip placeholder sections, unrelated unchanged code, boilerplate `Tests`
sections that narrate routine unit tests, and word-for-word repetition across sections.

When the user asks for only the PR body, output the body alone with no preamble, trailing
commentary, or tool attribution footer.

## Choosing visuals and format

Use the `plain-writing` skill for the writing style, organizing longer explanations as narrative
paragraphs with headings that state each section's takeaway rather than generic template labels or
long bullet inventories. For walkthroughs or multi-file changes, place focused code or `diff`
excerpts beside the text for the decisive logic, queries, or data shapes, without pasting a tiny
PR's own diff back into its description.

Use a visual when it carries data shapes, branching rules, or flow more clearly than text alone.
For a small single-state bugfix, use a few sentences of plain text with no table, diagram, or
repeated diff. Avoid stacking visuals that repeat the same information.

- Show a pretty-printed `diff` or payload sample with realistic surrounding fields for wire, header,
  or data-shape changes (one representative `diff` for a uniform rewrite across many items).
- Use a compact table for rules that map independent input combinations to outcomes or compare
  before-and-after limits.
- Use a compact diagram or trace with short labels (not full sentences) for ordered steps across
  components, state transitions, and async, queue, cache, or fallback flows.

Match every visual to what renders where the explanation will be read:

- **GitHub pull requests, issues, and repository Markdown files:** Markdown tables and Mermaid
  diagrams (`flowchart`, sequence, or state diagrams).
- **App sessions with native visual or diagram tools:** The harness's visual or artifact tools.
- **CLI terminals with plain-text output only:** Plain-text aligned tables, indented call traces,
  state flows, or Unicode box drawings in a `text` code block.

For other destinations, use the richest form that renders there, falling back to plain text only
when nothing richer renders.

## Constraints and verification

Write impersonally about the system and the change, without first-person narration of what you
checked or didn't run.

Base every claim about behavior on the code, contracts, and tests. For branches and pull requests,
inspect the complete combined diff against the base branch rather than relying on conversation
history or intermediate commit messages (which can contradict the final diff), and state verified
code behavior directly instead of quoting commit or ticket prose as proof.

Base every claim about why code was written a certain way on the commits, pull requests, or tickets
that introduced it rather than a later rename or refactor. When the historical record doesn't state
why a choice was made, describe what the code does without speculating about the author's intent.

Before presenting the account, test it against the code most likely to contradict it, such as
callers, caches, middleware, error or retry paths, or sibling code sharing the same helpers, and
fix any claim that doesn't hold.

Explain the system or change as it is. When only asked to explain how code works or why it is
written a certain way, stop at the behavior, discrepancies, and consequences in the code. Don't
append unrequested fix, refactoring, or comment proposals. When the user also asks for an evaluation
or critique, keep the factual walkthrough separate from your recommendations.
