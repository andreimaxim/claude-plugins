---
name: writing-prompts
description: "Writes and revises instructions for an agent, including repository instruction files (CLAUDE.md, AGENTS.md), skill bodies, subagent system prompts, and subagent briefs. Applies when drafting, editing, or reviewing these instructions."
---

# Writing model instructions

A model instruction is the text an agent reads to decide how to behave in a skill body, a subagent
system prompt, or a brief handed to a subagent. The model reads these instructions together with
its task, and its attention is limited, so every line competes with every other line. Text that
doesn't change behavior still uses some of that attention.

An instruction is judged by the behavior it produces. A good instruction produces the intended
behavior reliably across all the situations it covers, and it uses only the text that result needs.
When clarity for the model conflicts with another writing choice, choose clarity.

## Instruction structure

Put the sections in the order the model needs them, grouping related rules under one heading and
putting text that stays the same before text that changes with each request. This order arranges
the text rather than prescribing the order in which the agent works:

- What the capability or rule is, and when it applies.
- The result to produce and the constraints it must meet.
- How to verify the result, and what good looks like.
- Examples, when they clarify an important distinction.

### Text format

Match the format to what its structure signals to the model. Use prose paragraphs for connected
reasoning and judgment-heavy rules that apply together, so the model weighs them as a whole instead
of mirroring a bold-labeled bullet list as a rigid checklist.

Use bullet lists for unordered items of equal weight, such as inputs, options, or standalone
constraints where sequence doesn't matter.

Use numbered lists when order, precedence, or identity matters: workflows whose steps must run in
sequence for correctness or safety, ranked rules where earlier ones override later ones (as in
Asimov's laws of robotics), or a long rule catalog that needs unambiguous cross-references such as
"see Rule 4".

### Outcomes and constraints

Define the result you want and the constraints it has to meet. State the behavior you want, and add
what to avoid only when the model actually does it. Prescribe an order of steps only when the order
is needed for correctness or safety, because the model's own plan is usually better than a plan
written by hand. A section can offer several approaches without making them a sequence.

### Verification

Treat verification as part of the result. State the acceptance criteria, and check them against
ground truth instead of inferring correctness. Frame the check to falsify rather than confirm,
so the agent can report when the result falls short or can't be verified. When generating work
and judging it compete for attention, or when a wrong result is costly, use a blind review in a
fresh context and omit the caller's assumption or conclusion from the brief so the reviewer isn't
anchored.

### Established terminology

Reach for established terms, practices, and mental models (such as "find a seam", "prepare a
handoff", "two-way door", or "red-team") to steer the agent toward a specific way of working.
These anchors lean on the model's world knowledge to evoke the surrounding judgment without
spelling out the procedure.

### Task context

Don't teach what the model already knows. Supply only what it cannot work out on its own:

- The scope and the local context for the task.
- The constraints the result must respect.
- A short reason, when it helps the model apply a rule to cases the text doesn't name.

### Simplicity

Keep separate concerns apart, and avoid complexity that the task doesn't need. For example, keep
what the task is for separate from the details of the tools used to do it. State each rule in one
place without contradictions, and clarify or remove existing text before adding more. Spend more
thought while writing the instruction rather than adding complexity to the instruction itself. Keep
the intended result and the constraints it depends on, and don't aim for either complete coverage
or the fewest words.

### Existing tools

Find the tools that are already available, and build on them to do the work and check it. Where you
can, get feedback from automated checks such as linters and test runners, rather than relying on
the agent to inspect its own work. Don't restate a tool's rules in prose, and don't build custom
enforcement for a preference that depends on context. When the instruction mentions a script or a
tool, state its purpose, and explain the inputs or outputs the agent needs to understand.

### Structural safeguards

Prefer an arrangement that prevents a likely mistake, or makes it obvious right away, over a warning
the agent has to remember. Use the simplest safeguard that works for that kind of failure.

### Rule scope

An instruction covers a class of situations. When a bug or a conversation prompts a change, find
the general rule that would have prevented it and write that rule, instead of describing the
specific symptom. To check the rule, imagine the incident never happened, and ask whether the rule
would still read as obvious and useful. A rule written for one incident also blocks legitimate
work, because it fires on cases it was never meant for.

### Rule strength

Words like "prefer", "usually", "consider", and "when appropriate" make an instruction optional, so
use them only when the behavior is meant to be optional. Keep MUST, NEVER, and ALWAYS for rules
that can't be broken and for behavior the model has been shown to get wrong. Current models follow
instructions literally and react strongly to emphasis, so capitalized warnings and phrases like "if
in doubt, do X" make a model apply an instruction more broadly than intended. When a behavior shows
up too often, remove the emphasis instead of adding a rule against it.

## Instruction review

1. Start from observed behavior: record the failure and a nearby case that should remain unchanged
   before editing any text.
2. Read the existing instructions that cover the situation. If an instruction or brief already
   states the outcome, constraints, and verification cleanly, recommend leaving it unchanged
   instead of adding step lists or speculative examples.
3. Look for text to remove or clarify first, and make the smallest edit that produces the intended
   behavior across both the failing and nearby cases.
4. Check the edit before finishing: confirm it is clear, covers a general behavior, states each
   rule in one place without contradictions, and uses the strength you intend.
