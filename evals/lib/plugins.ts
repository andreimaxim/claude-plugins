import type { SdkPluginConfig } from "@anthropic-ai/claude-agent-sdk";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PLUGINS_DIR } from "./fs.ts";

export interface PluginExclusion {
  plugin: string;
  kind: "skills" | "agents";
  name: string;
}

export type PluginLoadMode = "all" | "none" | { exclude: PluginExclusion };

async function listPluginNames(): Promise<string[]> {
  const entries = await readdir(PLUGINS_DIR, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

export async function stagePlugins(
  mode: PluginLoadMode,
): Promise<{ plugins: SdkPluginConfig[]; cleanup: () => Promise<void> }> {
  if (mode === "none") {
    return { plugins: [], cleanup: async () => {} };
  }

  const names = await listPluginNames();
  if (mode === "all") {
    return {
      plugins: names.map((name) => ({ type: "local", path: path.join(PLUGINS_DIR, name) })),
      cleanup: async () => {},
    };
  }

  const { plugin, kind, name } = mode.exclude;
  const stageDir = await mkdtemp(path.join(tmpdir(), "claude-plugin-loo-"));
  const stagedPluginDir = path.join(stageDir, plugin);
  await cp(path.join(PLUGINS_DIR, plugin), stagedPluginDir, { recursive: true });

  const targetToRemove =
    kind === "skills"
      ? path.join(stagedPluginDir, "skills", name)
      : path.join(stagedPluginDir, "agents", `${name}.md`);
  await rm(targetToRemove, { recursive: true, force: true });

  const plugins: SdkPluginConfig[] = names.map((p) => ({
    type: "local",
    path: p === plugin ? stagedPluginDir : path.join(PLUGINS_DIR, p),
  }));

  return {
    plugins,
    cleanup: async () => {
      await rm(stageDir, { recursive: true, force: true });
    },
  };
}
