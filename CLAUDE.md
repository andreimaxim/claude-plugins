# claude-plugins

This repository contains public Claude Code plugins under `plugins/` and a Node 24 native TypeScript evaluation harness under `evals/`. Evaluation suites mirror the plugin layout at `evals/<plugin>/skills|agents/<name>/`, and run outputs under `evals/**/results/` are gitignored.

## Plugins

Raise `version` in the plugin's `.claude-plugin/plugin.json` whenever a plugin changes, because Claude Code only delivers updates when the version changes. After any plugin change, validate the marketplace and every plugin with `npm run validate`.

## TypeScript and eval harness

The harness runs directly on Node 24 with TypeScript type stripping (`erasableSyntaxOnly: true` in `tsconfig.json`), so avoid non-erasable syntax such as constructor parameter properties, `enum`, and runtime `namespace` declarations.

Give each on-disk artifact or directory layout rule a single owning module. Only that owner knows filenames, path conventions, or snapshot-versus-live fallbacks; pipeline commands ask the owner instead of joining paths or reading artifact files directly.

Keep records that round-trip through JSON or JSONL as plain interfaces paired with pure functions in one module, imported as a module namespace (`import * as Session from "./session.ts"`). Introduce a class only when it owns identity plus I/O or mutable state—such as a directory handle—without adding hydration layers for plain data.

Keep types beside the behavior that owns them rather than in a catch-all types or utilities file, and place a function in the module that owns its primary input. Keep pipeline entry points (`sample`, `grade`, `compare`) short and readable: load, compute, persist, report. Return raw numbers from computation and metrics modules, and keep string formatting in reporting.

## Refactoring

Before editing, list the concepts involved, which module owns each repeated rule or on-disk artifact, and how the main callers will read. If a rule already exists—such as a key format, filename convention, or fallback—reuse or extract it rather than duplicating it.

Before finishing, verify the boundaries against the code rather than assuming they held: ask how many command modules would need to change if an on-disk layout changed, and check for any path literal, key format, or fallback rule that still appears in more than one file.

## Verification

Run these checks after changes:

- `npm run typecheck` — TypeScript check across `evals/`
- `npm run test:evals` — offline unit tests for the eval harness
- `npm run validate` — strict validation of the marketplace and every plugin
