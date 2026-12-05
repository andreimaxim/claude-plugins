import type { RunRecord } from "./metrics.ts";
import { renderComparison } from "./report.ts";
import { RunStore } from "./run-store.ts";
import { computeDatasetHash, computeJudgeHash, type EvalTarget } from "./targets.ts";

export async function runCompare(target: EvalTarget): Promise<void> {
  const store = new RunStore(target.resultsDir);
  const metas = await store.list();
  if (metas.length === 0) throw new Error(`No saved runs under ${target.resultsDir}`);

  const runs: RunRecord[] = await Promise.all(
    metas.map(async (run) => ({ run, grades: await store.loadGrades(run.id) })),
  );

  const currentDatasetHash = await computeDatasetHash(target.casesPath, target.fixturesDir);
  const currentJudgeHash = await computeJudgeHash(target);
  const { markdown, leaderboardLines } = renderComparison({
    target,
    store,
    runs,
    currentDatasetHash,
    currentJudgeHash,
  });

  const outPath = await store.writeComparison(markdown);
  console.log(`\n${target.key} — Leaderboard (${runs.length} runs):\n`);
  console.log(leaderboardLines.join("\n"));
  console.log(`\nWrote comparison → ${outPath}`);
}
