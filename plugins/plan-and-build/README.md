# plan-and-build

The plan-and-build plugin helps Claude Code turn a raw idea into working, reviewed code. It adds five skills and four subagents.

## How it works

Use `reframing` on its own to identify the problem, find the terms people use for it, and spot failures to check for. If you want a technical plan, Claude reads the code, asks about choices that affect behavior or scope, and checks uncertain assumptions before proposing a plan covering `Goal`, `Behavior`, `Approach`, and optional `Constraints & Risks`. After approval, it implements the plan in bounded scopes via `builder`, reviews each scope for design friction, and runs a fresh-context review before reporting the work as ready. It runs end-to-end checks via `proving-changes` (and benchmarks via `profiler`) when you ask or when unit and integration checks are not enough, and `organizing-commits` prepares the branch into reviewable commits when you are ready.

## Skills

- `reframing` explores a problem or idea through conversation to surface high-leverage domain vocabulary, neighboring-field parallels, and unmentioned failure modes.
- `shaping` turns a code change or feature request into a concise, verified technical plan before editing code.
- `implementing` builds an agreed plan in bounded scopes via `builder`, fixes design friction as it goes, and verifies the integrated result.
- `proving-changes` shows with disposable before-and-after evidence that a change works end to end and preserves the behavior the checks cover.
- `organizing-commits` reorganizes a branch into logical, reviewable commits that each pass the checks.

## Subagents

- `builder` implements, spikes, or refactors one bounded scope at a time and verifies it with tests.
- `reviewer` reviews a change, a plan, or a design as a skeptic and reports what should block it. It needs access to the Fable model.
- `researcher` answers questions about dependencies and other repositories by reading their source.
- `profiler` benchmarks a performance change or compares implementation options and profiles what limits performance next.

## Install

```bash
claude plugin marketplace add andreimaxim/claude-plugins
claude plugin install plan-and-build@andreimaxim
```

## Example prompts

For `reframing`, a problem description is enough. For the other prompts, use a development checkout and provide the relevant request, plan, or change:

- `/plan-and-build:reframing We keep hitting race conditions when two background workers refresh the same cache entry and downstream callers see half-updated data. Help me find the right domain terms and failure modes before we design a fix.`
- `/plan-and-build:shaping Our CSV export times out for large accounts. Shape a solution that keeps the current download format and doesn't add a new service.`
- `/plan-and-build:implementing Implement the plan below. Keep the public API unchanged and verify each story with the repository's checks.`
- `/plan-and-build:proving-changes Prove that the current export fix handles an empty account and a large account. Compare the base revision with the changed code using local test data.`
- `/plan-and-build:organizing-commits Reorganize the current branch into reviewable commits without changing its final contents. Keep a backup and don't push.`

## Tools and permissions

The plugin contains Markdown instructions and reference files. It includes no hooks, executable scripts, MCP servers, package dependencies, or background services.

When you use its skills, Claude can read project files and Git history, edit code, run exploratory spikes in detached temporary git worktrees under `/tmp/claude-spike/`, and run the project's builds and tests through the tools available in your session. The proving skill can start local services and collect screenshots, recordings, logs, and timings, and the profiler can build and run before and after benchmarks and profilers in temporary worktrees. The commit-organizing skill rewrites local Git history after saving a backup and leaves pushing to you.

The researcher can clone the repositories relevant to your question, fetch their history, and read related issues, pull requests, and web documentation. It uses Git, optionally the GitHub CLI, and Claude's web tools. Private repository access uses your existing Git authentication. Remote requests go to the repository host, GitHub, or the sources relevant to the research. Research clones remain under `/tmp/claude-researcher/`, or `%TEMP%\claude-researcher\` on Windows, until you remove them.

The skills require explicit approval for publishing, deploying, or writing to production. Claude Code's permissions and your project settings still apply to every tool call.

## Sources

The `reframing` skill is inspired by Lauren Tan's [reframe](https://github.com/cursor/plugins/blob/main/pstack/skills/reframe/SKILL.md) skill in `pstack`.

The `shaping` and `implementing` skills draw on ideas from [37signals' Shape Up](https://basecamp.com/shapeup), Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack), and Bryan Cantrill's [Execution in the Kingdom of Agents: Reflections on Abstraction and Complexity](https://speakerdeck.com/bcantrill/execution-in-the-kingdom-of-agents-reflections-on-abstraction-and-complexity).

The `builder`, `reviewer`, `researcher`, and `profiler` subagents draw on Amp's subagent patterns and Brendan Gregg's benchmarking checklist (via `pstack`'s [benchmark-checklist](https://github.com/cursor/plugins/blob/main/pstack/skills/benchmark-checklist/SKILL.md)).

The `proving-changes` skill is adapted from the skill of the same name in [Amp's official plugins](https://github.com/ampcode/official-plugins/blob/main/skills/proving-changes/SKILL.md).

## License

MIT. See [LICENSE](LICENSE), included in the plugin folder.
