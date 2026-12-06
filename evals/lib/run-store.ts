import type { PermissionMode } from "@anthropic-ai/claude-agent-sdk";
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { appendJsonl, exists, hashPaths, PLUGINS_DIR, readJsonl, writeJsonl } from "./fs.ts";
import type { Session } from "./session.ts";
import { computeDatasetHash, type EvalCase, type EvalTarget } from "./targets.ts";
import type { WorkspaceDiff } from "./workspace.ts";
import type { Grade } from "./metrics.ts";

export type SampleMode = "e2e" | "force-skill" | "baseline";
export type BaselineScope = "leave-one-out" | "no-plugins";

export interface Sample {
  caseId: string;
  trial: number;
  category: string;
  mode: SampleMode;
  session: Session;
  workspace: WorkspaceDiff;
  verifyError: string | null;
}

export interface Run {
  id: string;
  label: string;
  note: string;
  target: string;
  mode: SampleMode;
  baselineScope?: BaselineScope;
  systemPromptPreset: "claude_code" | "minimal";
  permissionMode?: PermissionMode;
  maxBudgetUsd?: number;
  status: "running" | "complete";
  trials: number;
  caseIds: string[];
  pluginsHash: string;
  datasetHash: string;
  model: string;
  sdkVersion: string;
  claudeCodeVersion?: string;
  loadedPlugins?: string[];
  judgeHash?: string;
  judgeModel?: string;
  latestGradeFile?: string;
}

export interface GradePassWriter {
  readonly relPath: string;
  append(grade: Grade): Promise<void>;
  finalize(grades: Grade[]): Promise<void>;
}

export function sampleKey(caseId: string, trial: number): string {
  return `${caseId}#${trial}`;
}

export function formatTimestamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
}

export class RunStore {
  readonly resultsDir: string;

  constructor(resultsDir: string) {
    this.resultsDir = resultsDir;
  }

  runDir(runId: string): string {
    return path.join(this.resultsDir, runId);
  }

  private metaPath(runId: string): string {
    return path.join(this.runDir(runId), "run.json");
  }

  private samplesPath(runId: string): string {
    return path.join(this.runDir(runId), "samples.jsonl");
  }

  private gradesPath(runId: string): string {
    return path.join(this.runDir(runId), "grades.jsonl");
  }

  transcriptFilename(caseId: string, trial: number, trials: number): string {
    return trials > 1 ? `${caseId}-t${trial}.md` : `${caseId}.md`;
  }

  async listIds(): Promise<string[]> {
    if (!(await exists(this.resultsDir))) return [];
    const entries = await readdir(this.resultsDir, { withFileTypes: true });
    const ids: string[] = [];
    for (const e of entries) {
      if (e.isDirectory() && (await exists(this.metaPath(e.name)))) {
        ids.push(e.name);
      }
    }
    return ids.sort();
  }

  async loadMeta(runId: string): Promise<Run> {
    return JSON.parse(await readFile(this.metaPath(runId), "utf8")) as Run;
  }

  async saveMeta(run: Run): Promise<void> {
    await mkdir(this.runDir(run.id), { recursive: true });
    await writeFile(this.metaPath(run.id), JSON.stringify(run, null, 2) + "\n", "utf8");
  }

  async list(): Promise<Run[]> {
    const ids = await this.listIds();
    return Promise.all(ids.map((id) => this.loadMeta(id)));
  }

  async find(query?: string): Promise<Run> {
    const ids = await this.listIds();
    if (ids.length === 0) throw new Error(`No saved runs under ${this.resultsDir}`);
    const match = query ? ids.filter((id) => id.includes(query)).at(-1) : ids.at(-1);
    if (!match) throw new Error(`No run matched "${query}"`);
    return this.loadMeta(match);
  }

  async previousTargetSnapshot(): Promise<{
    label: string;
    snapshotPath: string;
    snapshotDir?: string;
  } | null> {
    const ids = await this.listIds();
    for (let i = ids.length - 1; i >= 0; i--) {
      const dir = this.runDir(ids[i]);
      const snapshotPath = path.join(dir, "target.md");
      if (await exists(snapshotPath)) {
        const meta = await this.loadMeta(ids[i]);
        const snapshotDir = path.join(dir, "target");
        return {
          label: meta.label,
          snapshotPath,
          snapshotDir: (await exists(snapshotDir)) ? snapshotDir : undefined,
        };
      }
    }
    return null;
  }

