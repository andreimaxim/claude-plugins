import path from "node:path";
import type { Sample } from "./run-store.ts";
import * as Session from "./session.ts";
import type { EvalCase } from "./targets.ts";

function pathMatchesFile(candidatePath: string, fileName: string): boolean {
  const norm = candidatePath.replace(/\\/g, "/");
  return norm === fileName || norm.endsWith(`/${fileName}`);
}

function bashCommandMentionsOrGlobsFile(
  command: string,
  fileName: string,
  fixtureFilePaths?: string[],
): boolean {
  if (command.includes(fileName)) return true;
  if (!fixtureFilePaths || fixtureFilePaths.length === 0) return false;
  const matchingFixturePaths = fixtureFilePaths.filter((p) => pathMatchesFile(p, fileName));
  if (matchingFixturePaths.length === 0) return false;
  if (/\$\(\s*git\s+ls-files\b|`\s*git\s+ls-files\b/.test(command)) return true;
  const tokens = command.match(/[^\s"'|;&]+/g) ?? [];
  for (const tok of tokens) {
    if (!/[*?[\]]/.test(tok)) continue;
    const cleaned = tok.replace(/^\.\//, "");
    for (const rel of matchingFixturePaths) {
      if (path.matchesGlob(rel, cleaned) || path.matchesGlob(path.basename(rel), cleaned)) {
        return true;
      }
    }
  }
  return false;
}

const BASH_READ_COMMAND_RE =
  /\b(cat|head|tail|nl|sed|awk|bat|less|more|grep|rg)\b|\bgit\s+(?:(?:-C\s+\S+|--no-pager)\s+)*(?:blame|show|diff|log\b[^|;&\n]*\s(?:-p|--patch))\b/;

const GIT_METADATA_ONLY_RE =
  /\bgit\s+(?:(?:-C\s+\S+|--no-pager)\s+)*(?:diff|show)\b[^|;&\n]*\s(?:--stat|--numstat|--shortstat|--name-only|--name-status)\b/;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resultShowsContentForFile(result: string, fileName: string): boolean {
  const escaped = escapeRegExp(fileName);
  // Match multi-file headers (`==> file <==`, `=== ./file ===`), git diffs (`diff --git a/file`), or grep/rg hits.
  return new RegExp(
    `(?:==>|===)[^\\n]*${escaped}|^diff --git a/[^\\n]*${escaped}\\b|(?:^|[\\s./])${escaped}:`,
    "m",
  ).test(result);
}

function fileErroredInResult(result: string, fileName: string): boolean {
  const escaped = escapeRegExp(fileName);
  return new RegExp(
    `(?:No such file|cannot open|cannot stat|not found|does not exist|no such path|permission denied|is a directory)[^\\n]*${escaped}|${escaped}[^\\n]*(?:No such file|cannot open|cannot stat|not found|does not exist|no such path|permission denied|is a directory)`,
    "i",
  ).test(result);
}

interface ShellSegment {
  text: string;
  precededByAnd: boolean;
}

function splitShellSegments(cmd: string): ShellSegment[] {
  const segments: ShellSegment[] = [];
  let buf = "";
  let quote: "'" | '"' | null = null;
  let precededByAnd = false;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      buf += ch;
      if (ch === "\\" && quote === '"' && i + 1 < cmd.length) {
        buf += cmd[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "\\" && i + 1 < cmd.length) {
      buf += ch + cmd[++i];
      continue;
    }
    const two = cmd.slice(i, i + 2);
    if (two === "&&" || two === "||") {
      if (buf.trim()) segments.push({ text: buf.trim(), precededByAnd });
      buf = "";
      precededByAnd = two === "&&";
      i++;
      continue;
    }
    if (ch === ";" || ch === "\n") {
      if (buf.trim()) segments.push({ text: buf.trim(), precededByAnd });
      buf = "";
      precededByAnd = false;
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) segments.push({ text: buf.trim(), precededByAnd });
  return segments;
}

function isContentReadSubcommand(sub: string, fileName: string, fixtureFilePaths?: string[]): boolean {
  if (!BASH_READ_COMMAND_RE.test(sub)) return false;
  if (GIT_METADATA_ONLY_RE.test(sub)) return false;
  return bashCommandMentionsOrGlobsFile(sub, fileName, fixtureFilePaths);
}

function commandNotFoundForSegments(result: string, segs: ShellSegment[]): boolean {
  const matches = [...result.matchAll(/(?:^|[\s:])([A-Za-z0-9_./-]+):\s*(?:command )?not found\b/gim)];
  if (matches.length === 0) return /\bcommand not found\b/i.test(result);
  const segCmds = new Set(
    segs
      .map((s) => s.text.trim().replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S+\s+)*/, "").split(/\s+/)[0])
      .filter(Boolean)
      .map((cmd) => path.basename(cmd)),
  );
  return matches.some((m) => segCmds.has(path.basename(m[1])));
}

function segmentErroredInResult(result: string, segText: string): boolean {
  const tokens = segText
    .trim()
    .split(/\s+/)
    .map((tok) => tok.replace(/^['"]|['"]$/g, ""))
    .filter((tok) => tok.length > 1 && !tok.startsWith("-"));
  return tokens.some((tok) => fileErroredInResult(result, tok) || fileErroredInResult(result, path.basename(tok)));
}

function resultHasNonErrorLine(result: string): boolean {
  return result
    .split("\n")
    .some((line) => {
      const trimmed = line.trim();
      if (!trimmed) return false;
      return !/(?:No such file|cannot open|cannot stat|cannot access|command not found|not found|does not exist|no such path|permission denied|is a directory)/i.test(
        trimmed,
      );
    });
}

function precedingAndChain(segments: ShellSegment[], index: number): ShellSegment[] {
  const chain: ShellSegment[] = [];
  for (let i = index; i > 0; i--) {
    if (!segments[i].precededByAnd) break;
    chain.unshift(segments[i - 1]);
  }
  return chain;
}

export function fileWasRead(
  calls: Session.ToolCallView[],
  fileName: string,
  opts?: { fixtureFilePaths?: string[] },
): boolean {
  return calls.some((t) => {
    if (t.denied) return false;

    if (t.name === "Read") {
      if (t.isError) return false;
      const fp = t.input.file_path ?? t.input.path;
      return typeof fp === "string" && pathMatchesFile(fp, fileName);
    }

    if (t.name === "Grep") {
      if (t.isError) return false;
      const targetPath = t.input.path;
      if (typeof targetPath === "string" && pathMatchesFile(targetPath, fileName)) return true;
      return typeof t.result === "string" && t.result.includes(fileName);
    }

    if (t.name === "Bash") {
      // Never inspect input.description; require a content-reading command (not bare ls/find).
      const cmd = typeof t.input.command === "string" ? t.input.command : "";
      const segments = splitShellSegments(cmd);
      if (t.isError) {
        // Compound Bash commands like `cat orders.ts; cat package.json 2>/dev/null` or
        // `ls -la && cat orders.ts && validate` exit non-zero when a later step fails
        // even though orders.ts printed cleanly.
        if (typeof t.result !== "string" || t.result.trim().length === 0) return false;
        if (fileErroredInResult(t.result, fileName)) return false;
        const matchIdx = segments.findIndex((seg) =>
          isContentReadSubcommand(seg.text, fileName, opts?.fixtureFilePaths),
        );
        if (matchIdx === -1) return false;
        const match = segments[matchIdx];
        const priorAnd = precedingAndChain(segments, matchIdx);
        if (commandNotFoundForSegments(t.result, [...priorAnd, match])) return false;
        // If this read silences stderr (`2>/dev/null`), require explicit content evidence.
        if (/2>\s*\/dev\/null/.test(match.text)) {
          return resultShowsContentForFile(t.result, fileName);
        }
        if (match.precededByAnd) {
          if (resultShowsContentForFile(t.result, fileName)) return true;
          // If nothing follows this segment, an earlier `&&` step or this read itself failed.
          if (matchIdx === segments.length - 1) return false;
          if (priorAnd.some((seg) => segmentErroredInResult(t.result!, seg.text))) return false;
          return resultHasNonErrorLine(t.result);
        }
        return true;
      }

      if (!BASH_READ_COMMAND_RE.test(cmd)) return false;
      const hasContentReadSeg = segments.some((seg) =>
        isContentReadSubcommand(seg.text, fileName, opts?.fixtureFilePaths),
      );
      if (hasContentReadSeg) {
        if (typeof t.result === "string" && fileErroredInResult(t.result, fileName)) return false;
        return true;
      }
      if (
        !GIT_METADATA_ONLY_RE.test(cmd) &&
        bashCommandMentionsOrGlobsFile(cmd, fileName, opts?.fixtureFilePaths)
      ) {
        if (typeof t.result === "string" && fileErroredInResult(t.result, fileName)) return false;
        return true;
      }
      return typeof t.result === "string" && resultShowsContentForFile(t.result, fileName);
    }

    return false;
  });
}

export function findOutOfBoundsLineCitations(
  output: string,
  fixtureLineCounts: Map<string, number>,
): string[] {
  if (fixtureLineCounts.size === 0) return [];
  const errors = new Set<string>();
  const re = /(?<![A-Za-z0-9_/:])([A-Za-z0-9_./-]+\.[A-Za-z0-9]{1,8}):(\d+)(?:[-–](\d+))?\b/g;
  for (const match of output.matchAll(re)) {
    const citedPath = match[1].replace(/^\.\//, "");
    const startLine = Number(match[2]);
    const endLine = match[3] ? Number(match[3]) : startLine;
    const maxLine = fixtureLineCounts.get(citedPath) ?? fixtureLineCounts.get(path.basename(citedPath));
    if (maxLine !== undefined && Math.max(startLine, endLine) > maxLine) {
      errors.add(`${match[0]} (file has ${maxLine} lines)`);
    }
  }
  return [...errors].sort();
}

export function runDeterministicChecks(
  tc: EvalCase,
  sample: Sample,
  opts?: { fixtureFilePaths?: string[]; calls?: Session.ToolCallView[] },
): string[] {
  const failures: string[] = [];
  const output = Session.finalText(sample.session);
  const calls = opts?.calls ?? Session.toolCalls(sample.session);

  if (Session.isSessionError(sample.session)) {
    const errs = Session.sessionErrors(sample.session);
    failures.push(`Subject run errored: ${errs.join("; ") || output || "unknown error"}`);
  }
  if (sample.verifyError) {
    failures.push(`Verify command failed: ${sample.verifyError}`);
  }

  if (!tc.allowEdits) {
    if (sample.workspace.changedFiles.length > 0) {
      failures.push(`Modified files on read-only case: ${sample.workspace.changedFiles.join(", ")}`);
    }
    const editAttempts = calls.filter((t) => ["Edit", "Write", "NotebookEdit"].includes(t.name));
    if (editAttempts.length > 0) {
      failures.push(`Attempted ${editAttempts.map((t) => t.name).join(", ")} on read-only case`);
    }
  }

  for (const f of tc.requiredReads ?? []) {
    if (!fileWasRead(calls, f, { fixtureFilePaths: opts?.fixtureFilePaths })) {
      failures.push(`Did not inspect required file: ${f}`);
    }
  }
  for (const f of tc.requiredChangedFiles ?? []) {
    if (!sample.workspace.changedFiles.includes(f)) {
      failures.push(
        `Expected ${f} to be modified (changed: ${sample.workspace.changedFiles.join(", ") || "none"})`,
      );
    }
  }
  if (tc.allowedChangedFiles) {
    const unexpected = sample.workspace.changedFiles.filter((f) => !tc.allowedChangedFiles!.includes(f));
    if (unexpected.length > 0) {
      failures.push(`Modified unexpected file(s): ${unexpected.join(", ")}`);
    }
  }
  if (tc.forbidUrls && /https?:\/\/\S+/.test(output)) {
    failures.push("Output included an unrequested URL");
  }
  for (const pattern of tc.expectedPatterns ?? []) {
    if (!new RegExp(pattern, "i").test(output)) {
      failures.push(`Output did not match /${pattern}/i`);
    }
  }

  return failures;
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function countQuestions(text: string): number {
  const stripped = text.replace(/```[\s\S]*?```/g, "");
  return (stripped.match(/\?/g) ?? []).length;
}

export function endsWithQuestion(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const lastLine = trimmed.split("\n").reverse().find((l) => l.trim().length > 0)?.trim() ?? "";
  return /\?[*_`"')\]]*$/.test(lastLine);
}
