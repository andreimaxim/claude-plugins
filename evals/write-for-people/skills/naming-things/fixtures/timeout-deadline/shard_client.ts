import type { SearchHit } from "./query.ts";

export async function fetchShard(
  shard: string,
  query: string,
  timeoutMs: number,
): Promise<SearchHit[]> {
  const remainingMs = timeoutMs - Date.now();
  if (remainingMs <= 0) {
    throw new Error(`Shard ${shard} skipped: no time remaining`);
  }

  const res = await fetch(`https://${shard}.internal/search?q=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(remainingMs),
  });
  if (!res.ok) {
    throw new Error(`Shard ${shard} returned ${res.status}`);
  }
  return (await res.json()) as SearchHit[];
}
