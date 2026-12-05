import { parseArgs } from "node:util";
import { runCompare } from "./lib/compare.ts";
import { gradeExperiment, runGrade } from "./lib/grade.ts";
import { runSample } from "./lib/sample.ts";
import { discoverTargets, resolveAndLoadTargets, type RolloutRecord } from "./lib/targets.ts";

type Command = "sample" | "grade" | "compare" | "eval";

async function printHelp(): Promise<void> {
  const targets = await discoverTargets();
  console.log(`Usage:
  npm run evals:sample  -- <target> [options]   Step 1: run cases and save rollouts.jsonl
  npm run evals:grade   -- <target> [options]   Step 2: grade latest (or --experiment / --all)
  npm run evals:compare -- <target>             Step 3: compare all experiments into comparison.md
  npm run evals         -- <target> [options]   Full loop: sample -> grade -> compare

Targets (one skill/agent or one plugin):
${targets.map((t) => `  - ${t.plugin}:${t.name}`).join("\n") || "  (none)"}

Options:
  --trials <k>            Trials per case (default: 1)
  --label <slug>          Override Haiku auto-generated experiment label
  --note <text>           Override experiment note
  --case <substring>      Filter cases by id/category (sample only)
  --baseline              Sample with no plugins loaded
  --force-skill           Prefix positive prompts with /<plugin>:<name>
  --experiment <name>     Experiment folder/substring to grade (grade only)
  --all                   Re-grade every saved experiment (grade only)
  --concurrency <n>       Max parallel calls (default: 3)
  -h, --help              Show help`);
}

const { values, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  strict: true,
  options: {
    trials: { type: "string", default: "1" },
    label: { type: "string" },
    note: { type: "string" },
    case: { type: "string" },
    baseline: { type: "boolean", default: false },
    "force-skill": { type: "boolean", default: false },
    experiment: { type: "string" },
    all: { type: "boolean", default: false },
    concurrency: { type: "string", default: "3" },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help || positionals.length === 0) {
  await printHelp();
  process.exit(values.help ? 0 : 1);
}

const commands: Command[] = ["sample", "grade", "compare", "eval"];
const command: Command = commands.includes(positionals[0] as Command)
  ? (positionals.shift() as Command)
  : "eval";
const targetArg = positionals[0];
if (!targetArg) {
  await printHelp();
  process.exit(1);
}

const concurrency = Math.max(1, Number(values.concurrency) || 3);
const trials = Math.max(1, Number(values.trials) || 1);
const mode: RolloutRecord["mode"] = values.baseline
  ? "baseline"
  : values["force-skill"]
    ? "force-skill"
    : "e2e";

const targets = await resolveAndLoadTargets(targetArg);
let anyFailed = false;

for (const target of targets) {
  if (command === "sample") {
    await runSample(target, {
      mode,
      trials,
      caseFilter: values.case,
      label: values.label,
      note: values.note,
      concurrency,
    });
    console.log(`Next: npm run evals:grade -- ${target.plugin}:${target.name}`);
  } else if (command === "grade") {
    const ok = await runGrade(target, {
      all: values.all,
      experiment: values.experiment,
      concurrency,
    });
    if (!ok) anyFailed = true;
  } else if (command === "compare") {
    await runCompare(target);
  } else {
    const expDir = await runSample(target, {
      mode,
      trials,
      caseFilter: values.case,
      label: values.label,
      note: values.note,
      concurrency,
    });
    const { routingOk, qualityOk } = await gradeExperiment(target, expDir, concurrency);
    if (!routingOk || !qualityOk) anyFailed = true;
    await runCompare(target);
  }
}

process.exit(anyFailed ? 1 : 0);
