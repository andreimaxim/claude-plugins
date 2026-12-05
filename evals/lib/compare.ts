import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { readJsonl, type ToolCall } from "./claude.ts";
import {
  computeJudgeBundleHash,
  exists,
  JUDGE_DIMS,
  listExperimentDirs,
  type EvalTarget,
  type ExperimentManifest,
  type GradeRecord,
  type JudgeDim,
  type RolloutRecord,
} from "./targets.ts";

export interface RoutingStats {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: string;
  recall: string;
}

export function computeRoutingStats(grades: GradeRecord[]): RoutingStats {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  for (const g of grades) {
    if (g.expectActivated && g.activated) tp++;
    else if (!g.expectActivated && g.activated) fp++;
    else if (g.expectActivated && !g.activated) fn++;
    else tn++;
  }
  const precision = tp + fp > 0 ? `${Math.round((100 * tp) / (tp + fp))}%` : "—";
  const recall = tp + fn > 0 ? `${Math.round((100 * tp) / (tp + fn))}%` : "—";
  return { tp, fp, fn, tn, precision, recall };
}

export function computeQualityStats(grades: GradeRecord[]): {
  passAt1: string;
  passAllK: string;
  byDim: Record<JudgeDim, string>;
  passRate: number;
} {
  const judged = grades.filter((g) => g.qualityPass !== null);
  const byCase = new Map<string, GradeRecord[]>();
  for (const g of judged) {
    const list = byCase.get(g.id) ?? [];
    list.push(g);
    byCase.set(g.id, list);
  }

  const totalTrials = judged.length;
  const passedTrials = judged.filter((g) => g.qualityPass).length;
  const passRate = totalTrials > 0 ? passedTrials / totalTrials : 0;
  const passAllCount = [...byCase.values()].filter((trials) => trials.every((t) => t.qualityPass)).length;

  const byDim = Object.fromEntries(
    JUDGE_DIMS.map((dim) => {
      const withJudge = judged.filter((g) => g.judge !== undefined);
      const ok = withJudge.filter((g) => g.judge![dim].pass).length;
      return [dim, withJudge.length ? `${ok}/${withJudge.length}` : "—"];
    }),
  ) as Record<JudgeDim, string>;

  return {
    passAt1: totalTrials ? `${Math.round(passRate * 100)}% (${passedTrials}/${totalTrials})` : "—",
    passAllK: byCase.size ? `${passAllCount}/${byCase.size}` : "—",
    byDim,
    passRate,
  };
}

function formatToolSummary(toolCalls: ToolCall[]): string {
  if (toolCalls.length === 0) return "(none)";
  return toolCalls
    .map((t) => {
      const arg =
        t.input.file_path ?? t.input.path ?? t.input.skill ?? t.input.command ?? t.input.pattern;
      return arg ? `${t.name}(${String(arg).slice(0, 60)})` : t.name;
    })
    .join(", ");
}

