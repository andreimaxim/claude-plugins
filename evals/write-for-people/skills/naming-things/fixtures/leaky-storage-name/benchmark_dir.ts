import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Benchmark, Sample } from "./types.ts";

export class BenchmarkDir {
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
  }

  static async list(resultsRoot: string): Promise<BenchmarkDir[]> {
    const entries = await readdir(resultsRoot, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => new BenchmarkDir(path.join(resultsRoot, e.name)));
  }

  async loadBenchmark(): Promise<Benchmark> {
    return JSON.parse(await readFile(path.join(this.dir, "benchmark.json"), "utf8"));
  }

  async saveBenchmark(meta: Benchmark): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(path.join(this.dir, "benchmark.json"), JSON.stringify(meta, null, 2));
  }

  async loadInputs(): Promise<string> {
    return readFile(path.join(this.dir, "inputs", "cases.jsonl"), "utf8");
  }

  async appendSample(sample: Sample): Promise<void> {
    const p = path.join(this.dir, "samples.jsonl");
    const prev = await readFile(p, "utf8").catch(() => "");
    await writeFile(p, prev + JSON.stringify(sample) + "\n");
  }

  async writeSummary(markdown: string): Promise<void> {
    await writeFile(path.join(this.dir, "summary.md"), markdown);
  }
}
