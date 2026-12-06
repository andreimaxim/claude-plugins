import type { Run } from "./run-store.ts";

export const JUDGE_DIMS = ["accuracy", "restraint", "grounding"] as const;
export type JudgeDim = (typeof JUDGE_DIMS)[number];

export interface DimVerdict {
  reason: string;
  pass: boolean;
}

export type JudgeVerdicts = Record<JudgeDim, DimVerdict>;

export interface Grade {
  caseId: string;
  trial: number;
  category: string;
  activated: boolean;
  expectActivated: boolean;
  routingPass: boolean;
  checksPass: boolean;
  qualityPass: boolean | null;
  deterministicFailures: string[];
  lineCitationErrors: string[];
  judgeError?: string;
  judge?: JudgeVerdicts;
  judgeCostUsd: number;
  words: number;
  questionCount: number;
  endsWithQuestion: boolean;
  costUsd: number;
}

export interface RunRecord {
  run: Run;
  grades: Grade[];
}

export interface RoutingStats {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number | null;
  recall: number | null;
}

export interface DimCounts {
  passed: number;
  total: number;
}

export interface QualityStats {
  passedTrials: number;
  totalTrials: number;
  passRate: number | null;
  passAllCases: number;
  totalCases: number;
  byDim: Record<JudgeDim, DimCounts>;
  checksFailures: number;
  lineCitationFailures: number;
}

export interface GradeSummary {
  routing: RoutingStats;
  quality: QualityStats;
  byCase: Map<string, Grade[]>;
  avgWords: number;
  endsWithQuestionRate: number | null;
  subjectCostUsd: number;
  judgeCostUsd: number;
  totalCostUsd: number;
}

export interface PairedDelta {
  deltaPp: number;
  wins: number;
  ties: number;
  losses: number;
  cases: number;
}

export function groupByCase(grades: Grade[]): Map<string, Grade[]> {
  const byCase = new Map<string, Grade[]>();
  for (const g of grades) {
    const list = byCase.get(g.caseId) ?? [];
    list.push(g);
    byCase.set(g.caseId, list);
  }
  return byCase;
}

export function computeRoutingStats(grades: Grade[]): RoutingStats {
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
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp + fp > 0 ? tp / (tp + fp) : null,
    recall: tp + fn > 0 ? tp / (tp + fn) : null,
  };
}

export function computeQualityStats(grades: Grade[]): QualityStats {
  const judged = grades.filter((g) => g.qualityPass !== null);
  const byCase = groupByCase(judged);

  const totalTrials = judged.length;
  const passedTrials = judged.filter((g) => g.qualityPass).length;
  const passAllCases = [...byCase.values()].filter((trials) => trials.every((t) => t.qualityPass)).length;

  const byDim = Object.fromEntries(
    JUDGE_DIMS.map((dim) => {
      const withJudge = judged.filter((g) => g.judge !== undefined);
      const passed = withJudge.filter((g) => g.judge![dim].pass).length;
      return [dim, { passed, total: withJudge.length }];
    }),
  ) as Record<JudgeDim, DimCounts>;

  return {
    passedTrials,
    totalTrials,
    passRate: totalTrials > 0 ? passedTrials / totalTrials : null,
    passAllCases,
    totalCases: byCase.size,
    byDim,
    checksFailures: grades.filter((g) => !g.checksPass || g.deterministicFailures.length > 0).length,
    lineCitationFailures: grades.filter((g) => g.lineCitationErrors.length > 0).length,
  };
}

export function summarizeGrades(grades: Grade[]): GradeSummary {
  const subjectCostUsd = grades.reduce((s, g) => s + g.costUsd, 0);
  const judgeCostUsd = grades.reduce((s, g) => s + g.judgeCostUsd, 0);
  const avgWords = grades.length ? grades.reduce((s, g) => s + g.words, 0) / grades.length : 0;
  const endsWithQuestionRate = grades.length
    ? grades.filter((g) => g.endsWithQuestion).length / grades.length
    : null;

  return {
    routing: computeRoutingStats(grades),
    quality: computeQualityStats(grades),
    byCase: groupByCase(grades),
    avgWords,
    endsWithQuestionRate,
    subjectCostUsd,
    judgeCostUsd,
    totalCostUsd: subjectCostUsd + judgeCostUsd,
  };
}

function judgedCaseCohort(grades: Grade[]): string {
  return [...new Set(grades.filter((g) => g.qualityPass !== null).map((g) => g.caseId))].sort().join(",");
}

export function isCompatibleBaseline(candidate: RunRecord, baseline: RunRecord): boolean {
  if (baseline.run.mode !== "baseline") return false;
  if (candidate.grades.length === 0 || baseline.grades.length === 0) return false;
  if (candidate.run.datasetHash !== baseline.run.datasetHash) return false;
  if (candidate.run.model !== baseline.run.model) return false;
  if (candidate.run.systemPromptPreset !== baseline.run.systemPromptPreset) return false;
  if ((candidate.run.permissionMode ?? "dontAsk") !== (baseline.run.permissionMode ?? "dontAsk")) {
    return false;
  }
  if ((candidate.run.maxBudgetUsd ?? 0.5) !== (baseline.run.maxBudgetUsd ?? 0.5)) {
    return false;
  }
  if (!candidate.run.judgeHash || !baseline.run.judgeHash) return false;
  if (candidate.run.judgeHash !== baseline.run.judgeHash) return false;

  const candCohort = judgedCaseCohort(candidate.grades);
  const baseCohort = judgedCaseCohort(baseline.grades);
  return candCohort.length > 0 && candCohort === baseCohort;
}

export function findCompatibleBaseline(candidate: RunRecord, runs: RunRecord[]): RunRecord | null {
  const compatible = runs.filter((r) => isCompatibleBaseline(candidate, r));
  if (compatible.length === 0) return null;
  const loo = compatible.filter((r) => r.run.baselineScope === "leave-one-out");
  return (loo.length > 0 ? loo : compatible).at(-1) ?? null;
}

export function computePairedDelta(candidateGrades: Grade[], baselineGrades: Grade[]): PairedDelta | null {
  const groupRates = (grades: Grade[]): Map<string, number> => {
    const grouped = groupByCase(grades.filter((g) => g.qualityPass !== null));
    return new Map(
      [...grouped.entries()].map(([id, trials]) => [
        id,
        trials.filter((t) => t.qualityPass).length / trials.length,
      ]),
    );
  };

  const candRates = groupRates(candidateGrades);
  const baseRates = groupRates(baselineGrades);
  const sharedIds = [...candRates.keys()].filter((id) => baseRates.has(id)).sort();
  if (sharedIds.length === 0) return null;

  let wins = 0;
  let ties = 0;
  let losses = 0;
  let sumDiff = 0;

  for (const id of sharedIds) {
    const diff = candRates.get(id)! - baseRates.get(id)!;
    sumDiff += diff;
    if (diff > 1e-9) wins++;
    else if (diff < -1e-9) losses++;
    else ties++;
  }

  return {
    deltaPp: Math.round((sumDiff / sharedIds.length) * 100),
    wins,
    ties,
    losses,
    cases: sharedIds.length,
  };
}