export async function writeRunReport(options: {
  expDir: string;
  manifest: ExperimentManifest;
  rollouts: RolloutRecord[];
  grades: GradeRecord[];
}): Promise<string> {
  const { expDir, manifest, rollouts, grades } = options;
  const transcriptsDir = path.join(expDir, "transcripts");
  await mkdir(transcriptsDir, { recursive: true });

  const gradeByKey = new Map(grades.map((g) => [`${g.id}#${g.trial}`, g]));

  for (const rec of rollouts) {
    const g = gradeByKey.get(`${rec.id}#${rec.trial}`)!;
    const suffix = manifest.trials > 1 ? `-t${rec.trial}` : "";
    const lines = [
      `# ${rec.id}${manifest.trials > 1 ? ` (trial ${rec.trial}/${manifest.trials})` : ""}`,
      "",
      `- **Routing:** ${g.routingPass ? "PASS" : "FAIL"} (activated=${g.activated}, expected=${g.expectActivated})`,
      `- **Quality:** ${g.qualityPass === null ? "—" : g.qualityPass ? "PASS" : "FAIL"}`,
      `- **Model:** ${rec.model} | **Mode:** ${rec.mode} | **Duration:** ${(rec.durationMs / 1000).toFixed(1)}s | **Words:** ${g.words}`,
      `- **Cost:** $${rec.costUsd.toFixed(4)}${g.judgeCostUsd ? ` (+$${g.judgeCostUsd.toFixed(4)} judge)` : ""}`,
      `- **Invoked skills:** ${rec.invokedSkills.join(", ") || "(none)"}`,
      `- **Tools:** ${formatToolSummary(rec.toolCalls)}`,
      `- **Changed files:** ${rec.changedFiles.join(", ") || "(none)"}`,
      "",
    ];

    if (g.deterministicFailures.length > 0) {
      lines.push("## Deterministic Failures", "");
      for (const f of g.deterministicFailures) lines.push(`- ${f}`);
      lines.push("");
    }
    if (g.judge) {
      lines.push("## Judge Verdicts", "");
      for (const dim of JUDGE_DIMS) {
        const v = g.judge[dim];
        lines.push(`- **${dim}** (${v.pass ? "PASS" : "FAIL"}): ${v.reason}`);
      }
      lines.push("");
    }
    if (rec.workspaceDiff) {
      lines.push("## Workspace Diff", "", "```diff", rec.workspaceDiff, "```", "");
    }
    lines.push("## Prompt", "", rec.prompt, "", "## Output", "", rec.output, "");
    await writeFile(path.join(transcriptsDir, `${rec.id}${suffix}.md`), lines.join("\n"), "utf8");
  }

  const routing = computeRoutingStats(grades);
  const quality = computeQualityStats(grades);
  const subjectCost = grades.reduce((s, g) => s + g.costUsd, 0);
  const judgeCost = grades.reduce((s, g) => s + g.judgeCostUsd, 0);

  const byCase = new Map<string, GradeRecord[]>();
  for (const g of grades) {
    const list = byCase.get(g.id) ?? [];
    list.push(g);
    byCase.set(g.id, list);
  }

  const summary = [
    `# ${manifest.target} — ${manifest.label}`,
    "",
    `- **Experiment:** \`${manifest.id}\``,
    ...(manifest.note ? [`- **Note:** ${manifest.note}`] : []),
    `- **Mode:** ${manifest.mode} | **Trials:** ${manifest.trials} | **Model:** ${manifest.model}`,
    `- **Provenance:** plugins=\`${manifest.pluginsHash}\`, dataset=\`${manifest.datasetHash}\`, judge=\`${manifest.judgeHash ?? "ungraded"}\` (${manifest.judgeModel ?? "—"})`,
    `- **Routing (activation):** P=${routing.precision}, R=${routing.recall} (TP=${routing.tp} FP=${routing.fp} FN=${routing.fn} TN=${routing.tn})`,
    `- **Quality:** pass@1=${quality.passAt1}, pass^${manifest.trials}=${quality.passAllK} | Acc=${quality.byDim.accuracy} Rest=${quality.byDim.restraint} Gnd=${quality.byDim.grounding}`,
    `- **Cost:** $${subjectCost.toFixed(4)} subject + $${judgeCost.toFixed(4)} judge = $${(subjectCost + judgeCost).toFixed(4)}`,
    "",
    `| Case | Category | Routing | Quality | Acc | Rest | Gnd | Avg Words | Notes |`,
    `|---|---|---|---|---|---|---|---:|---|`,
  ];

  for (const [id, trials] of byCase) {
    const first = trials[0];
    const linkFile = manifest.trials > 1 ? `${id}-t1.md` : `${id}.md`;
    const actCount = trials.filter((t) => t.activated).length;
    const routingCell = `${actCount}/${trials.length} (exp ${first.expectActivated ? "yes" : "no"})`;
    const judged = trials.filter((t) => t.qualityPass !== null);
    const qualCell = judged.length
      ? `${judged.filter((t) => t.qualityPass).length}/${judged.length}`
      : "—";
    const dimCell = (dim: JudgeDim): string => {
      const withJ = trials.filter((t) => t.judge !== undefined);
      return withJ.length ? `${withJ.filter((t) => t.judge![dim].pass).length}/${withJ.length}` : "—";
    };
    const avgWords = Math.round(trials.reduce((s, t) => s + t.words, 0) / trials.length);
    const firstIssue =
      trials.flatMap((t) => t.deterministicFailures)[0] ??
      trials
        .flatMap((t) =>
          t.judge ? JUDGE_DIMS.filter((d) => !t.judge![d].pass).map((d) => `${d}: ${t.judge![d].reason}`) : [],
        )[0] ??
      "";
    summary.push(
      `| [${id}](./transcripts/${linkFile}) | ${first.category} | ${routingCell} | ${qualCell} | ${dimCell("accuracy")} | ${dimCell("restraint")} | ${dimCell("grounding")} | ${avgWords} | ${firstIssue.replace(/\|/g, "\\|").slice(0, 110)} |`,
    );
  }
  summary.push("");

  const summaryPath = path.join(expDir, "summary.md");
  await writeFile(summaryPath, summary.join("\n"), "utf8");
  return summaryPath;
}

function caseMatrixCell(trials: GradeRecord[]): string {
  if (trials.length === 0) return "—";
  const judged = trials.filter((t) => t.qualityPass !== null);
  if (judged.length === 0) {
    const ok = trials.filter((t) => t.routingPass).length;
    return ok === trials.length ? "OK" : `FP ${trials.length - ok}/${trials.length}`;
  }
  const qOk = judged.filter((t) => t.qualityPass).length;
  const rOk = trials.filter((t) => t.routingPass).length;
  const rTag = rOk < trials.length ? ` (act ${trials.filter((t) => t.activated).length}/${trials.length})` : "";
  return `${qOk}/${judged.length}${rTag}`;
}

