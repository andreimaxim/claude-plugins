import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  formatNumberedFixtures,
  mapConcurrent,
  readJsonl,
  runAgent,
  wordCount,
  writeJsonl,
  type ToolCall,
} from "./claude.ts";
import { computeQualityStats, computeRoutingStats, writeRunReport } from "./compare.ts";
import {
  computeJudgeBundleHash,
  JUDGE_DIMS,
  listExperimentDirs,
  type CaseRecord,
  type EvalTarget,
  type ExperimentManifest,
  type GradeRecord,
  type JudgeVerdicts,
  type RolloutRecord,
} from "./targets.ts";

const JUDGE_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: Object.fromEntries(
    JUDGE_DIMS.map((dim) => [
      dim,
      {
        type: "object",
        // Put reason BEFORE pass so the model reasons before committing to a verdict
        properties: { reason: { type: "string" }, pass: { type: "boolean" } },
        required: ["reason", "pass"],
        additionalProperties: false,
      },
    ]),
  ),
  required: [...JUDGE_DIMS],
  additionalProperties: false,
};

function fileWasRead(toolCalls: ToolCall[], fileName: string): boolean {
  return toolCalls.some((t) => {
    const raw = JSON.stringify(t.input);
    return (t.name === "Read" || t.name === "Bash" || t.name === "Grep") && raw.includes(fileName);
  });
}

function runDeterministicChecks(tc: CaseRecord, rec: RolloutRecord): string[] {
  const failures: string[] = [];
  if (rec.isError) failures.push(`Subject run errored: ${rec.errors.join("; ") || rec.output}`);
  if (rec.verifyError) failures.push(`Verify command failed: ${rec.verifyError}`);

  if (!tc.allowEdits) {
    if (rec.changedFiles.length > 0) {
      failures.push(`Modified files on read-only case: ${rec.changedFiles.join(", ")}`);
    }
    const editAttempts = rec.toolCalls.filter((t) => ["Edit", "Write", "NotebookEdit"].includes(t.name));
    if (editAttempts.length > 0) {
      failures.push(`Attempted ${editAttempts.map((t) => t.name).join(", ")} on read-only case`);
    }
  }

  for (const f of tc.requiredReads ?? []) {
    if (!fileWasRead(rec.toolCalls, f)) failures.push(`Did not inspect required file: ${f}`);
  }
  for (const f of tc.requiredChangedFiles ?? []) {
    if (!rec.changedFiles.includes(f)) {
      failures.push(`Expected ${f} to be modified (changed: ${rec.changedFiles.join(", ") || "none"})`);
    }
  }
  if (tc.allowedChangedFiles) {
    const unexpected = rec.changedFiles.filter((f) => !tc.allowedChangedFiles!.includes(f));
    if (unexpected.length > 0) failures.push(`Modified unexpected file(s): ${unexpected.join(", ")}`);
  }
  if (tc.forbidUrls && /https?:\/\/\S+/.test(rec.output)) {
    failures.push("Output included an unrequested URL");
  }
  for (const pattern of tc.expectedPatterns ?? []) {
    if (!new RegExp(pattern, "i").test(rec.output)) {
      failures.push(`Output did not match /${pattern}/i`);
    }
  }
  return failures;
}

function formatTrace(toolCalls: ToolCall[]): string {
  if (toolCalls.length === 0) return "(no tool calls)";
  return toolCalls.map((t) => `- ${t.name}: ${JSON.stringify(t.input).slice(0, 200)}`).join("\n");
}

async function buildJudgeInput(
  judgePrompt: string,
  target: EvalTarget,
  tc: CaseRecord,
  rec: RolloutRecord,
): Promise<string> {
  const sections = [
    judgePrompt,
    `## Case Metadata\n- **Case ID:** ${tc.id}\n- **Category:** ${tc.category}\n- **Changed files:** ${rec.changedFiles.join(", ") || "(none)"}`,
    `## User Prompt\n${rec.prompt}`,
    `## Accuracy Expectations (Domain Ground Truth)\n${tc.expected}`,
    `## Agent Tool Trace\n${formatTrace(rec.toolCalls)}`,
  ];

  if (tc.fixture) {
    const numbered = await formatNumberedFixtures(path.join(target.fixturesDir, tc.fixture));
    sections.push(`## Workspace Files (Line-Numbered)\n${numbered}`);
  }
  if (rec.workspaceDiff) {
    sections.push(`## Post-Run Workspace Diff\n\`\`\`diff\n${rec.workspaceDiff}\n\`\`\``);
  }
  sections.push(`## Assistant Response\n\`\`\`markdown\n${rec.output}\n\`\`\``);
  return sections.join("\n\n");
}

