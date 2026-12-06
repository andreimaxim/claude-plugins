import {
  query,
  type Options,
  type PermissionMode,
  type SdkPluginConfig,
  type SDKSystemMessage,
} from "@anthropic-ai/claude-agent-sdk";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { REPO_ROOT } from "./fs.ts";
import { stagePlugins, type PluginLoadMode } from "./plugins.ts";
import * as Session from "./session.ts";
import { isolatedGitEnv } from "./workspace.ts";

export interface SessionRunOptions {
  prompt: string;
  cwd: string;
  plugins?: PluginLoadMode;
  systemPrompt?: Options["systemPrompt"];
  model?: string;
  permissionMode?: PermissionMode;
  tools?: Options["tools"];
  allowedTools?: string[];
  skills?: Options["skills"];
  maxBudgetUsd?: number;
  maxTurns?: number;
  agent?: string;
  stopAfterSkill?: boolean;
  timeoutMs?: number;
  jsonSchema?: Record<string, unknown>;
  maxRetries?: number;
}

let cachedSdkVersion: string | null = null;

export async function getSdkVersion(): Promise<string> {
  if (cachedSdkVersion !== null) return cachedSdkVersion;
  try {
    const pkgPath = path.join(REPO_ROOT, "node_modules", "@anthropic-ai", "claude-agent-sdk", "package.json");
    const pkg = JSON.parse(await readFile(pkgPath, "utf8")) as { version?: string };
    cachedSdkVersion = pkg.version ?? "unknown";
  } catch {
    cachedSdkVersion = "unknown";
  }
  return cachedSdkVersion;
}

function isTransientError(errors: string[]): boolean {
  const joined = errors.join(" ").toLowerCase();
  return /rate.?limit|overloaded|429|529|503|timeout|timed out|econnreset|etimedout|socket hang up/.test(
    joined,
  );
}

async function runSingleTurn(
  options: SessionRunOptions,
  plugins: SdkPluginConfig[],
): Promise<Session.Session> {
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
    maxBudgetUsd: options.maxBudgetUsd ?? 1.0,
    ...(options.maxTurns !== undefined ? { maxTurns: options.maxTurns } : {}),
    ...(options.agent ? { agent: options.agent } : {}),
    plugins,
    abortController,
    env: isolatedGitEnv(),
    ...(options.systemPrompt !== undefined ? { systemPrompt: options.systemPrompt } : {}),
    ...(model ? { model } : {}),
    ...(options.tools !== undefined ? { tools: options.tools } : {}),
    ...(options.allowedTools ? { allowedTools: options.allowedTools } : {}),
    ...(options.skills !== undefined ? { skills: options.skills } : {}),
    ...(options.jsonSchema
      ? { outputFormat: { type: "json_schema", schema: options.jsonSchema } }
      : {}),
  };

  let init: SDKSystemMessage | undefined;
  let stoppedEarly = false;
  const turn: Session.Turn = { prompt: options.prompt, messages: [] };

  try {
    for await (const msg of query({ prompt: options.prompt, options: sdkOptions })) {
      if (msg.type === "system" && msg.subtype === "init") {
        init = msg;
      } else if (msg.type === "assistant") {
        turn.messages.push(msg);
        if (
          options.stopAfterSkill &&
          msg.message.content.some((b) => b.type === "tool_use" && b.name === "Skill")
        ) {
          stoppedEarly = true;
          abortController.abort();
          break;
        }
      } else if (msg.type === "user") {
        turn.messages.push(Session.compactUserMessage(msg));
      } else if (msg.type === "result") {
        turn.result = msg;
      }
    }
  } catch (err) {
    if (!stoppedEarly) {
      turn.error = err instanceof Error ? err.message : String(err);
    }
  } finally {
    clearTimeout(timer);
  }

  if (
    options.jsonSchema &&
    turn.result?.subtype === "success" &&
    !turn.result.is_error &&
    turn.result.structured_output === undefined &&
    turn.result.result.trim()
  ) {
    try {
      turn.result.structured_output = JSON.parse(turn.result.result);
    } catch (err) {
      turn.error = `Failed to parse structured output JSON: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return { init, turns: [turn] };
}

export async function runSession(options: SessionRunOptions): Promise<Session.Session> {
  const maxRetries = options.maxRetries ?? 1;
  const { plugins, cleanup } = await stagePlugins(options.plugins ?? "none");
  try {
    let last: Session.Session | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const session = await runSingleTurn(options, plugins);
      last = session;
      if (
        !Session.isSessionError(session) ||
        !isTransientError(Session.sessionErrors(session)) ||
        attempt === maxRetries
      ) {
        return session;
      }
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
    return last!;
  } finally {
    await cleanup();
  }
}
