import { execSync } from "node:child_process";
import path from "node:path";
import { wordCount } from "./checks.ts";
import { getSdkVersion, runSession } from "./claude.ts";
import { mapConcurrent } from "./fs.ts";
import { generateRunLabel } from "./label.ts";
import type { PluginLoadMode } from "./plugins.ts";
import {
  RunStore,
  sampleKey,
  type BaselineScope,
  type Run,
  type Sample,
  type SampleMode,
} from "./run-store.ts";
import * as Session from "./session.ts";
import type { EvalCase, EvalTarget } from "./targets.ts";
import { isolatedGitEnv, runInWorkspace } from "./workspace.ts";

const SUBJECT_PERMISSION_MODE = "auto" as const;
const SUBJECT_MAX_BUDGET_USD = 1.0;

function resolvePluginMode(
  target: EvalTarget,
  mode: SampleMode,
  baselineScope: BaselineScope,
): PluginLoadMode {
  if (mode !== "baseline") return "all";
  if (baselineScope === "no-plugins") return "none";
  return { exclude: { plugin: target.plugin, kind: target.kind, name: target.name } };
}

export interface SampleOptions {
  mode: SampleMode;
  baselineScope?: BaselineScope;
  trials: number;
  caseFilter?: string;
  label?: string;
  note?: string;
  resume?: string;
  concurrency: number;
}

