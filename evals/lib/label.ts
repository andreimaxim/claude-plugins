import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { runSession } from "./claude.ts";
import type { BaselineScope, RunStore, SampleMode } from "./run-store.ts";
import * as Session from "./session.ts";
import type { EvalTarget } from "./targets.ts";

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
      .replace(/-+$/, "") || "run"
  );
}

function diffPaths(prevPath: string, currPath: string, recursive = false): string {
  const args = recursive ? ["-ru", prevPath, currPath] : ["-u", prevPath, currPath];
  try {
    return execFileSync("diff", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch (err) {
    const stdout = (err as { stdout?: string | Buffer }).stdout;
    return stdout ? String(stdout).trim() : "";
  }
}

export async function generateRunLabel(
  target: EvalTarget,
  store: RunStore,
  mode: SampleMode,
  baselineScope: BaselineScope,
  manualLabel?: string,
  manualNote?: string,
): Promise<{ slug: string; note: string }> {
  if (manualLabel) return { slug: sanitizeSlug(manualLabel), note: manualNote ?? "" };
  if (mode === "baseline") {
    if (baselineScope === "no-plugins") {
      return {
        slug: "baseline-no-plugins",
        note: manualNote ?? "Baseline run with no plugins loaded.",
      };
    }
    return {
      slug: sanitizeSlug(`baseline-without-${target.name}`),
      note: manualNote ?? `Leave-one-out baseline (all plugins except ${target.plugin}:${target.name}).`,
    };
  }

  const prev = await store.previousTargetSnapshot();
  const currentText = await readFile(target.sourcePath, "utf8");
  let promptContext: string;

  if (prev) {
    const patch =
      target.kind === "skills" && prev.snapshotDir
        ? diffPaths(prev.snapshotDir, target.sourceDir, true)
        : diffPaths(prev.snapshotPath, target.sourcePath, false);
    if (!patch) {
      return {
        slug: sanitizeSlug(`${prev.label}-rerun`),
        note: manualNote ?? `Re-run of ${prev.label} with unchanged ${target.name}.`,
      };
    }
    promptContext = `Diff since previous run (${prev.label}):\n\n\`\`\`diff\n${patch.slice(0, 3500)}\n\`\`\``;
  } else {
    promptContext = `Initial run on ${target.key}:\n\n\`\`\`markdown\n${currentText.slice(0, 3500)}\n\`\`\``;
  }

  try {
    const session = await runSession({
      prompt: `Generate a 2-4 word kebab-case slug and a 1-sentence note for an eval run on \`${target.key}\` (mode: ${mode}).\n\n${promptContext}`,
      cwd: tmpdir(),
      plugins: "none",
      model: "haiku",
      tools: [],
      maxBudgetUsd: 0.02,
      timeoutMs: 30_000,
      jsonSchema: LABEL_SCHEMA,
    });
    const out = Session.structuredOutput(session);
    if (!Session.isSessionError(session) && out && typeof out === "object") {
      const parsed = out as { slug?: string; note?: string };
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
