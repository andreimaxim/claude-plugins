import {
  computePairedDelta,
  findCompatibleBaseline,
  JUDGE_DIMS,
  summarizeGrades,
  type Grade,
  type JudgeDim,
  type PairedDelta,
  type RunRecord,
} from "./metrics.ts";
import { sampleKey, type Run, type RunStore, type Sample } from "./run-store.ts";
import * as Session from "./session.ts";
import type { EvalTarget } from "./targets.ts";

function formatPct(rate: number | null): string {
  return rate === null ? "—" : `${Math.round(rate * 100)}%`;
}

function formatPassAt1(passed: number, total: number, rate: number | null): string {
  return total > 0 && rate !== null ? `${Math.round(rate * 100)}% (${passed}/${total})` : "—";
}

function formatRatio(num: number, denom: number): string {
  return denom > 0 ? `${num}/${denom}` : "—";
}

export function formatPairedDelta(delta: PairedDelta): string {
  const sign = delta.deltaPp >= 0 ? "+" : "";
  return `${sign}${delta.deltaPp}pp (${delta.wins}W/${delta.ties}T/${delta.losses}L)`;
}

export function formatMatrixCell(trials: Grade[]): string {
  if (trials.length === 0) return "—";
  const checksFailed = trials.filter((t) => !t.checksPass || t.deterministicFailures.length > 0).length;
  const judged = trials.filter((t) => t.qualityPass !== null);
  if (judged.length === 0) {
    const rOk = trials.filter((t) => t.routingPass).length;
    const parts: string[] = [];
    if (rOk < trials.length) parts.push(`FP ${trials.length - rOk}/${trials.length}`);
    if (checksFailed > 0) parts.push(`CHK✖ ${checksFailed}/${trials.length}`);
    return parts.length > 0 ? parts.join(" · ") : "OK";
  }
  const qOk = judged.filter((t) => t.qualityPass).length;
  const rOk = trials.filter((t) => t.routingPass).length;
  const citeErrs = trials.filter((t) => t.lineCitationErrors.length > 0).length;
  const tags: string[] = [];
  if (rOk < trials.length) tags.push(`act ${trials.filter((t) => t.activated).length}/${trials.length}`);
  if (citeErrs > 0) tags.push(`cite!${citeErrs}`);
  return `${qOk}/${judged.length}${tags.length ? ` (${tags.join(", ")})` : ""}`;
}

function formatToolSummary(calls: Session.ToolCallView[]): string {
  if (calls.length === 0) return "(none)";
  return calls
    .map((t) => {
      const arg =
        t.input.file_path ?? t.input.path ?? t.input.skill ?? t.input.command ?? t.input.pattern;
      const status = t.denied ? "[denied]" : t.isError ? "!" : "";
      return arg ? `${t.name}${status}(${String(arg).slice(0, 60)})` : `${t.name}${status}`;
    })
    .join(", ");
}