export async function runSample(target: EvalTarget, opts: SampleOptions): Promise<string> {
  const store = new RunStore(target.resultsDir);
  let run: Run;
  let cases: EvalCase[];
  let fixturesDir: string;
  let existingSamples: Sample[] = [];

  if (opts.resume) {
    run = await store.find(opts.resume);
    const savedPerm = run.permissionMode ?? "dontAsk";
    if (savedPerm !== SUBJECT_PERMISSION_MODE) {
      throw new Error(
        `Cannot resume run "${run.id}" (permissionMode=${savedPerm}) under permissionMode=${SUBJECT_PERMISSION_MODE}`,
      );
    }
    existingSamples = await store.loadSamples(run.id);
    const inputs = await store.resolveInputs(run.id, target);
    const idSet = new Set(run.caseIds);
    cases = inputs.cases.filter((c) => idSet.has(c.id));
    fixturesDir = inputs.fixturesDir;
  } else {
    cases = opts.caseFilter
      ? target.cases.filter(
          (c) =>
            c.id.toLowerCase().includes(opts.caseFilter!.toLowerCase()) ||
            c.category.toLowerCase().includes(opts.caseFilter!.toLowerCase()),
        )
      : target.cases;
    if (cases.length === 0) throw new Error(`No cases matched "${opts.caseFilter}" in ${target.key}`);

    const baselineScope = opts.baselineScope ?? "leave-one-out";
    const { slug, note } = await generateRunLabel(
      target,
      store,
      opts.mode,
      baselineScope,
      opts.label,
      opts.note,
    );

    run = await store.create(target, {
      label: slug,
      note,
      mode: opts.mode,
      baselineScope: opts.mode === "baseline" ? baselineScope : undefined,
      trials: opts.trials,
      caseIds: cases.map((c) => c.id),
      sdkVersion: await getSdkVersion(),
      model: process.env.EVAL_MODEL || "default",
      permissionMode: SUBJECT_PERMISSION_MODE,
      maxBudgetUsd: SUBJECT_MAX_BUDGET_USD,
    });
    const inputs = await store.resolveInputs(run.id, target);
    fixturesDir = inputs.fixturesDir;
  }

  const baselineScope = run.baselineScope ?? "leave-one-out";
  const pluginMode = resolvePluginMode(target, run.mode, baselineScope);
  const completedKeys = new Set(existingSamples.map((s) => sampleKey(s.caseId, s.trial)));
  const allWorkItems = cases.flatMap((tc) =>
    Array.from({ length: run.trials }, (_, idx) => ({ tc, trial: idx + 1 })),
  );
  const pendingItems = allWorkItems.filter((w) => !completedKeys.has(sampleKey(w.tc.id, w.trial)));

  console.log(
    `\nSampling ${target.plugin}:${target.name} (${pendingItems.length}/${allWorkItems.length} samples, mode=${run.mode}${run.mode === "baseline" ? `/${baselineScope}` : ""}, label=${run.label})...`,
  );
  if (run.note) console.log(`  note: ${run.note}`);

  const newSamples = await mapConcurrent(pendingItems, opts.concurrency, async ({ tc, trial }) => {
    const prompt =
      run.mode === "force-skill" && tc.expectActivated && target.kind === "skills"
        ? `/${target.plugin}:${target.name} ${tc.prompt}`
        : tc.prompt;
    const fixtureDir = tc.fixture ? path.join(fixturesDir, tc.fixture) : undefined;

    let verifyError: string | null = null;
    let sample: Sample;

    try {
      const { value: session, workspace } = await runInWorkspace(
        fixtureDir,
        async (cwd) => {
          const forceAgent =
            run.mode === "force-skill" && tc.expectActivated && target.kind === "agents"
              ? `${target.plugin}:${target.name}`
              : undefined;
          const sess = await runSession({
            cwd,
            prompt,
            plugins: pluginMode,
            ...(forceAgent ? { agent: forceAgent } : { systemPrompt: { type: "preset", preset: "claude_code" } }),
            tools: { type: "preset", preset: "claude_code" },
            permissionMode: SUBJECT_PERMISSION_MODE,
            maxBudgetUsd: tc.maxBudgetUsd ?? SUBJECT_MAX_BUDGET_USD,
            ...(tc.timeoutMs !== undefined ? { timeoutMs: tc.timeoutMs } : {}),
            ...(tc.allowedTools ? { allowedTools: tc.allowedTools } : {}),
            ...(pluginMode !== "none" ? { skills: "all" as const } : {}),
          });
          if (tc.verifyCommand) {
            try {
              execSync(tc.verifyCommand, {
                cwd,
                stdio: "pipe",
                timeout: 30_000,
                env: isolatedGitEnv(),
              });
            } catch (err) {
              verifyError = err instanceof Error ? err.message : String(err);
            }
          }
          return sess;
        },
        { setupCommand: tc.setupCommand },
      );
      sample = { caseId: tc.id, trial, category: tc.category, mode: run.mode, session, workspace, verifyError };
    } catch (err) {
      sample = {
        caseId: tc.id,
        trial,
        category: tc.category,
        mode: run.mode,
        session: {
          turns: [{ prompt, messages: [], error: err instanceof Error ? err.message : String(err) }],
        },
        workspace: { changedFiles: [], diff: "" },
        verifyError: null,
      };
    }

    await store.appendSample(run.id, sample);

    const trialTag = run.trials > 1 ? ` [t${trial}]` : "";
    const errTag = Session.isSessionError(sample.session) ? " [ERR]" : "";
    const denials = Session.permissionDenials(sample.session);
    const denyTag = denials.length ? ` [denied:${denials.length}]` : "";
    const skills = Session.invokedSkills(sample.session);
    console.log(
      `  [sample] ${tc.id}${trialTag}${errTag}${denyTag} (${(Session.totalDurationMs(sample.session) / 1000).toFixed(1)}s, ${wordCount(Session.finalText(sample.session))}w, $${Session.totalCostUsd(sample.session).toFixed(3)}, skills=${skills.join(",") || "none"})`,
    );
    return sample;
  });

  const caseOrder = new Map(cases.map((c, idx) => [c.id, idx]));
  const combined = [...existingSamples, ...newSamples].sort((a, b) => {
    const ca = caseOrder.get(a.caseId) ?? Number.MAX_SAFE_INTEGER;
    const cb = caseOrder.get(b.caseId) ?? Number.MAX_SAFE_INTEGER;
    return ca !== cb ? ca - cb : a.trial - b.trial;
  });
  await store.writeSamples(run.id, combined);

  const sampleWithInit = combined.find((s) => Boolean(s.session.init)) ?? combined[0];
  if (sampleWithInit) {
    const model = Session.resolvedModel(sampleWithInit.session);
    const cli = Session.claudeCodeVersion(sampleWithInit.session);
    const plugins = Session.loadedPlugins(sampleWithInit.session);
    if (model) run.model = model;
    if (cli) run.claudeCodeVersion = cli;
    if (plugins.length > 0 || run.baselineScope === "no-plugins") run.loadedPlugins = plugins;
  }
  run.status = "complete";
  await store.saveMeta(run);

  console.log(`Saved samples → ${store.runDir(run.id)}`);
  return run.id;
}