  async create(
    target: EvalTarget,
    opts: {
      label: string;
      note: string;
      mode: SampleMode;
      baselineScope?: BaselineScope;
      trials: number;
      caseIds: string[];
      sdkVersion: string;
      model: string;
      permissionMode?: PermissionMode;
      maxBudgetUsd?: number;
    },
  ): Promise<Run> {
    const id = `${formatTimestamp()}-${opts.label}`;
    const dir = this.runDir(id);
    await mkdir(dir, { recursive: true });

    if (opts.mode !== "baseline") {
      await cp(target.sourcePath, path.join(dir, "target.md"));
      if (target.kind === "skills") {
        await cp(target.sourceDir, path.join(dir, "target"), { recursive: true });
      }
    }

    const inputsDir = path.join(dir, "inputs");
    await mkdir(inputsDir, { recursive: true });
    const snapshotCasesPath = path.join(inputsDir, "cases.jsonl");
    await cp(target.casesPath, snapshotCasesPath);
    let snapshotFixturesDir: string | undefined;
    if (await exists(target.fixturesDir)) {
      snapshotFixturesDir = path.join(inputsDir, "fixtures");
      await cp(target.fixturesDir, snapshotFixturesDir, { recursive: true });
    }

    const run: Run = {
      id,
      label: opts.label,
      note: opts.note,
      target: target.key,
      mode: opts.mode,
      ...(opts.mode === "baseline" && opts.baselineScope ? { baselineScope: opts.baselineScope } : {}),
      systemPromptPreset: "claude_code",
      ...(opts.permissionMode ? { permissionMode: opts.permissionMode } : {}),
      ...(opts.maxBudgetUsd !== undefined ? { maxBudgetUsd: opts.maxBudgetUsd } : {}),
      status: "running",
      trials: opts.trials,
      caseIds: opts.caseIds,
      pluginsHash: await hashPaths([PLUGINS_DIR]),
      datasetHash: await computeDatasetHash(snapshotCasesPath, snapshotFixturesDir),
      model: opts.model,
      sdkVersion: opts.sdkVersion,
    };
    await this.saveMeta(run);
    return run;
  }

  async resolveInputs(
    runId: string,
    target: EvalTarget,
  ): Promise<{ casesPath: string; fixturesDir: string; cases: EvalCase[] }> {
    const dir = this.runDir(runId);
    const snapshotCasesPath = path.join(dir, "inputs", "cases.jsonl");
    const snapshotFixturesDir = path.join(dir, "inputs", "fixtures");
    const casesPath = (await exists(snapshotCasesPath)) ? snapshotCasesPath : target.casesPath;
    const fixturesDir = (await exists(snapshotFixturesDir)) ? snapshotFixturesDir : target.fixturesDir;
    const cases = await readJsonl<EvalCase>(casesPath);
    return { casesPath, fixturesDir, cases };
  }

  async loadSamples(runId: string): Promise<Sample[]> {
    const p = this.samplesPath(runId);
    return (await exists(p)) ? readJsonl<Sample>(p) : [];
  }

  async appendSample(runId: string, sample: Sample): Promise<void> {
    await appendJsonl(this.samplesPath(runId), sample);
  }

  async writeSamples(runId: string, samples: Sample[]): Promise<void> {
    await writeJsonl(this.samplesPath(runId), samples);
  }

  async loadGrades(runId: string): Promise<Grade[]> {
    const p = this.gradesPath(runId);
    return (await exists(p)) ? readJsonl<Grade>(p) : [];
  }

  async beginGradePass(runId: string, judgeHash: string): Promise<GradePassWriter> {
    const relPath = `grades/${formatTimestamp()}-${judgeHash}.jsonl`;
    const versionedPath = path.join(this.runDir(runId), relPath);
    await mkdir(path.dirname(versionedPath), { recursive: true });
    const latestPath = this.gradesPath(runId);

    return {
      relPath,
      append: async (grade: Grade) => {
        await appendJsonl(versionedPath, grade);
      },
      finalize: async (grades: Grade[]) => {
        await writeJsonl(versionedPath, grades);
        await writeJsonl(latestPath, grades);
      },
    };
  }

  async writeTranscript(
    runId: string,
    caseId: string,
    trial: number,
    trials: number,
    markdown: string,
  ): Promise<void> {
    const transcriptsDir = path.join(this.runDir(runId), "transcripts");
    await mkdir(transcriptsDir, { recursive: true });
    const fileName = this.transcriptFilename(caseId, trial, trials);
    await writeFile(path.join(transcriptsDir, fileName), markdown, "utf8");
  }

  async writeSummary(runId: string, markdown: string): Promise<string> {
    const summaryPath = path.join(this.runDir(runId), "summary.md");
    await writeFile(summaryPath, markdown, "utf8");
    return summaryPath;
  }

  async writeComparison(markdown: string): Promise<string> {
    await mkdir(this.resultsDir, { recursive: true });
    const outPath = path.join(this.resultsDir, "comparison.md");
    await writeFile(outPath, markdown, "utf8");
    return outPath;
  }
}