function renderTranscript(run: Run, sample: Sample, grade: Grade): string {
  const calls = Session.toolCalls(sample.session);
  const skills = calls
    .filter((c) => c.name === "Skill" && typeof c.input.skill === "string")
    .map((c) => c.input.skill as string);
  const denials = Session.permissionDenials(sample.session);
  const thoughts = Session.thinkingBlocks(sample.session);
  const prompt = sample.session.turns[0]?.prompt ?? "";
  const output = Session.finalText(sample.session);

  const lines = [
    `# ${sample.caseId}${run.trials > 1 ? ` (trial ${sample.trial}/${run.trials})` : ""}`,
    "",
    `- **Routing:** ${grade.routingPass ? "PASS" : "FAIL"} (activated=${grade.activated}, expected=${grade.expectActivated})`,
    `- **Checks:** ${grade.checksPass ? "PASS" : "FAIL"} | **Quality:** ${grade.qualityPass === null ? "—" : grade.qualityPass ? "PASS" : "FAIL"}`,
    `- **Model:** ${Session.resolvedModel(sample.session) || run.model} | **Mode:** ${sample.mode} | **Duration:** ${(Session.totalDurationMs(sample.session) / 1000).toFixed(1)}s | **Words:** ${grade.words} | **Questions:** ${grade.questionCount} (endsWithQ=${grade.endsWithQuestion ? "yes" : "no"})`,
    `- **Cost:** $${Session.totalCostUsd(sample.session).toFixed(4)}${grade.judgeCostUsd ? ` (+$${grade.judgeCostUsd.toFixed(4)} judge)` : ""}`,
    `- **Invoked skills:** ${skills.join(", ") || "(none)"}`,
    `- **Tools:** ${formatToolSummary(calls)}`,
    ...(denials.length ? [`- **Permission denials:** ${denials.map((d) => d.tool_name).join(", ")}`] : []),
    ...(thoughts.length ? [`- **Thinking blocks:** ${thoughts.length}`] : []),
    `- **Changed files:** ${sample.workspace.changedFiles.join(", ") || "(none)"}`,
    "",
  ];

  if (grade.deterministicFailures.length > 0) {
    lines.push("## Deterministic Failures", "");
    for (const f of grade.deterministicFailures) lines.push(`- ${f}`);
    lines.push("");
  }
  if (grade.lineCitationErrors.length > 0) {
    lines.push("## Line Citation Warnings", "");
    for (const l of grade.lineCitationErrors) lines.push(`- ${l}`);
    lines.push("");
  }
  if (grade.judgeError) {
    lines.push("## Judge Error", "", `- ${grade.judgeError}`, "");
  }
  if (grade.judge) {
    lines.push("## Judge Verdicts", "");
    for (const dim of JUDGE_DIMS) {
      const v = grade.judge[dim];
      lines.push(`- **${dim}** (${v.pass ? "PASS" : "FAIL"}): ${v.reason}`);
    }
    lines.push("");
  }
  if (sample.workspace.diff) {
    lines.push("## Workspace Diff", "", "```diff", sample.workspace.diff, "```", "");
  }
  lines.push("## Prompt", "", prompt, "", "## Output", "", output, "");
  return lines.join("\n");
}

