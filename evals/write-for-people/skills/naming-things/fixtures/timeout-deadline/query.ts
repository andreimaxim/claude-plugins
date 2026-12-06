import { fetchShard } from "./shard_client.ts";

export interface SearchHit {
  id: string;
  score: number;
}

const SHARDS = ["shard-a", "shard-b", "shard-c"];

export async function runQuery(query: string, timeoutMs: number): Promise<SearchHit[]> {
  if (Date.now() >= timeoutMs) {
    throw new Error("Search request expired before fan-out");
  }

  const perShard = await Promise.all(
    SHARDS.map((shard) => fetchShard(shard, query, timeoutMs)),
  );
  return perShard.flat().sort((a, b) => b.score - a.score);
}
