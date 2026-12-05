import { execFileSync, execSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  hashPaths,
  mapConcurrent,
  PLUGINS_DIR,
  runAgent,
  runInWorkspace,
  wordCount,
  writeJsonl,
} from "./claude.ts";
import {
  exists,
  listExperimentDirs,
  type EvalTarget,
  type ExperimentManifest,
  type RolloutRecord,
} from "./targets.ts";

const LABEL_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    slug: { type: "string" },
    note: { type: "string" },
  },
  required: ["slug", "note"],
  additionalProperties: false,
};

function sanitizeSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40)
      .replace(/-+$/, "") || "experiment"
  );
}

async function findPreviousTargetSnapshot(
  resultsDir: string,
): Promise<{ label: string; snapshotPath: string } | null> {
  const dirs = await listExperimentDirs(resultsDir);
  for (let i = dirs.length - 1; i >= 0; i--) {
    const expDir = path.join(resultsDir, dirs[i]);
    const snapshotPath = path.join(expDir, "target.md");
    if (await exists(snapshotPath)) {
      const manifest = JSON.parse(
        await readFile(path.join(expDir, "experiment.json"), "utf8"),
      ) as ExperimentManifest;
      return { label: manifest.label, snapshotPath };
    }
  }
  return null;
}

function diffFiles(prevPath: string, currPath: string): string {
  try {
    return execFileSync("diff", ["-u", prevPath, currPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch (err) {
    const stdout = (err as { stdout?: string | Buffer }).stdout;
    return stdout ? String(stdout).trim() : "";
  }
}

async function generateLabel(
  target: EvalTarget,
  mode: RolloutRecord["mode"],
  manualLabel?: string,
  manualNote?: string,
): Promise<{ slug: string; note: string }> {
  if (manualLabel) return { slug: sanitizeSlug(manualLabel), note: manualNote ?? "" };
  if (mode === "baseline") {
    return { slug: "baseline-no-skill", note: manualNote ?? "Baseline run with no plugins loaded." };
  }

  const prev = await findPreviousTargetSnapshot(target.resultsDir);
  const currentText = await readFile(target.sourcePath, "utf8");
  let promptContext: string;

  if (prev) {
    const prevText = await readFile(prev.snapshotPath, "utf8");
    if (prevText === currentText) {
      return {
        slug: sanitizeSlug(`${prev.label}-rerun`),
        note: manualNote ?? `Re-run of ${prev.label} with unchanged ${path.basename(target.sourcePath)}.`,
      };
    }
    const patch = diffFiles(prev.snapshotPath, target.sourcePath);
    promptContext = `Diff since previous experiment (${prev.label}):\n\n\`\`\`diff\n${patch.slice(0, 3500)}\n\`\`\``;
  } else {
    promptContext = `Initial experiment on ${target.key}:\n\n\`\`\`markdown\n${currentText.slice(0, 3500)}\n\`\`\``;
  }

  try {
    const res = await runAgent({
      prompt: `Generate a 2-4 word kebab-case slug and a 1-sentence note for an eval experiment on \`${target.key}\` (mode: ${mode}).\n\n${promptContext}`,
      cwd: tmpdir(),
      model: "haiku",
      tools: [],
      maxBudgetUsd: 0.02,
      timeoutMs: 30_000,
      jsonSchema: LABEL_SCHEMA,
    });
    if (!res.isError && res.structuredOutput && typeof res.structuredOutput === "object") {
      const parsed = res.structuredOutput as { slug?: string; note?: string };
      return {
        slug: sanitizeSlug(parsed.slug ?? mode),
        note: manualNote ?? (parsed.note?.trim() || ""),
      };
    }
  } catch {
    // Fallback below
  }
  return { slug: sanitizeSlug(mode), note: manualNote ?? "" };
}

export interface SampleOptions {
  mode: RolloutRecord["mode"];
  trials: number;
  caseFilter?: string;
  label?: string;
  note?: string;
  concurrency: number;
}

export async function runSample(target: EvalTarget, opts: SampleOptions): Promise<string> {
  const cases = opts.caseFilter
    ? target.cases.filter(
        (c) =>
          c.id.toLowerCase().includes(opts.caseFilter!.toLowerCase()) ||
          c.category.toLowerCase().includes(opts.caseFilter!.toLowerCase()),
      )
    : target.cases;
  if (cases.length === 0) throw new Error(`No cases matched "${opts.caseFilter}" in ${target.key}`);

  const { slug, note } = await generateLabel(target, opts.mode, opts.label, opts.note);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
  const expId = `${stamp}-${slug}`;
  const expDir = path.join(target.resultsDir, expId);
  await mkdir(expDir, { recursive: true });

  const workItems = cases.flatMap((tc) =>
    Array.from({ length: opts.trials }, (_, idx) => ({ tc, trial: idx + 1 })),
  );

  console.log(
    `\nSampling ${target.plugin}:${target.name} (${cases.length} cases × ${opts.trials} trial(s), mode=${opts.mode}, label=${slug})...`,
  );
  if (note) console.log(`  note: ${note}`);

  const rollouts = await mapConcurrent(workItems, opts.concurrency, async ({ tc, trial }) => {
    const prompt =
      opts.mode === "force-skill" && tc.expectActivated && target.kind === "skills"
        ? `/${target.plugin}:${target.name} ${tc.prompt}`
        : tc.prompt;
    const fixtureDir = tc.fixture ? path.join(target.fixturesDir, tc.fixture) : undefined;

    let verifyError: string | null = null;
    const { value: run, changedFiles, workspaceDiff } = await runInWorkspace(fixtureDir, async (cwd) => {
      const res = await runAgent({
        cwd,
        prompt,
        plugins: opts.mode !== "baseline",
        permissionMode: tc.allowEdits ? "acceptEdits" : "dontAsk",
        allowedTools: tc.allowedTools,
      });
      if (tc.verifyCommand) {
        try {
          execSync(tc.verifyCommand, { cwd, stdio: "pipe" });
        } catch (err) {
          verifyError = err instanceof Error ? err.message : String(err);
        }
      }
      return res;
    });

    const trialTag = opts.trials > 1 ? ` [t${trial}]` : "";
    console.log(
      `  [sample] ${tc.id}${trialTag} (${(run.durationMs / 1000).toFixed(1)}s, ${wordCount(run.output)}w, $${run.costUsd.toFixed(3)}, skills=${run.invokedSkills.join(",") || "none"})`,
    );

    return {
      id: tc.id,
      trial,
      category: tc.category,
      mode: opts.mode,
      prompt,
      model: run.model,
      invokedSkills: run.invokedSkills,
      toolCalls: run.toolCalls,
      changedFiles,
      workspaceDiff,
      verifyError,
      isError: run.isError,
      errors: run.errors,
      costUsd: run.costUsd,
      durationMs: run.durationMs,
      output: run.output,
    } satisfies RolloutRecord;
  });

  const manifest: ExperimentManifest = {
    id: expId,
    label: slug,
    note,
    target: target.key,
    mode: opts.mode,
    trials: opts.trials,
    pluginsHash: await hashPaths([PLUGINS_DIR]),
    datasetHash: await hashPaths(
      (await exists(target.fixturesDir)) ? [target.casesPath, target.fixturesDir] : [target.casesPath],
    ),
    model: rollouts[0]?.model || process.env.EVAL_MODEL || "default",
  };

  if (opts.mode !== "baseline") {
    await cp(target.sourcePath, path.join(expDir, "target.md"));
  }
  await writeFile(path.join(expDir, "experiment.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  await writeJsonl(path.join(expDir, "rollouts.jsonl"), rollouts);
  console.log(`Saved rollouts → ${expDir}`);
  return expDir;
}
