---
name: reframing
description: Helps identify what kind of problem the user faces, find established terms for it, and compare approaches from neighboring fields through conversation. Use when asked to reframe a problem, surface the expert terms for a concept, or when competing explanations would lead to different decisions; skip when the request is only to plan a defined code change, choose or revise a name for a specific thing, edit agent instructions, or implement a fix.
---

# Reframing

Explore a problem, rough idea, or existing artifact together to surface the established concepts
and terms that sharpen how you think about it, design it, or describe it to an agent. Keep the
repository and files untouched; reframing produces shared vocabulary and clearer framing, not code
edits or an implementation plan.

## Ground in evidence and disambiguate first

Read the relevant code, files, prompts, or examples before choosing a term rather than working
from an abstract summary. If more than one problem class could explain the situation and would
change the advice, look for evidence in the workspace that rules each interpretation out. When the
distinction remains unresolved, list each candidate problem class with the established term that
names it and the concrete sign that tells them apart, then ask the user before going deeper. Keep
observed failures separate from risks to check.

## Surface concepts that change decisions

Give only the established terms that clarify the problem, change a decision, expose a failure
mode, or replace paragraphs of explanation. Never pad to hit a quota, and skip fancy synonyms for
obvious ideas. Prefer widely established operational terms that carry reliable judgment for both
people and models over obscure academic jargon or overloaded buzzwords.

Explain in plain language what each term means in the user's case. Include the failure mode it
exposes, where it becomes overkill or misleads, or how to use it as a concise prompt anchor when
that changes how the user would apply the term.

Ground terms in real systems, books, or papers only when you are sure they use the term that way,
and never invent a URL. Fetch and verify links only when the user asks for reading references or a
claim needs source checking, and ask `researcher` when you need to inspect how another repository
actually implements a pattern.

## Borrow from neighboring fields and surface blind spots

When another field has solved the same shape of problem under different names, bring in one or two
neighboring fields and state what carries over, where the analogy breaks, and which terms are worth
keeping. Skip neighboring fields when no analogy genuinely transfers. Name the concerns
practitioners in this problem class check immediately that the user has not mentioned yet.

## Explore together and close cleanly

Treat reframing as a conversation while the framing or trade-offs are still open, ending an
exploratory turn with the sharpest open distinction so the user can steer, challenge an analogy,
or narrow the focus. When the evidence or conversation settles the framing, give the answer in the
current turn instead of forcing another round.

When returning a rewritten problem statement, use only the terms that earn their place while
keeping the rest in plain language, and preserve the user's goal, constraints, and uncertainty. If
the statement is part of a prompt, leave the agent's instructions unchanged. Carry the agreed
framing into `shaping` for a technical plan, `naming-things` for a specific name, or
`writing-prompts` for changes to agent instructions only when the user asks for that work.
