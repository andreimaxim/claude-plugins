# plan-and-build

The plan-and-build plugin helps Claude Code turn a raw idea into working, reviewed code. It adds three skills and four subagents.

## How it works

You start with a feature request, a ticket, or a bug report. Claude reads the codebase, asks about choices that affect behavior or scope, runs a small disposable spike when an assumption is uncertain, and checks the draft with an independent reviewer before presenting a plan covering `Goal`, `Behavior`, `Approach`, and optional `Constraints & Risks`.

After you approve the plan, Claude carries it out one bounded scope at a time (a single vertical slice or focused refactor that can be built and verified on its own), inspects each diff for design friction, and runs a fresh-context review on the integrated result before reporting it as ready. When you ask, or when unit and integration tests aren't enough, it runs disposable before-and-after end-to-end checks via `proving-changes` (and benchmarks via `profiler`).

## Skills

- `shaping` turns a code change or feature request into a concise, verified technical plan before editing code, and revises draft plans when requirements change.
- `implementing` builds an agreed plan or multi-step feature in bounded scopes, fixes design friction as it goes, and verifies the integrated result.
- `proving-changes` shows with disposable before-and-after evidence that a change works end to end and preserves the behavior the checks cover.

## Subagents

- `builder` implements, spikes, or refactors one bounded scope at a time and verifies it with tests.
- `reviewer` reviews a change, a plan, or a design as a skeptic and reports what should block it alongside the smallest fix for each blocker.
- `researcher` answers questions about dependencies and external repositories by reading their source and history.
- `profiler` benchmarks a performance change or compares implementation options and profiles what limits performance next.

## Install

```bash
claude plugin marketplace add andreimaxim/claude-plugins
claude plugin install plan-and-build@andreimaxim
```

## Example prompts

Use the prompts in a development checkout, and supply the plan or change each prompt refers to:

- `/plan-and-build:shaping Our CSV export times out for large accounts. Shape a solution that keeps the current download format and doesn't add a new service.`
- `/plan-and-build:implementing Implement the plan below. Keep the public API unchanged and verify each scope with the repository's checks.`
- `/plan-and-build:proving-changes Prove that the current export fix handles an empty account and a large account. Compare the base revision with the changed code using local test data.`

## Tools and permissions

The plugin contains Markdown instructions and reference files. It includes no hooks, executable scripts, MCP servers, package dependencies, or background services.

When you use its skills, Claude can read project files and Git history, edit code, run exploratory spikes in detached temporary git worktrees under `/tmp/claude-spike/`, and run the project's builds and tests through the tools available in your session. The proving skill can start local services and collect screenshots, recordings, logs, and timings, and the profiler can build and run before-and-after benchmarks and profilers in temporary worktrees.

The researcher can clone the repositories relevant to your question, fetch their history, and read related issues, pull requests, and web documentation using your existing Git authentication and session tools. Research clones remain under `/tmp/claude-researcher/` (or `%TEMP%\claude-researcher\` on Windows) until you remove them.

The skills and subagents require explicit approval for publishing, deploying, or writing to production or shared external systems. Claude Code's permissions and your project settings still apply to every tool call.

## Sources

The `shaping` and `implementing` skills draw on ideas from [37signals' Shape Up](https://basecamp.com/shapeup), Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack), and Bryan Cantrill's [Execution in the Kingdom of Agents: Reflections on Abstraction and Complexity](https://speakerdeck.com/bcantrill/execution-in-the-kingdom-of-agents-reflections-on-abstraction-and-complexity).

The `builder`, `reviewer`, `researcher`, and `profiler` subagents draw on Amp's subagent patterns and Brendan Gregg's benchmarking checklist (via `pstack`'s [benchmark-checklist](https://github.com/cursor/plugins/blob/main/pstack/skills/benchmark-checklist/SKILL.md)).

The `proving-changes` skill is adapted from the skill of the same name in [Amp's official plugins](https://github.com/ampcode/official-plugins/blob/main/skills/proving-changes/SKILL.md).

## License

MIT. See [LICENSE](LICENSE), included in the plugin folder.