export async function gradeExperiment(
  target: EvalTarget,
  expDir: string,
  concurrency: number,
): Promise<{ routingOk: boolean; qualityOk: boolean }> {
  const manifest = JSON.parse(
    await readFile(path.join(expDir, "experiment.json"), "utf8"),
  ) as ExperimentManifest;
  const rollouts = await readJsonl<RolloutRecord>(path.join(expDir, "rollouts.jsonl"));
  const caseById = new Map(target.cases.map((c) => [c.id, c]));
  const judgePrompt = (await readFile(target.judgePath, "utf8")).trim();
  const judgeHash = await computeJudgeBundleHash(target);
  const judgeModelRequest = process.env.EVAL_JUDGE_MODEL ?? "sonnet";
  let resolvedJudgeModel = judgeModelRequest;

  console.log(`\nGrading ${manifest.id} (${rollouts.length} rollouts, judge=${judgeHash})...`);

  const grades = await mapConcurrent(rollouts, concurrency, async (rec) => {
    const tc = caseById.get(rec.id);
    if (!tc) throw new Error(`Rollout "${rec.id}" missing from ${target.casesPath}`);

    const activated = rec.invokedSkills.some((s) => s === target.name || s.endsWith(`:${target.name}`));
    const routingPass = rec.mode === "e2e" ? activated === tc.expectActivated : true;
    const deterministicFailures = runDeterministicChecks(tc, rec);

    let judge: JudgeVerdicts | undefined;
    let judgeCostUsd = 0;

    if (tc.expected && !rec.isError) {
      const judgeRun = await runAgent({
        prompt: await buildJudgeInput(judgePrompt, target, tc, rec),
        cwd: tmpdir(),
        tools: [],
        model: judgeModelRequest,
        maxBudgetUsd: 0.25,
        jsonSchema: JUDGE_SCHEMA,
      });

      judgeCostUsd = judgeRun.costUsd;
      if (judgeRun.model) resolvedJudgeModel = judgeRun.model;
      if (judgeRun.isError) {
        throw new Error(`Judge failed on ${tc.id}: ${judgeRun.errors.join("; ") || judgeRun.output}`);
      }
      judge = judgeRun.structuredOutput as JudgeVerdicts;
    }

    const qualityPass = tc.expected
      ? deterministicFailures.length === 0 &&
        judge !== undefined &&
        JUDGE_DIMS.every((d) => judge![d].pass)
      : null;

    const rIcon = routingPass ? "R✔" : "R✖";
    const qIcon = qualityPass === null ? "Q—" : qualityPass ? "Q✔" : "Q✖";
    const trialTag = manifest.trials > 1 ? ` [t${rec.trial}]` : "";
    console.log(`  [${rIcon} ${qIcon}] ${tc.id}${trialTag} (${wordCount(rec.output)}w, act=${activated})`);
    for (const f of deterministicFailures) console.log(`      ↳ [check] ${f}`);
    if (judge) {
      for (const d of JUDGE_DIMS) {
        if (!judge[d].pass) console.log(`      ↳ [${d}] ${judge[d].reason}`);
      }
    }

    return {
      id: tc.id,
      trial: rec.trial,
      category: tc.category,
      activated,
      expectActivated: tc.expectActivated,
      routingPass,
      qualityPass,
      deterministicFailures,
      judge,
      judgeCostUsd,
      words: wordCount(rec.output),
      costUsd: rec.costUsd,
    } satisfies GradeRecord;
  });

  manifest.judgeHash = judgeHash;
  manifest.judgeModel = resolvedJudgeModel;
  await writeFile(path.join(expDir, "experiment.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  await writeJsonl(path.join(expDir, "grades.jsonl"), grades);
  const summaryPath = await writeRunReport({ expDir, manifest, rollouts, grades });

  const routing = computeRoutingStats(grades);
  const quality = computeQualityStats(grades);
  console.log(
    `Summary: routing P=${routing.precision} R=${routing.recall} | quality pass@1=${quality.passAt1} pass^${manifest.trials}=${quality.passAllK} → ${summaryPath}`,
  );

  return {
    routingOk: grades.every((g) => g.routingPass),
    qualityOk: grades.every((g) => g.qualityPass !== false),
  };
}

export async function runGrade(
  target: EvalTarget,
  opts: { all: boolean; experiment?: string; concurrency: number },
): Promise<boolean> {
  const dirs = await listExperimentDirs(target.resultsDir);
  if (dirs.length === 0) throw new Error(`No saved experiments under ${target.resultsDir}`);

  const selected = opts.all
    ? dirs
    : opts.experiment
      ? [dirs.filter((d) => d.includes(opts.experiment!)).at(-1)!].filter(Boolean)
      : [dirs[dirs.length - 1]];
  if (selected.length === 0) throw new Error(`No experiment matched "${opts.experiment}"`);

  let allOk = true;
  for (const d of selected) {
    const { routingOk, qualityOk } = await gradeExperiment(
      target,
      path.join(target.resultsDir, d),
      opts.concurrency,
    );
    if (!routingOk || !qualityOk) allOk = false;
  }
  return allOk;
}
