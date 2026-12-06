import { runQuery, type SearchHit } from "./query.ts";

export interface SearchRequest {
  query: string;
  budgetMs?: number;
}

export async function handleSearch(req: SearchRequest): Promise<SearchHit[]> {
  const timeoutMs = Date.now() + (req.budgetMs ?? 2_500);
  return runQuery(req.query, timeoutMs);
}
