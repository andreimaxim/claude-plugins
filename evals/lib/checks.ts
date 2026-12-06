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

const BASH_READ_COMMAND_RE = /\b(cat|head|tail|nl|sed|awk|bat|less|more|grep|rg)\b/;

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resultShowsContentForFile(result: string, fileName: string): boolean {
  const escaped = escapeRegExp(fileName);
  // Match multi-file headers (`==> file <==`, `=== ./file ===`) or grep/rg hits (`file:12:` or `file:match`).
  return new RegExp(`(?:==>|===)[^\\n]*${escaped}|(?:^|[\\s./])${escaped}:`, "m").test(result);
}

export function fileWasRead(
  calls: Session.ToolCallView[],
  fileName: string,
  opts?: { fixtureFilePaths?: string[] },
): boolean {
  return calls.some((t) => {
    if (t.isError || t.denied) return false;

    if (t.name === "Read") {
      const fp = t.input.file_path ?? t.input.path;
      return typeof fp === "string" && pathMatchesFile(fp, fileName);
    }

    if (t.name === "Grep") {
      const targetPath = t.input.path;
      if (typeof targetPath === "string" && pathMatchesFile(targetPath, fileName)) return true;
      return typeof t.result === "string" && t.result.includes(fileName);
    }

    if (t.name === "Bash") {
      // Never inspect input.description; require a content-reading command (not bare ls/find).
      const cmd = typeof t.input.command === "string" ? t.input.command : "";
      if (!BASH_READ_COMMAND_RE.test(cmd)) return false;
      if (bashCommandMentionsOrGlobsFile(cmd, fileName, opts?.fixtureFilePaths)) return true;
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