export async function runCompare(target: EvalTarget): Promise<void> {
  const dirs = await listExperimentDirs(target.resultsDir);
  if (dirs.length === 0) throw new Error(`No saved experiments under ${target.resultsDir}`);

  const experiments: Array<{ dirName: string; manifest: ExperimentManifest; grades: GradeRecord[] }> = [];
  for (const dirName of dirs) {
    const expDir = path.join(target.resultsDir, dirName);
    const manifest = JSON.parse(
      await readFile(path.join(expDir, "experiment.json"), "utf8"),
    ) as ExperimentManifest;
    const gradesPath = path.join(expDir, "grades.jsonl");
    const grades = (await exists(gradesPath)) ? await readJsonl<GradeRecord>(gradesPath) : [];
    experiments.push({ dirName, manifest, grades });
  }

  const currentJudgeHash = await computeJudgeBundleHash(target);
  const latestBaseline = [...experiments]
    .reverse()
    .find((e) => e.manifest.mode === "baseline" && e.grades.length > 0);
  const baselineRate = latestBaseline ? computeQualityStats(latestBaseline.grades).passRate : null;

  const leaderboardLines = [
    "| Experiment | Mode | k | Routing (P / R) | Quality pass@1 | pass^k | vs Base | Acc | Rest | Gnd | Words | Cost | Judge | Note |",
    "|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|",
  ];
  const stale: string[] = [];

  for (const { dirName, manifest, grades } of experiments) {
    const routing = computeRoutingStats(grades);
    const quality = computeQualityStats(grades);
    const avgWords = grades.length
      ? Math.round(grades.reduce((s, g) => s + g.words, 0) / grades.length)
      : 0;
    const cost = grades.reduce((s, g) => s + g.costUsd + g.judgeCostUsd, 0);
    const delta =
      baselineRate !== null && manifest.mode !== "baseline" && grades.length > 0
        ? `${quality.passRate - baselineRate >= 0 ? "+" : ""}${Math.round((quality.passRate - baselineRate) * 100)}pp`
        : "—";
    const judgeCell = !manifest.judgeHash
      ? "ungraded"
      : manifest.judgeHash === currentJudgeHash
        ? `\`${manifest.judgeHash}\``
        : `stale (\`${manifest.judgeHash}\`)`;
    if (manifest.judgeHash && manifest.judgeHash !== currentJudgeHash) stale.push(dirName);

    const labelLink = grades.length ? `[${manifest.label}](./${dirName}/summary.md)` : manifest.label;
    const routingCell = manifest.mode === "e2e" && grades.length ? `${routing.precision} / ${routing.recall}` : "—";

    leaderboardLines.push(
      `| ${labelLink} | ${manifest.mode} | ${manifest.trials} | ${routingCell} | ${quality.passAt1} | ${quality.passAllK} | ${delta} | ${quality.byDim.accuracy} | ${quality.byDim.restraint} | ${quality.byDim.grounding} | ${avgWords} | $${cost.toFixed(2)} | ${judgeCell} | ${(manifest.note || "").replace(/\|/g, "\\|").slice(0, 70)} |`,
    );
  }

  const allCaseIds = [...new Set(experiments.flatMap((e) => e.grades.map((g) => g.id)))].sort();
  const matrixLines = [
    `| Case | ${experiments.map((e) => e.manifest.label).join(" | ")} |`,
    `|---|${experiments.map(() => "---").join("|")}|`,
  ];
  for (const id of allCaseIds) {
    const cells = experiments.map((exp) => {
      const trials = exp.grades.filter((g) => g.id === id);
      if (trials.length === 0) return "—";
      const file = exp.manifest.trials > 1 ? `${id}-t1.md` : `${id}.md`;
      return `[${caseMatrixCell(trials)}](./${exp.dirName}/transcripts/${file})`;
    });
    matrixLines.push(`| ${id} | ${cells.join(" | ")} |`);
  }

  const doc = [
    `# ${target.key} — Experiment Comparison`,
    "",
    `- **Experiments:** ${experiments.length}`,
    `- **Current judge+dataset hash:** \`${currentJudgeHash}\``,
    ...(stale.length > 0
      ? [
          `- **Warning:** ${stale.length} experiment(s) graded under an older judge/dataset (${stale.join(", ")}). Re-grade with \`npm run evals:grade -- ${target.key} --all\`.`,
        ]
      : []),
    "",
    "## Leaderboard",
    "",
    ...leaderboardLines,
    "",
    "## Case Matrix (Quality pass/k; routing misses noted in parentheses)",
    "",
    ...matrixLines,
    "",
  ];

  await mkdir(target.resultsDir, { recursive: true });
  const outPath = path.join(target.resultsDir, "comparison.md");
  await writeFile(outPath, doc.join("\n"), "utf8");

  console.log(`\n${target.key} — Leaderboard (${experiments.length} experiments):\n`);
  console.log(leaderboardLines.join("\n"));
  console.log(`\nWrote comparison → ${outPath}`);
}
