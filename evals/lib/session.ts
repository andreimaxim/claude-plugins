import type {
  SDKAssistantMessage,
  SDKPermissionDenial,
  SDKResultMessage,
  SDKSystemMessage,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";

const TOOL_RESULT_MAX_CHARS = 2_000;

export type SessionMessage = SDKAssistantMessage | SDKUserMessage;

export interface Turn {
  prompt: string;
  messages: SessionMessage[];
  result?: SDKResultMessage;
  error?: string;
}

export interface Session {
  init?: SDKSystemMessage;
  turns: Turn[];
}

export interface ToolCallView {
  id?: string;
  name: string;
  input: Record<string, unknown>;
  result?: string;
  isError: boolean;
  denied: boolean;
  parentToolUseId: string | null;
}

function truncateText(text: string, maxChars = TOOL_RESULT_MAX_CHARS): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n... [truncated ${text.length - maxChars} chars]`;
}

export function extractTextContent(content: unknown, maxChars = TOOL_RESULT_MAX_CHARS): string {
  if (typeof content === "string") return truncateText(content, maxChars);
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const item of content) {
      if (typeof item === "string") {
        parts.push(item);
      } else if (item && typeof item === "object" && "text" in item && typeof item.text === "string") {
        parts.push(item.text);
      }
    }
    return truncateText(parts.join("\n"), maxChars);
  }
  if (content !== undefined && content !== null) {
    return truncateText(JSON.stringify(content), maxChars);
  }
  return "";
}

/** Bounds large tool_result payloads and drops bulky duplicate tool_use_result blobs for storage. */
export function compactUserMessage(msg: SDKUserMessage, maxChars = TOOL_RESULT_MAX_CHARS): SDKUserMessage {
  const content = msg.message?.content;
  const compactContent = Array.isArray(content)
    ? content.map((block) => {
        if (block && typeof block === "object" && block.type === "tool_result") {
          return {
            ...block,
            content: extractTextContent(block.content, maxChars),
          };
        }
        return block;
      })
    : content;

  const { tool_use_result: _dropped, ...rest } = msg;
  return {
    ...rest,
    message: {
      ...msg.message,
      content: compactContent,
    } as SDKUserMessage["message"],
  };
}

function turnsOf(input: Session | Turn): Turn[] {
  return "turns" in input ? input.turns : [input];
}

export function permissionDenials(input: Session | Turn): SDKPermissionDenial[] {
  return turnsOf(input).flatMap((t) => t.result?.permission_denials ?? []);
}

export function toolCalls(input: Session | Turn): ToolCallView[] {
  const deniedIds = new Set(permissionDenials(input).map((d) => d.tool_use_id));
  const calls: ToolCallView[] = [];
  const byId = new Map<string, ToolCallView>();

  for (const turn of turnsOf(input)) {
    for (const msg of turn.messages) {
      if (msg.type === "assistant") {
        for (const block of msg.message.content) {
          if (block.type === "tool_use") {
            const view: ToolCallView = {
              id: block.id,
              name: block.name,
              input: (block.input ?? {}) as Record<string, unknown>,
              isError: Boolean(block.id && deniedIds.has(block.id)),
              denied: Boolean(block.id && deniedIds.has(block.id)),
              parentToolUseId: msg.parent_tool_use_id ?? null,
            };
            calls.push(view);
            if (block.id) byId.set(block.id, view);
          }
        }
      } else if (msg.type === "user" && Array.isArray(msg.message?.content)) {
        for (const block of msg.message.content) {
          if (
            block &&
            typeof block === "object" &&
            block.type === "tool_result" &&
            typeof block.tool_use_id === "string"
          ) {
            const view = byId.get(block.tool_use_id);
            if (view) {
              view.result = extractTextContent(block.content);
              if (block.is_error) view.isError = true;
            }
          }
        }
      }
    }
  }

  return calls;
}

export function invokedSkills(input: Session | Turn): string[] {
  return toolCalls(input)
    .filter((c) => c.name === "Skill" && typeof c.input.skill === "string")
    .map((c) => c.input.skill as string);
}

export function thinkingBlocks(input: Session | Turn): string[] {
  const blocks: string[] = [];
  for (const turn of turnsOf(input)) {
    for (const msg of turn.messages) {
      if (msg.type !== "assistant") continue;
      for (const block of msg.message.content) {
        if (block.type === "thinking" && "thinking" in block && typeof block.thinking === "string") {
          blocks.push(block.thinking);
        }
      }
    }
  }
  return blocks;
}

export function turnText(turn: Turn): string {
  if (turn.result?.subtype === "success" && turn.result.result) {
    return turn.result.result;
  }
  const texts: string[] = [];
  for (const msg of turn.messages) {
    if (msg.type !== "assistant") continue;
    for (const block of msg.message.content) {
      if (block.type === "text" && block.text) texts.push(block.text);
    }
  }
  return texts.join("\n");
}

export function finalText(session: Session): string {
  const last = session.turns.at(-1);
  return last ? turnText(last) : "";
}

export function structuredOutput(session: Session): unknown {
  const last = session.turns.at(-1);
  if (!last) return undefined;
  if (last.result?.subtype === "success" && last.result.structured_output !== undefined) {
    return last.result.structured_output;
  }
  return undefined;
}

export function sessionErrors(session: Session): string[] {
  const errs: string[] = [];
  for (const turn of session.turns) {
    if (turn.error) errs.push(turn.error);
    if (turn.result && turn.result.subtype !== "success" && Array.isArray(turn.result.errors)) {
      errs.push(...turn.result.errors);
    }
  }
  return errs;
}

export function isSessionError(session: Session): boolean {
  if (session.turns.length === 0) return true;
  return session.turns.some((t) => Boolean(t.error) || !t.result || t.result.is_error);
}

export function totalCostUsd(session: Session): number {
  return session.turns.reduce((sum, t) => sum + (t.result?.total_cost_usd ?? 0), 0);
}

export function totalDurationMs(session: Session): number {
  return session.turns.reduce((sum, t) => sum + (t.result?.duration_ms ?? 0), 0);
}

export function resolvedModel(session: Session): string {
  return session.init?.model ?? "";
}

export function claudeCodeVersion(session: Session): string {
  return session.init?.claude_code_version ?? "";
}

export function loadedPlugins(session: Session): string[] {
  return (session.init?.plugins ?? []).map((p) => p.name).sort();
}
