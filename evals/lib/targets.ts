import { access, readdir } from "node:fs/promises";
import path from "node:path";
import { EVALS_DIR, hashPaths, PLUGINS_DIR, readJsonl, type ToolCall } from "./claude.ts";

export const JUDGE_DIMS = ["accuracy", "restraint", "grounding"] as const;
export type JudgeDim = (typeof JUDGE_DIMS)[number];

export interface DimVerdict {
  reason: string;
  pass: boolean;
}

export type JudgeVerdicts = Record<JudgeDim, DimVerdict>;

export interface CaseRecord {
  id: string;
  category: string;
  prompt: string;
  fixture?: string;
  expectActivated: boolean;
  allowEdits?: boolean;
  allowedTools?: string[];
  requiredChangedFiles?: string[];
  allowedChangedFiles?: string[];
  requiredReads?: string[];
  verifyCommand?: string;
  forbidUrls?: boolean;
  expectedPatterns?: string[];
  expected?: string;
}

export interface EvalTarget {
  plugin: string;
  kind: "skills" | "agents";
  name: string;
  key: string;
  sourcePath: string;
  targetDir: string;
  resultsDir: string;
  casesPath: string;
  judgePath: string;
  fixturesDir: string;
  cases: CaseRecord[];
}

export interface RolloutRecord {
  id: string;
  trial: number;
  category: string;
  mode: "e2e" | "force-skill" | "baseline";
  prompt: string;
  model: string;
  invokedSkills: string[];
  toolCalls: ToolCall[];
  changedFiles: string[];
  workspaceDiff: string;
  verifyError: string | null;
  isError: boolean;
  errors: string[];
  costUsd: number;
  durationMs: number;
  output: string;
}

export interface GradeRecord {
  id: string;
  trial: number;
  category: string;
  activated: boolean;
  expectActivated: boolean;
  routingPass: boolean;
  qualityPass: boolean | null;
  deterministicFailures: string[];
  judge?: JudgeVerdicts;
  judgeCostUsd: number;
  words: number;
  costUsd: number;
}

export interface ExperimentManifest {
  id: string;
  label: string;
  note: string;
  target: string;
  mode: "e2e" | "force-skill" | "baseline";
  trials: number;
  pluginsHash: string;
  datasetHash: string;
  model: string;
  judgeHash?: string;
  judgeModel?: string;
}

export async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function discoverTargets(): Promise<Omit<EvalTarget, "cases">[]> {
  const found: Omit<EvalTarget, "cases">[] = [];
  for (const pluginEntry of await readdir(EVALS_DIR, { withFileTypes: true })) {
    if (
      !pluginEntry.isDirectory() ||
      ["lib", "node_modules"].includes(pluginEntry.name) ||
      pluginEntry.name.startsWith(".")
    ) {
      continue;
    }
    const plugin = pluginEntry.name;
    for (const kind of ["skills", "agents"] as const) {
      const kindDir = path.join(EVALS_DIR, plugin, kind);
      if (!(await exists(kindDir))) continue;
      for (const item of await readdir(kindDir, { withFileTypes: true })) {
        if (!item.isDirectory() || item.name.startsWith(".")) continue;
        const targetDir = path.join(kindDir, item.name);
        const casesPath = path.join(targetDir, "cases.jsonl");
        if (!(await exists(casesPath))) continue;
        const sourcePath =
          kind === "skills"
            ? path.join(PLUGINS_DIR, plugin, "skills", item.name, "SKILL.md")
            : path.join(PLUGINS_DIR, plugin, "agents", `${item.name}.md`);
        found.push({
          plugin,
          kind,
          name: item.name,
          key: `${plugin}/${kind}/${item.name}`,
          sourcePath,
          targetDir,
          resultsDir: path.join(targetDir, "results"),
          casesPath,
          judgePath: path.join(targetDir, "judge.md"),
          fixturesDir: path.join(targetDir, "fixtures"),
        });
      }
    }
  }
  return found.sort((a, b) => a.key.localeCompare(b.key));
}

export async function resolveAndLoadTargets(query: string): Promise<EvalTarget[]> {
  const all = await discoverTargets();
  const q = query.replace(/^\/+|\/+$/g, "");
  const matched =
    all.filter((t) => t.key === q).length > 0
      ? all.filter((t) => t.key === q)
      : all.filter((t) => t.plugin === q).length > 0
        ? all.filter((t) => t.plugin === q)
        : all.filter((t) => t.name === q || `${t.plugin}:${t.name}` === q);

  if (matched.length === 0) {
    throw new Error(
      `Unknown target "${query}". Available: ${all.map((t) => `${t.plugin}:${t.name}`).join(", ") || "(none)"}`,
    );
  }

  const targets: EvalTarget[] = [];
  for (const t of matched) {
    if (!(await exists(t.sourcePath))) {
      throw new Error(`Mirrored plugin source not found: ${t.sourcePath}`);
    }
    const cases = await readJsonl<CaseRecord>(t.casesPath);
    const seen = new Set<string>();
    for (const c of cases) {
      if (!c.id || !c.prompt || typeof c.expectActivated !== "boolean") {
        throw new Error(`Invalid case in ${t.casesPath}: ${JSON.stringify(c)}`);
      }
      if (seen.has(c.id)) throw new Error(`Duplicate case id "${c.id}" in ${t.casesPath}`);
      seen.add(c.id);
      if (c.fixture && !(await exists(path.join(t.fixturesDir, c.fixture)))) {
        throw new Error(`Case "${c.id}" references missing fixture "${c.fixture}"`);
      }
    }
    targets.push({ ...t, cases });
  }
  return targets;
}

export async function listExperimentDirs(resultsDir: string): Promise<string[]> {
  if (!(await exists(resultsDir))) return [];
  const entries = await readdir(resultsDir, { withFileTypes: true });
  const dirs: string[] = [];
  for (const e of entries) {
    if (e.isDirectory() && (await exists(path.join(resultsDir, e.name, "experiment.json")))) {
      dirs.push(e.name);
    }
  }
  return dirs.sort();
}

export async function computeJudgeBundleHash(target: EvalTarget): Promise<string> {
  const paths = [target.judgePath, target.casesPath];
  if (await exists(target.fixturesDir)) paths.push(target.fixturesDir);
  return hashPaths(paths);
}
