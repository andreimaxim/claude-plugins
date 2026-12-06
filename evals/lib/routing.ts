import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getSdkVersion, runSession } from "./claude.ts";
import { EVALS_DIR, exists, mapConcurrent, readJsonl } from "./fs.ts";
import * as Session from "./session.ts";
import { discoverTargets } from "./targets.ts";
import { runInWorkspace } from "./workspace.ts";

export interface RoutingCase {
  id: string;
  category: string;
  prompt: string;
  fixture?: string;
  /** Expected skill key ("plugin:skill"), "none", or an array of acceptable skill keys (any match passes). */
  expected: string | string[];
  /** Optional skills that must NOT fire even if an expected skill also fires. */
  forbidden?: string[];
}

export interface RoutingTrialResult {
  caseId: string;
  category: string;
  trial: number;
  expected: string[];
  forbidden: string[];
  invoked: string[];
  pass: boolean;
  reason: string;
  durationMs: number;
  costUsd: number;
  error?: string;
}

export interface RoutingRunOptions {
  trials: number;
  caseFilter?: string;
  label?: string;
  concurrency: number;
}

export function normalizeSkillName(name: string): string {
  return name.trim().replace(/^\//, "");
}

export function evaluateRoutingOutcome(
  expectedRaw: string | string[],
  invokedRaw: string[],
  forbiddenRaw: string[] = [],
): { pass: boolean; reason: string; expected: string[]; invoked: string[] } {
  const expected = (Array.isArray(expectedRaw) ? expectedRaw : [expectedRaw]).map(normalizeSkillName);
  const invoked = [...new Set(invokedRaw.map(normalizeSkillName))];
  const forbidden = forbiddenRaw.map(normalizeSkillName);

  const hitForbidden = invoked.filter((s) => forbidden.includes(s));
  if (hitForbidden.length > 0) {
    return {
      pass: false,
      reason: `invoked forbidden skill(s): ${hitForbidden.join(", ")}`,
      expected,
      invoked,
    };
  }

  const expectsNone = expected.length === 1 && expected[0] === "none";
  if (expectsNone) {
    if (invoked.length === 0) {
      return { pass: true, reason: "no skill invoked", expected, invoked };
    }
    return {
      pass: false,
      reason: `expected none, invoked: ${invoked.join(", ")}`,
      expected,
      invoked,
    };
  }

  const matched = invoked.filter((s) => expected.includes(s));
  const unexpected = invoked.filter((s) => !expected.includes(s));
  if (matched.length > 0 && unexpected.length === 0) {
    return {
      pass: true,
      reason: `matched ${matched.join(", ")}`,
      expected,
      invoked,
    };
  }
  if (matched.length > 0 && unexpected.length > 0) {
    return {
      pass: false,
      reason: `matched ${matched.join(", ")} but also invoked unexpected ${unexpected.join(", ")}`,
      expected,
      invoked,
    };
  }
  return {
    pass: false,
    reason: `expected ${expected.join(" | ")}, invoked ${invoked.join(", ") || "none"}`,
    expected,
    invoked,
  };
}

export function renderRoutingSummary(opts: {
  runId: string;
  model: string;
  sdkVersion: string;
  trials: number;
  allSkills: string[];
  results: RoutingTrialResult[];
}): string {
  const { runId, model, sdkVersion, trials, allSkills, results } = opts;
  const total = results.length;
  const passed = results.filter((r) => r.pass).length;
  const errors = results.filter((r) => Boolean(r.error)).length;
  const totalCost = results.reduce((sum, r) => sum + r.costUsd, 0);

  const shortName = (key: string): string => {
    if (key === "none" || key === "multi" || key === "other") return key;
    const parts = key.split(":");
    return parts.length === 2 ? parts[1] : key;
  };

  // Columns: each discovered skill + none + multi
  const cols = [...allSkills, "none", "multi"];
  // Rows: each discovered skill + any multi-choice expected labels + none
  const rowLabels = [...allSkills];
  for (const r of results) {
    const label = r.expected.length === 1 ? r.expected[0] : r.expected.join(" | ");
    if (label !== "none" && !rowLabels.includes(label)) {
      rowLabels.push(label);
    }
  }
  rowLabels.push("none");

  const matrix = new Map<string, Map<string, number>>();
  for (const row of rowLabels) {
    matrix.set(row, new Map(cols.map((c) => [c, 0])));
  }

  for (const r of results) {
    const rowLabel = r.expected.length === 1 ? r.expected[0] : r.expected.join(" | ");
    const rowMap = matrix.get(rowLabel);
    if (!rowMap) continue;
    let colLabel: string;
    if (r.invoked.length === 0) colLabel = "none";
    else if (r.invoked.length > 1) colLabel = "multi";
    else if (cols.includes(r.invoked[0])) colLabel = r.invoked[0];
    else {
      if (!cols.includes("other")) cols.push("other");
      colLabel = "other";
    }
    rowMap.set(colLabel, (rowMap.get(colLabel) ?? 0) + 1);
  }

  const lines: string[] = [
    `# Global Cross-Plugin Routing Eval — ${runId}`,
    "",
    `- **Model:** ${model} | **SDK:** ${sdkVersion} | **Trials:** k=${trials}`,
    `- **Accuracy:** **${total ? Math.round((passed / total) * 100) : 0}% (${passed}/${total})** | **Infra errors:** ${errors} | **Cost:** $${totalCost.toFixed(2)}`,
    "",
    "## Confusion Matrix (Expected \\ Invoked)",
    "",
    `| Expected \\ Invoked | ${cols.map(shortName).join(" | ")} | Pass |`,
    `|---|${cols.map(() => "---:").join("|")}|---:|`,
  ];

  for (const rowLabel of rowLabels) {
    const rowResults = results.filter((r) => {
      const label = r.expected.length === 1 ? r.expected[0] : r.expected.join(" | ");
      return label === rowLabel;
    });
    if (rowResults.length === 0) continue;
    const rowMap = matrix.get(rowLabel)!;
    const rowPassed = rowResults.filter((r) => r.pass).length;
    const cells = cols.map((c) => {
      const n = rowMap.get(c) ?? 0;
      return n === 0 ? "·" : String(n);
    });
    const displayRow =
      rowLabel.includes(" | ")
        ? rowLabel.split(" | ").map(shortName).join(" / ")
        : shortName(rowLabel);
    lines.push(`| ${displayRow} | ${cells.join(" | ")} | ${rowPassed}/${rowResults.length} |`);
  }

  // Per-skill precision / false-positive summary
  lines.push("", "## Per-Skill Recall & False Positives", "");
  lines.push("| Skill | Recall (expected) | Unexpected FP |");
  lines.push("|---|---:|---:|");
  for (const skill of allSkills) {
    const expRows = results.filter((r) => r.expected.length === 1 && r.expected[0] === skill);
    const hits = expRows.filter((r) => r.invoked.includes(skill)).length;
    const fps = results.filter(
      (r) => !r.expected.includes(skill) && r.invoked.includes(skill),
    ).length;
    lines.push(`| ${skill} | ${hits}/${expRows.length} | ${fps} |`);
  }

  const failures = results.filter((r) => !r.pass);
  lines.push("", `## Misroutes (${failures.length})`, "");
  if (failures.length === 0) {
    lines.push("None — every trial routed cleanly.");
  } else {
    for (const f of failures) {
      lines.push(
        `- **${f.caseId}** [t${f.trial}] (${f.category}): ${f.reason}${f.error ? ` (error: ${f.error})` : ""}`,
      );
    }
  }

  lines.push("");
  return lines.join("\n");
}

export async function runRoutingEval(
  options: RoutingRunOptions,
): Promise<{ ok: boolean; infraErrors: number; summaryPath: string }> {
  const routingDir = path.join(EVALS_DIR, "routing");
  const casesPath = path.join(routingDir, "cases.jsonl");
  const fixturesDir = path.join(routingDir, "fixtures");
  const resultsRoot = path.join(routingDir, "results");

  let cases = await readJsonl<RoutingCase>(casesPath);
  if (options.caseFilter) {
    const needle = options.caseFilter.toLowerCase();
    cases = cases.filter(
      (c) => c.id.toLowerCase().includes(needle) || c.category.toLowerCase().includes(needle),
    );
  }
  if (cases.length === 0) {
    throw new Error(`No routing cases matched in ${casesPath}`);
  }

  const discovered = await discoverTargets();
  const allSkills = discovered
    .filter((t) => t.kind === "skills")
    .map((t) => `${t.plugin}:${t.name}`)
    .sort();

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "Z";
  const slug = options.label ? `-${options.label.replace(/[^a-zA-Z0-9_-]/g, "-")}` : "";
  const runId = `${stamp}${slug}`;
  const runDir = path.join(resultsRoot, runId);
  await mkdir(runDir, { recursive: true });

  const tasks = cases.flatMap((tc) =>
    Array.from({ length: options.trials }, (_, idx) => ({ tc, trial: idx + 1 })),
  );

  console.log(
    `\nRunning global cross-plugin routing eval (${tasks.length} trials across ${cases.length} cases, ${allSkills.length} skills loaded, concurrency=${options.concurrency})...`,
  );

  let detectedModel = process.env.EVAL_MODEL ?? "default";
  const sdkVersion = await getSdkVersion();

  const results = await mapConcurrent(tasks, options.concurrency, async ({ tc, trial }) => {
    const fixturePath = tc.fixture ? path.join(fixturesDir, tc.fixture) : undefined;
    const resolvedFixture = fixturePath && (await exists(fixturePath)) ? fixturePath : undefined;

    const start = Date.now();
    const { value: session } = await runInWorkspace(resolvedFixture, async (cwd) =>
      runSession({
        prompt: tc.prompt,
        cwd,
        plugins: "all",
        permissionMode: "dontAsk",
        allowedTools: ["Skill", "Read", "Glob", "Grep", "Bash"],
        maxBudgetUsd: 0.3,
        maxTurns: 3,
        stopAfterSkill: true,
        timeoutMs: 60_000,
      }),
    );
    const durationMs = Date.now() - start;

    if (session.init?.model) detectedModel = session.init.model;
    const invoked = Session.invokedSkills(session);
    const error = session.turns[0]?.error;
    const costUsd = session.turns[0]?.result?.total_cost_usd ?? 0;
    const verdict = evaluateRoutingOutcome(tc.expected, invoked, tc.forbidden);

    const mark = verdict.pass ? "✔" : "✖";
    console.log(
      `  [${mark}] ${tc.id} [t${trial}] (${(durationMs / 1000).toFixed(1)}s) expected=${verdict.expected.join("|")} invoked=${verdict.invoked.join(",") || "none"}`,
    );

    return {
      caseId: tc.id,
      category: tc.category,
      trial,
      expected: verdict.expected,
      forbidden: tc.forbidden ?? [],
      invoked: verdict.invoked,
      pass: !error && verdict.pass,
      reason: error ? `session error: ${error}` : verdict.reason,
      durationMs,
      costUsd,
      ...(error ? { error } : {}),
    } satisfies RoutingTrialResult;
  });

  const summary = renderRoutingSummary({
    runId,
    model: detectedModel,
    sdkVersion,
    trials: options.trials,
    allSkills,
    results,
  });

  const summaryPath = path.join(runDir, "summary.md");
  await writeFile(path.join(runDir, "results.json"), JSON.stringify(results, null, 2) + "\n");
  await writeFile(summaryPath, summary);

  console.log("\n" + summary);
  console.log(`Saved routing report → ${summaryPath}`);

  const infraErrors = results.filter((r) => Boolean(r.error)).length;
  const ok = results.every((r) => r.pass);
  return { ok, infraErrors, summaryPath };
}
