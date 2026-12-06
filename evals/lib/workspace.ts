import { execSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { listFiles } from "./fs.ts";

export interface WorkspaceDiff {
  changedFiles: string[];
  diff: string;
}

function isBinaryBuffer(buf: Buffer): boolean {
  const limit = Math.min(buf.length, 8192);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0) return true;
  }
  return false;
}

async function snapshotFiles(root: string): Promise<Map<string, Buffer>> {
  const files = await listFiles(root);
  const map = new Map<string, Buffer>();
  for (const rel of files) {
    map.set(rel, await readFile(path.join(root, rel)));
  }
  return map;
}

function buildWorkspaceDiff(before: Map<string, Buffer>, after: Map<string, Buffer>): WorkspaceDiff {
  const all = [...new Set([...before.keys(), ...after.keys()])].sort();
  const changedFiles: string[] = [];
  const chunks: string[] = [];

  for (const rel of all) {
    const prev = before.get(rel);
    const next = after.get(rel);
    if (prev && next && prev.equals(next)) continue;
    changedFiles.push(rel);
    if (prev === undefined && next !== undefined) {
      chunks.push(
        isBinaryBuffer(next) ? `+++ ${rel} (binary added)` : `+++ ${rel} (added)\n${next.toString("utf8")}`,
      );
    } else if (next === undefined) {
      chunks.push(`--- ${rel} (deleted)`);
    } else if (prev && next) {
      if (isBinaryBuffer(prev) || isBinaryBuffer(next)) {
        chunks.push(`--- a/${rel}\n+++ b/${rel} (binary modified)`);
      } else {
        chunks.push(
          `--- a/${rel}\n${prev.toString("utf8").trimEnd()}\n+++ b/${rel}\n${next.toString("utf8").trimEnd()}`,
        );
      }
    }
  }

  return { changedFiles, diff: chunks.join("\n\n") };
}

export function isolatedGitEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (val === undefined) continue;
    if (key === "GIT_DIR" || key === "GIT_WORK_TREE" || key === "GIT_CONFIG_COUNT") continue;
    env[key] = val;
  }
  env.GIT_PAGER = "cat";
  env.PAGER = "cat";
  env.GIT_CONFIG_GLOBAL = "/dev/null";
  env.GIT_CONFIG_SYSTEM = "/dev/null";
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.GIT_TERMINAL_PROMPT = "0";
  return env;
}

export async function runInWorkspace<T>(
  fixtureDir: string | undefined,
  fn: (cwd: string) => Promise<T>,
  opts?: { setupCommand?: string },
): Promise<{ value: T; workspace: WorkspaceDiff }> {
  const dir = await mkdtemp(path.join(tmpdir(), "claude-plugin-eval-"));
  try {
    if (fixtureDir) {
      await cp(fixtureDir, dir, { recursive: true });
    }
    if (opts?.setupCommand) {
      execSync(opts.setupCommand, {
        cwd: dir,
        stdio: "pipe",
        timeout: 30_000,
        env: isolatedGitEnv(),
      });
    }
    const before = await snapshotFiles(dir);
    const value = await fn(dir);
    const after = await snapshotFiles(dir);
    return { value, workspace: buildWorkspaceDiff(before, after) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function formatNumberedFixtures(fixtureDir: string): Promise<string> {
  const files = await listFiles(fixtureDir);
  const sections: string[] = [];
  for (const rel of files) {
    const buf = await readFile(path.join(fixtureDir, rel));
    if (isBinaryBuffer(buf)) {
      sections.push(`### ${rel}\n(binary file, ${buf.length} bytes)`);
      continue;
    }
    const numbered = buf
      .toString("utf8")
      .trimEnd()
      .split("\n")
      .map((line, idx) => `${String(idx + 1).padStart(3, " ")}: ${line}`)
      .join("\n");
    sections.push(`### ${rel}\n\`\`\`\n${numbered}\n\`\`\``);
  }
  return sections.join("\n\n");
}

export async function getFixtureLineCounts(fixtureDir: string): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const basenameCounts = new Map<string, number>();
  const files = await listFiles(fixtureDir);
  for (const rel of files) {
    const buf = await readFile(path.join(fixtureDir, rel));
    if (isBinaryBuffer(buf)) continue;
    const content = buf.toString("utf8");
    const lines = content.length === 0 ? 0 : content.trimEnd().split("\n").length;
    counts.set(rel, lines);
    const base = path.basename(rel);
    basenameCounts.set(base, (basenameCounts.get(base) ?? 0) + 1);
  }
  for (const rel of files) {
    const base = path.basename(rel);
    const count = counts.get(rel);
    if (count !== undefined && basenameCounts.get(base) === 1 && !counts.has(base)) {
      counts.set(base, count);
    }
  }
  return counts;
}
