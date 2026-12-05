import { createHash } from "node:crypto";
import { access, appendFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(__dirname, "..", "..");
export const PLUGINS_DIR = path.join(REPO_ROOT, "plugins");
export const EVALS_DIR = path.join(REPO_ROOT, "evals");

const IGNORED_DIRS = new Set([".git", "node_modules"]);

export async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function listFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => {
      if (!e.isFile()) return false;
      const rel = path.relative(root, path.join(e.parentPath, e.name));
      return !rel.split(path.sep).some((part) => IGNORED_DIRS.has(part));
    })
    .map((e) => path.relative(root, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .sort();
}

function normalizedHashKey(filePath: string, rootDir: string): string {
  const rel = path.relative(rootDir, filePath);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
    return rel.split(path.sep).join("/");
  }
  return path.basename(filePath);
}

export async function hashPaths(
  pathsToHash: string[],
  opts?: { extra?: string[]; rootDir?: string },
): Promise<string> {
  const rootDir = opts?.rootDir ?? REPO_ROOT;
  const hash = createHash("sha256");
  const sorted = [...pathsToHash]
    .map((p) => ({ p, key: normalizedHashKey(p, rootDir) }))
    .sort((a, b) => a.key.localeCompare(b.key));

  for (const { p, key } of sorted) {
    const info = await stat(p);
    if (info.isFile()) {
      hash.update(key).update("\0").update(await readFile(p)).update("\0");
    } else if (info.isDirectory()) {
      for (const rel of await listFiles(p)) {
        if (rel.split("/").includes("results")) continue;
        const full = path.join(p, rel);
        hash.update(normalizedHashKey(full, rootDir)).update("\0").update(await readFile(full)).update("\0");
      }
    }
  }
  for (const extra of opts?.extra ?? []) {
    hash.update("extra:").update(extra).update("\0");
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

const appendChains = new Map<string, Promise<void>>();

export async function appendJsonl(filePath: string, record: unknown): Promise<void> {
  const prev = appendChains.get(filePath) ?? Promise.resolve();
  const next = prev.then(async () => {
    await mkdir(path.dirname(filePath), { recursive: true });
    await appendFile(filePath, JSON.stringify(record) + "\n", "utf8");
  });
  appendChains.set(filePath, next.catch(() => {}));
  await next;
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
