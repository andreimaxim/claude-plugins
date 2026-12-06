import { SmartFetcher } from "./fetch_helper.ts";

const fetcher = new SmartFetcher({
  ttlMs: 30_000,
  failureThreshold: 5,
  cooldownMs: 15_000,
  maxRetries: 2,
  baseBackoffMs: 100,
});

export function loadProductSummary(sku: string, transport: (path: string) => Promise<{ sku: string; priceCents: number }>) {
  return fetcher.fetchJson(`/v1/products/${sku}`, transport);
}
