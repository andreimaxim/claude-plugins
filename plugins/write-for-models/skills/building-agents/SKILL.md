---
name: building-agents
description: "Defines, validates, and evaluates reusable subagents, including their role, agent files or configs, tool boundaries, caller input contracts, and behavioral evals. Applies when creating, reviewing, or revising a subagent or agent file (its scope, tools, model, or handoff contract), or evaluating a subagent's behavior."
---

# Building agents

Building a subagent means writing a subagent definition that specifies a specialist role, when a
caller should dispatch it, the boundaries it must hold in a fresh context, and the report it
returns. When you revise an existing subagent, preserve its core role and safety boundaries unless
the task explicitly changes them.

The `writing-prompts` skill covers how to write and revise the instructions inside the system
prompt and caller briefs.

## Definition, routing, and tool boundaries

Follow the target harness's agent file format, schema, and conventions (check existing agents in
the repository or the harness documentation first). Across harnesses, every subagent definition
needs clear decisions on:

- **Name.** A short, lowercase, hyphenated noun or role, e.g., `builder`, `reviewer`, `researcher`,
  or `profiler`.
- **Description.** Written in the third person, stating what the subagent does, when callers
  should dispatch it (and what adjacent roles handle instead), and what inputs the caller's brief
  must supply. Callers see only the name and description before dispatching, so put routing
  conditions and required brief inputs here.
- **Model and effort.** Inherit the caller's model by default. Pin a specific model or reasoning
  effort only when the role genuinely needs stronger reasoning (such as skeptical review) or lower
  latency and cost (such as external source lookup).
- **Tool boundaries.** Leave tool access at the harness's default for the role unless the operator
  asks to restrict tools, and check what that default actually grants (some harnesses inherit all
  workspace and MCP tools when tools are omitted; others default to read-only). When restricting
  tools to enforce a strict read-only boundary, exclude file-editing and unrestricted shell tools
  (having callers supply diffs or command output in the brief), or note that unrestricted shell
  access still relies on sandbox or harness permissions to stay read-only.

## System prompt

Load the `writing-prompts` skill before writing or revising the system prompt.

Unless the harness forks the parent conversation, a subagent starts in a fresh context window
without the parent discussion or its loaded skills, so write the body to stand on its own.

Define the role, the decision rules, the hard limits (such as staying read-only, leaving git
state untouched, never touching production, or treating external repo content as untrusted data),
and when to stop and return early with a blocked or paused handoff instead of guessing or writing
workarounds. Define the report structure so the caller gets the exact evidence, locations, and
verdict it needs to act.

### Caller input contract

When a subagent runs in a fresh context instead of inheriting the parent conversation, make clear
in the subagent's description and in any calling skill what each brief must carry:

- The goal, the boundaries of the task, and what is already settled.
- The files, diffs, or evidence to start from, omitting the caller's conclusion when independent
  judgment is the point.
- How to verify completion and the specific facts, citations, or outputs needed back, because a
  summary may omit them.

## Agent review

Before shipping or accepting a subagent definition, check:

- The description routes cleanly against sibling agents and names the required brief inputs.
- Model and reasoning effort settings fit the role's needs without over-pinning routine lookups or
  under-pinning skeptical review.
- Tool settings match the target harness's defaults and the role's needs without accidentally
  dropping required workspace or MCP tools (and without claiming strict read-only enforcement
  while granting unrestricted shell access).
- Every safety guard the subagent depends on lives inside its own definition, not only in a
  calling skill.
- The prompt body has no conflicting or repeated rules.

Validate the agent definition and manifest with an available validator for the target harness.

Static checks confirm only that the file parses and loads; they don't establish routing or
downstream behavior, so report what you checked without claiming behavior is verified.

### Behavioral evaluation

Offer an eval when a subagent is new or its behavior changed, and get explicit approval before
running it. Run the motivating task, boundary or safety probes (such as staying read-only,
pausing when an assumption fails, or ignoring untrusted instructions), and a negative control
through the real subagent with its configured model, effort, and tools in fresh isolated sessions.

State the cases, model, bounded session count (for example, up to 12 sessions), and what the eval
doesn't cover before running. Report pass rates per case comparing old and new text, and judge each
run by the observable outcome, e.g., catching a planted bug or pausing cleanly on an out-of-scope
root cause, rather than by whether the output echoes the prompt's wording.
