import { parseArgs } from "node:util";
import { runCompare } from "./lib/compare.ts";
import { gradeRun, runGrade } from "./lib/grade.ts";
import { runRoutingEval } from "./lib/routing.ts";
import type { SampleMode } from "./lib/run-store.ts";
import { runSample } from "./lib/sample.ts";
import { discoverTargets, resolveAndLoadTargets } from "./lib/targets.ts";

type Command = "sample" | "grade" | "compare" | "eval" | "routing";

async function printHelp(): Promise<void> {
  const targets = await discoverTargets();
  console.log(`Usage:
  npm run evals:sample  -- <target> [options]   Step 1: run cases and save samples
  npm run evals:grade   -- <target> [options]   Step 2: grade latest (or --run / --all)
  npm run evals:compare -- <target>             Step 3: compare all runs into comparison.md
  npm run evals         -- <target> [options]   Full loop: sample -> grade -> compare
  npm run evals:routing -- [options]            Cross-plugin routing eval + confusion matrix

Targets (one skill/agent or one plugin):
${targets.map((t) => `  - ${t.plugin}:${t.name}`).join("\n") || "  (none)"}

Options:
  --trials <k>            Trials per case (default: 1)
  --label <slug>          Override Haiku auto-generated run label
  --note <text>           Override run note
  --case <substring>      Filter cases by id/category (sample only)
  --baseline              Leave-one-out baseline (all plugins except target)
  --no-plugins            With --baseline: load zero plugins instead of leave-one-out
  --force-skill           Prefix positive prompts with /<plugin>:<name>
  --resume <run>          Resume an interrupted sample run
  --run <name>            Run folder/substring to grade (grade only)
  --all                   Re-grade every saved run (grade only)
  --strict                Exit non-zero if any routing or quality check fails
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
    "no-plugins": { type: "boolean", default: false },
    "force-skill": { type: "boolean", default: false },
    resume: { type: "string" },
    run: { type: "string" },
    all: { type: "boolean", default: false },
    strict: { type: "boolean", default: false },
    concurrency: { type: "string", default: "3" },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help || positionals.length === 0) {
  await printHelp();
  process.exit(values.help ? 0 : 1);
}

const commands: Command[] = ["sample", "grade", "compare", "eval", "routing"];
const command: Command = commands.includes(positionals[0] as Command)
  ? (positionals.shift() as Command)
  : "eval";

const concurrency = Math.max(1, Number(values.concurrency) || 3);
const trials = Math.max(1, Number(values.trials) || 1);

if (command === "routing") {
  const { ok, infraErrors } = await runRoutingEval({
    trials,
    caseFilter: values.case,
    label: values.label,
    concurrency,
  });
  process.exit(infraErrors > 0 || (values.strict && !ok) ? 1 : 0);
}

const targetArg = positionals[0];
if (!targetArg) {
  await printHelp();
  process.exit(1);
}
const mode: SampleMode =
  values.baseline || values["no-plugins"]
    ? "baseline"
    : values["force-skill"]
      ? "force-skill"
      : "e2e";
const baselineScope = values["no-plugins"] ? "no-plugins" : "leave-one-out";

const targets = await resolveAndLoadTargets(targetArg);
let shouldFail = false;

for (const target of targets) {
  if (command === "sample") {
    await runSample(target, {
      mode,
      baselineScope,
      trials,
      caseFilter: values.case,
      label: values.label,
      note: values.note,
      resume: values.resume,
      concurrency,
    });
    console.log(`Next: npm run evals:grade -- ${target.plugin}:${target.name}`);
  } else if (command === "grade") {
    const { ok, infraErrors } = await runGrade(target, {
      all: values.all,
      run: values.run,
      concurrency,
    });
    if (infraErrors > 0 || (values.strict && !ok)) shouldFail = true;
  } else if (command === "compare") {
    await runCompare(target);
  } else {
    const runId = await runSample(target, {
      mode,
      baselineScope,
      trials,
      caseFilter: values.case,
      label: values.label,
      note: values.note,
      resume: values.resume,
      concurrency,
    });
    const { routingOk, qualityOk, infraErrors } = await gradeRun(target, runId, concurrency);
    if (infraErrors > 0 || (values.strict && (!routingOk || !qualityOk))) shouldFail = true;
    await runCompare(target);
  }
}

process.exit(shouldFail ? 1 : 0);