export async function writeRunReport(
  store: RunStore,
  run: Run,
  samples: Sample[],
  grades: Grade[],
): Promise<string> {
  const gradeByKey = new Map(grades.map((g) => [sampleKey(g.caseId, g.trial), g]));
  for (const sample of samples) {
    const grade = gradeByKey.get(sampleKey(sample.caseId, sample.trial))!;
    await store.writeTranscript(
      run.id,
      sample.caseId,
      sample.trial,
      run.trials,
      renderTranscript(run, sample, grade),
    );
  }

  const stats = summarizeGrades(grades);
  const { routing, quality } = stats;
  const modeLabel = run.mode === "baseline" && run.baselineScope ? `${run.mode}/${run.baselineScope}` : run.mode;

  const lines = [
    `# ${run.target} — ${run.label}`,
    "",
    `- **Run:** \`${run.id}\``,
    ...(run.note ? [`- **Note:** ${run.note}`] : []),
    `- **Mode:** ${modeLabel} | **Prompt preset:** ${run.systemPromptPreset} | **Trials:** ${run.trials} | **Model:** ${run.model}`,
    `- **Provenance:** plugins=\`${run.pluginsHash}\`, dataset=\`${run.datasetHash}\`, judge=\`${run.judgeHash ?? "ungraded"}\` (${run.judgeModel ?? "—"})${run.claudeCodeVersion ? `, cli=\`${run.claudeCodeVersion}\`` : ""}, sdk=\`${run.sdkVersion}\``,
    `- **Routing (activation):** pos=${routing.tp}/${routing.tp + routing.fn} (${formatPct(routing.recall)} R), negFP=${routing.fp}/${routing.fp + routing.tn} (${formatPct(routing.precision)} P)`,
    `- **Quality:** pass@1=${formatPassAt1(quality.passedTrials, quality.totalTrials, quality.passRate)}, pass^${run.trials}=${formatRatio(quality.passAllCases, quality.totalCases)} | Acc=${formatRatio(quality.byDim.accuracy.passed, quality.byDim.accuracy.total)} Rest=${formatRatio(quality.byDim.restraint.passed, quality.byDim.restraint.total)} Gnd=${formatRatio(quality.byDim.grounding.passed, quality.byDim.grounding.total)} | CheckFails=${quality.checksFailures} | LineCiteErrs=${quality.lineCitationFailures}`,
    `- **Cost:** $${stats.subjectCostUsd.toFixed(4)} subject + $${stats.judgeCostUsd.toFixed(4)} judge = $${stats.totalCostUsd.toFixed(4)}`,
    "",
    `| Case | Category | Routing | Checks | Quality | Acc | Rest | Gnd | LineCite | Avg Words | Notes |`,
    `|---|---|---|---|---|---|---|---|---|---:|---|`,
  ];

  for (const [caseId, trials] of stats.byCase) {
    const first = trials[0];
    const linkFile = store.transcriptFilename(caseId, 1, run.trials);
    const actCount = trials.filter((t) => t.activated).length;
    const routingCell = `${actCount}/${trials.length} (exp ${first.expectActivated ? "yes" : "no"})`;
    const checksCell = `${trials.filter((t) => t.checksPass).length}/${trials.length}`;
    const judged = trials.filter((t) => t.qualityPass !== null);
    const qualCell = judged.length ? `${judged.filter((t) => t.qualityPass).length}/${judged.length}` : "—";
    const dimCell = (dim: JudgeDim): string => {
      const withJ = trials.filter((t) => t.judge !== undefined);
      return formatRatio(
        withJ.filter((t) => t.judge![dim].pass).length,
        withJ.length,
      );
    };
    const citeErrCount = trials.filter((t) => t.lineCitationErrors.length > 0).length;
    const citeCell = citeErrCount > 0 ? `${citeErrCount}/${trials.length} err` : "ok";
    const avgWords = Math.round(trials.reduce((s, t) => s + t.words, 0) / trials.length);
    const firstIssue =
      trials.flatMap((t) => t.deterministicFailures)[0] ??
      trials.map((t) => t.judgeError).find(Boolean) ??
      trials
        .flatMap((t) =>
          t.judge ? JUDGE_DIMS.filter((d) => !t.judge![d].pass).map((d) => `${d}: ${t.judge![d].reason}`) : [],
        )[0] ??
      trials.flatMap((t) => t.lineCitationErrors)[0] ??
      "";
    lines.push(
      `| [${caseId}](./transcripts/${linkFile}) | ${first.category} | ${routingCell} | ${checksCell} | ${qualCell} | ${dimCell("accuracy")} | ${dimCell("restraint")} | ${dimCell("grounding")} | ${citeCell} | ${avgWords} | ${firstIssue.replace(/\|/g, "\\|").slice(0, 110)} |`,
    );
  }
  lines.push("");

  return store.writeSummary(run.id, lines.join("\n"));
}

