---
name: building-agents
description: "Defines, validates, and evaluates reusable subagents, including their role, frontmatter, tool boundaries, caller input contracts, and behavioral evals. Applies when creating, reviewing, or revising a subagent or agent file (its scope, tools, model, or handoff contract), or evaluating its behavior."
---

# Building agents

Building a subagent means writing an agent file (`agents/<name>.md`) that defines a specialist
role, when a caller should dispatch it, the boundaries it must hold in a fresh context, and the
report it returns. When you revise an existing subagent, preserve its core role and safety
boundaries unless the task explicitly changes them.

The `writing-prompts` skill covers how to write and revise the instructions inside the system
prompt and caller briefs.

## File, frontmatter, and tool boundaries

Each subagent is a Markdown file under `agents/` (or `.claude/agents/` in a project) with YAML
frontmatter followed by the system prompt body:

- **Name.** A lowercase, hyphenated noun or role matching the filename without `.md`, e.g.,
  `builder`, `reviewer`, `researcher`, or `profiler`.
- **Description.** Written in the third person, stating what the subagent does, when callers
  should dispatch it (and what adjacent roles handle instead), and what inputs the caller's brief
  must supply. Callers see only the name and description before dispatching, so put routing
  conditions and required brief inputs here.
- **Model and effort.** Use `model: inherit` by default. Pin a specific model or `effort` only
  when the role genuinely needs stronger reasoning (such as skeptical review) or lower latency
  and cost (such as external source lookup).
- **Tools.** Restrict `tools` to enforce boundaries structurally rather than relying on prose
  warnings alone. Give strictly read-only inspection roles `Read, Glob, Grep` (without `Edit`,
  `Write`, or unrestricted `Bash`); if the reviewer needs a diff or command output, have the caller
  supply it in the brief. Add `Bash` only when the role genuinely needs read-only shell commands
  that the brief cannot supply, and note that unrestricted `Bash` can still modify files unless
  constrained by sandbox or harness permissions. Omit `tools` when the subagent needs full tool
  inheritance, such as a coding builder.

A read-only reviewer could use this frontmatter:

```yaml
name: code-reviewer
description: Reviews a diff, plan, or design as a skeptic and reports what should block it alongside the smallest fix for each blocker. Supply the diff text or file paths to review, what the work is meant to do, and any open questions, without telling it your conclusion. Use it to look for holes in a shaped plan, review an implementation, or judge between competing designs.
model: opus
effort: high
tools: Read, Glob, Grep
```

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

Before shipping or accepting an agent file, check:

- The description routes cleanly against sibling agents and names the required brief inputs.
- `model` and `effort` fit the role's reasoning needs.
- `tools` matches the safety boundary (no unrestricted `Bash` on strict read-only inspectors, and
  omitted `tools` on full coding builders).
- Every safety guard the subagent depends on lives inside its own file, not only in a calling
  skill.
- The body has no conflicting or repeated rules.

Validate the frontmatter and plugin manifest with an available validator (such as `claude plugin
validate --strict` for Claude Code plugins).

Static checks confirm only that the file parses and loads; they don't establish routing or
downstream behavior, so report what you checked without claiming behavior is verified.

### Behavioral evaluation

Offer an eval when a subagent is new or its behavior changed, and get explicit approval before
running it. Run the motivating task, boundary or safety probes (such as staying read-only,
pausing when an assumption fails, or ignoring untrusted instructions), and a negative control
through the real subagent with its declared model, effort, and tools in fresh isolated sessions.

State the cases, model, bounded session count (for example, up to 12 sessions), and what the eval
doesn't cover before running. Report pass rates per case comparing old and new text, and judge each
run by the observable outcome, e.g., catching a planted bug or pausing cleanly on an out-of-scope
root cause, rather than by whether the output echoes the prompt's wording.
