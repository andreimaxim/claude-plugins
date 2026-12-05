import {
  query,
  type Options,
  type PermissionMode,
  type SdkPluginConfig,
} from "@anthropic-ai/claude-agent-sdk";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(__dirname, "..", "..");
export const PLUGINS_DIR = path.join(REPO_ROOT, "plugins");
export const EVALS_DIR = path.join(REPO_ROOT, "evals");

export interface ToolCall {
  name: string;
  input: Record<string, unknown>;
}

export interface AgentRunOptions {
  prompt: string;
  cwd: string;
  plugins?: boolean;
  model?: string;
  permissionMode?: PermissionMode;
  tools?: string[];
  allowedTools?: string[];
  maxBudgetUsd?: number;
  timeoutMs?: number;
  jsonSchema?: Record<string, unknown>;
}

export interface AgentRunResult {
  isError: boolean;
  model: string;
  invokedSkills: string[];
  toolCalls: ToolCall[];
  output: string;
  structuredOutput: unknown;
  costUsd: number;
  durationMs: number;
  errors: string[];
}

let cachedPlugins: SdkPluginConfig[] | null = null;

async function getLocalPlugins(): Promise<SdkPluginConfig[]> {
  if (cachedPlugins) return cachedPlugins;
  const entries = await readdir(PLUGINS_DIR, { withFileTypes: true });
  cachedPlugins = entries
    .filter((e) => e.isDirectory() && !e.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((e) => ({ type: "local", path: path.join(PLUGINS_DIR, e.name) }));
  return cachedPlugins;
}

export async function runAgent(options: AgentRunOptions): Promise<AgentRunResult> {
  const plugins = options.plugins ? await getLocalPlugins() : [];
  const model = options.model ?? process.env.EVAL_MODEL;
  const timeoutMs = options.timeoutMs ?? 180_000;

  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), timeoutMs);

  const sdkOptions: Options = {
    cwd: options.cwd,
    pathToClaudeCodeExecutable: "claude",
    persistSession: false,
    strictMcpConfig: true,
    settingSources: [],
    permissionMode: options.permissionMode ?? "dontAsk",
    maxBudgetUsd: options.maxBudgetUsd ?? 0.5,
    plugins,
    abortController,
    ...(model ? { model } : {}),
    ...(options.tools !== undefined ? { tools: options.tools } : {}),
    ...(options.allowedTools ? { allowedTools: options.allowedTools } : {}),
    ...(options.jsonSchema
      ? { outputFormat: { type: "json_schema", schema: options.jsonSchema } }
      : {}),
  };

  let resolvedModel = model ?? "";
  const invokedSkills: string[] = [];
  const toolCalls: ToolCall[] = [];
  const assistantTexts: string[] = [];
  let finalResult = "";
  let structuredOutput: unknown = undefined;
  let isError = false;
  let costUsd = 0;
  let durationMs = 0;
  const errors: string[] = [];

  try {
    for await (const msg of query({ prompt: options.prompt, options: sdkOptions })) {
      if (msg.type === "system" && msg.subtype === "init") {
        resolvedModel = msg.model ?? resolvedModel;
      } else if (msg.type === "assistant") {
        for (const block of msg.message.content) {
          if (block.type === "text" && block.text) {
            assistantTexts.push(block.text);
          } else if (block.type === "tool_use") {
            const input = (block.input ?? {}) as Record<string, unknown>;
            toolCalls.push({ name: block.name, input });
            if (block.name === "Skill" && typeof input.skill === "string") {
              invokedSkills.push(input.skill);
            }
          }
        }
      } else if (msg.type === "result") {
        isError = msg.is_error;
        costUsd = msg.total_cost_usd;
        durationMs = msg.duration_ms;
        if (msg.subtype === "success") {
          finalResult = msg.result;
          structuredOutput = msg.structured_output;
        } else if ("errors" in msg && Array.isArray(msg.errors)) {
          errors.push(...msg.errors);
        }
      }
    }
  } finally {
    clearTimeout(timer);
  }

  const output = finalResult || assistantTexts.join("\n");
  if (options.jsonSchema && structuredOutput === undefined && !isError && output.trim()) {
    structuredOutput = JSON.parse(output);
  }

  return {
    isError,
    model: resolvedModel,
    invokedSkills,
    toolCalls,
    output,
    structuredOutput,
    costUsd,
    durationMs,
    errors,
  };
}