export function renderComparison(options: {
  target: EvalTarget;
  store: RunStore;
  runs: RunRecord[];
  currentDatasetHash: string;
  currentJudgeHash: string;
}): { markdown: string; leaderboardLines: string[] } {
  const { target, store, runs, currentDatasetHash, currentJudgeHash } = options;
  const totalTargetCases = target.cases.length;

  const leaderboardLines = [
    "| Run | Mode | Preset | k | Routing (pos / negFP) | Quality pass@1 | pass^k | vs Base (W/T/L) | Acc | Rest | Gnd | CiteErr | Words | End? | Cost | Dataset | Judge | Note |",
    "|---|---|---|---:|---|---|---:|---|---:|---:|---:|---:|---:|---:|---:|---|---|---|",
  ];
  const staleJudge: string[] = [];
  const oldDataset: string[] = [];

  for (const record of runs) {
    const { run, grades } = record;
    const stats = summarizeGrades(grades);
    const { routing, quality } = stats;

    let deltaCell = "—";
    if (run.mode !== "baseline" && grades.length > 0) {
      const base = findCompatibleBaseline(record, runs);
      if (base) {
        const paired = computePairedDelta(grades, base.grades);
        if (paired) deltaCell = formatPairedDelta(paired);
      }
    }

    const datasetCell =
      run.datasetHash === currentDatasetHash ? `\`${run.datasetHash}\`` : `old (\`${run.datasetHash}\`)`;
    if (run.datasetHash !== currentDatasetHash) oldDataset.push(run.id);

    const judgeCell = !run.judgeHash
      ? "ungraded"
      : run.judgeHash === currentJudgeHash
        ? `\`${run.judgeHash}\``
        : `stale (\`${run.judgeHash}\`)`;
    if (run.judgeHash && run.judgeHash !== currentJudgeHash) staleJudge.push(run.id);

    const uniqueCaseCount = stats.byCase.size;
    const partialTag =
      uniqueCaseCount > 0 && uniqueCaseCount < totalTargetCases
        ? ` [partial ${uniqueCaseCount}/${totalTargetCases}]`
        : "";
    const labelLink = grades.length
      ? `[${run.label}](./${run.id}/summary.md)${partialTag}`
      : `${run.label}${partialTag}`;

    const modeCell =
      run.mode === "baseline"
        ? run.baselineScope === "leave-one-out"
          ? "base/loo"
          : "base/none"
        : run.mode;
    const presetCell = run.systemPromptPreset === "claude_code" ? "cc" : "legacy";
    const routingCell =
      run.mode === "e2e" && grades.length
        ? `${routing.tp}/${routing.tp + routing.fn} · ${routing.fp}/${routing.fp + routing.tn}`
        : "—";

    leaderboardLines.push(
      `| ${labelLink} | ${modeCell} | ${presetCell} | ${run.trials} | ${routingCell} | ${formatPassAt1(quality.passedTrials, quality.totalTrials, quality.passRate)} | ${formatRatio(quality.passAllCases, quality.totalCases)} | ${deltaCell} | ${formatRatio(quality.byDim.accuracy.passed, quality.byDim.accuracy.total)} | ${formatRatio(quality.byDim.restraint.passed, quality.byDim.restraint.total)} | ${formatRatio(quality.byDim.grounding.passed, quality.byDim.grounding.total)} | ${quality.lineCitationFailures} | ${Math.round(stats.avgWords)} | ${formatPct(stats.endsWithQuestionRate)} | $${stats.totalCostUsd.toFixed(2)} | ${datasetCell} | ${judgeCell} | ${(run.note || "").replace(/\|/g, "\\|").slice(0, 60)} |`,
    );
  }

  const allCaseIds = [...new Set(runs.flatMap((r) => r.grades.map((g) => g.caseId)))].sort();
  const matrixLines = [
    `| Case | ${runs.map((r) => r.run.label).join(" | ")} |`,
    `|---|${runs.map(() => "---").join("|")}|`,
  ];
  for (const caseId of allCaseIds) {
    const cells = runs.map((record) => {
      const trials = record.grades.filter((g) => g.caseId === caseId);
      if (trials.length === 0) return "—";
      const file = store.transcriptFilename(caseId, 1, record.run.trials);
      return `[${formatMatrixCell(trials)}](./${record.run.id}/transcripts/${file})`;
    });
    matrixLines.push(`| ${caseId} | ${cells.join(" | ")} |`);
  }

  const doc = [
    `# ${target.key} — Experiment Comparison`,
    "",
    `- **Runs:** ${runs.length}`,
    `- **Current dataset hash:** \`${currentDatasetHash}\` | **Current judge hash:** \`${currentJudgeHash}\``,
    `- **Delta rule:** \`vs Base (W/T/L)\` compares paired case-level pass rates only against a baseline matching the same \`datasetHash\`, judged case cohort, \`model\`, \`systemPromptPreset\`, and \`judgeHash\`.`,
    ...(staleJudge.length > 0
      ? [
          `- **Judge warning:** ${staleJudge.length} run(s) graded under an older rubric/model (${staleJudge.join(", ")}). Re-grade with \`npm run evals:grade -- ${target.key} --all\`.`,
        ]
      : []),
    ...(oldDataset.length > 0
      ? [
          `- **Dataset note:** ${oldDataset.length} run(s) were sampled against an older dataset (${oldDataset.join(", ")}). Re-sample to compare directly against current cases.`,
        ]
      : []),
    "",
    "## Leaderboard",
    "",
    ...leaderboardLines,
    "",
    "## Case Matrix (Quality pass/k; routing misses, check failures, and citation errors noted)",
    "",
    ...matrixLines,
    "",
  ];

  return { markdown: doc.join("\n"), leaderboardLines };
}
