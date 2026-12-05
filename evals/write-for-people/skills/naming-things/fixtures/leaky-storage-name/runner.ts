import { BenchmarkDir } from "./benchmark_dir.ts";

export async function summarizeLatest(resultsRoot: string): Promise<string> {
  const dirs = await BenchmarkDir.list(resultsRoot);
  const latest = dirs.at(-1);
  if (!latest) throw new Error("No benchmarks found");
  const meta = await latest.loadBenchmark();
  return `${meta.label} (${meta.status})`;
}