async function listFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)))
    .sort();
}

async function snapshotFiles(root: string): Promise<Map<string, string>> {
  const files = await listFiles(root);
  const map = new Map<string, string>();
  for (const rel of files) {
    map.set(rel, await readFile(path.join(root, rel), "utf8"));
  }
  return map;
}

function buildWorkspaceDiff(before: Map<string, string>, after: Map<string, string>): {
  changedFiles: string[];
  diff: string;
} {
  const all = [...new Set([...before.keys(), ...after.keys()])].sort();
  const changedFiles: string[] = [];
  const chunks: string[] = [];

  for (const rel of all) {
    const prev = before.get(rel);
    const next = after.get(rel);
    if (prev === next) continue;
    changedFiles.push(rel);
    if (prev === undefined) {
      chunks.push(`+++ ${rel} (added)\n${next}`);
    } else if (next === undefined) {
      chunks.push(`--- ${rel} (deleted)`);
    } else {
      chunks.push(`--- a/${rel}\n${prev.trimEnd()}\n+++ b/${rel}\n${next.trimEnd()}`);
    }
  }

  return { changedFiles, diff: chunks.join("\n\n") };
}

export async function runInWorkspace<T>(
  fixtureDir: string | undefined,
  fn: (cwd: string) => Promise<T>,
): Promise<{ value: T; changedFiles: string[]; workspaceDiff: string }> {
  const dir = await mkdtemp(path.join(tmpdir(), "claude-plugin-eval-"));
  try {
    if (fixtureDir) {
      await cp(fixtureDir, dir, { recursive: true });
    }
    const before = await snapshotFiles(dir);
    const value = await fn(dir);
    const after = await snapshotFiles(dir);
    const { changedFiles, diff } = buildWorkspaceDiff(before, after);
    return { value, changedFiles, workspaceDiff: diff };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function formatNumberedFixtures(fixtureDir: string): Promise<string> {
  const files = await listFiles(fixtureDir);
  const sections: string[] = [];
  for (const rel of files) {
    const content = await readFile(path.join(fixtureDir, rel), "utf8");
    const numbered = content
      .trimEnd()
      .split("\n")
      .map((line, idx) => `${String(idx + 1).padStart(3, " ")}: ${line}`)
      .join("\n");
    sections.push(`### ${rel}\n\`\`\`\n${numbered}\n\`\`\``);
  }
  return sections.join("\n\n");
}

export async function hashPaths(pathsToHash: string[]): Promise<string> {
  const hash = createHash("sha256");
  for (const p of [...pathsToHash].sort()) {
    const info = await stat(p);
    if (info.isFile()) {
      hash.update(p).update("\0").update(await readFile(p)).update("\0");
    } else if (info.isDirectory()) {
      for (const rel of await listFiles(p)) {
        if (rel.split(path.sep).includes("results")) continue;
        hash.update(rel).update("\0").update(await readFile(path.join(p, rel))).update("\0");
      }
    }
  }
  return hash.digest("hex").slice(0, 12);
}

export async function readJsonl<T>(filePath: string): Promise<T[]> {
  const raw = await readFile(filePath, "utf8");
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as T);
}

export async function writeJsonl(filePath: string, records: unknown[]): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const body = records.map((r) => JSON.stringify(r)).join("\n") + (records.length ? "\n" : "");
  await writeFile(filePath, body, "utf8");
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export async function mapConcurrent<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}
