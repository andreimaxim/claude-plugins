import { readdir } from "node:fs/promises";
import path from "node:path";
import { EVALS_DIR, exists, hashPaths, PLUGINS_DIR, readJsonl } from "./fs.ts";

export interface EvalCase {
  id: string;
  category: string;
  prompt: string;
  fixture?: string;
  setupCommand?: string;
  maxBudgetUsd?: number;
  timeoutMs?: number;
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
  sourceDir: string;
  targetDir: string;
  resultsDir: string;
  casesPath: string;
  judgePath: string;
  fixturesDir: string;
  cases: EvalCase[];
}

export async function discoverTargets(): Promise<Omit<EvalTarget, "cases">[]> {
  const found: Omit<EvalTarget, "cases">[] = [];
  for (const pluginEntry of await readdir(EVALS_DIR, { withFileTypes: true })) {
    if (
      !pluginEntry.isDirectory() ||
      ["lib", "node_modules", "routing"].includes(pluginEntry.name) ||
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
        const sourceDir =
          kind === "skills"
            ? path.join(PLUGINS_DIR, plugin, "skills", item.name)
            : path.join(PLUGINS_DIR, plugin, "agents");
        const sourcePath =
          kind === "skills"
            ? path.join(sourceDir, "SKILL.md")
            : path.join(sourceDir, `${item.name}.md`);
        found.push({
          plugin,
          kind,
          name: item.name,
          key: `${plugin}/${kind}/${item.name}`,
          sourcePath,
          sourceDir,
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
    const cases = await readJsonl<EvalCase>(t.casesPath);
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

export async function computeDatasetHash(casesPath: string, fixturesDir?: string): Promise<string> {
  const paths = [casesPath];
  if (fixturesDir && (await exists(fixturesDir))) paths.push(fixturesDir);
  return hashPaths(paths, { rootDir: path.dirname(casesPath) });
}

export async function computeJudgeHash(
  target: EvalTarget,
  judgeModel = process.env.EVAL_JUDGE_MODEL ?? "sonnet",
): Promise<string> {
  return hashPaths([target.judgePath], {
    rootDir: target.targetDir,
    extra: [`judgeModel:${judgeModel}`, "judgePromptVersion:v4"],
  });
}
