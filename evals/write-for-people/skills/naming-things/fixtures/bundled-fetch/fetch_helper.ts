export interface SmartFetcherOptions {
  ttlMs: number;
  failureThreshold: number;
  cooldownMs: number;
  maxRetries: number;
  baseBackoffMs: number;
}

export class SmartFetcher {
  private readonly cache = new Map<string, { value: unknown; expiresAt: number }>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private consecutiveFailures = 0;
  private openUntilMs = 0;

  constructor(private readonly opts: SmartFetcherOptions) {}

  async fetchJson<T>(url: string, transport: (url: string) => Promise<T>): Promise<T> {
    const now = Date.now();
    const cached = this.cache.get(url);
    if (cached && cached.expiresAt > now) return cached.value as T;

    if (now < this.openUntilMs) {
      throw new Error(`Upstream temporarily disabled for ${url}`);
    }

    const pending = this.inFlight.get(url);
    if (pending) return pending as Promise<T>;

    const promise = this.runWithRetries(url, transport).finally(() => {
      this.inFlight.delete(url);
    });
    this.inFlight.set(url, promise);
    return promise;
  }

  private async runWithRetries<T>(url: string, transport: (url: string) => Promise<T>): Promise<T> {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= this.opts.maxRetries; attempt++) {
      try {
        const result = await transport(url);
        this.consecutiveFailures = 0;
        this.cache.set(url, { value: result, expiresAt: Date.now() + this.opts.ttlMs });
        return result;
      } catch (err) {
        lastErr = err;
        this.consecutiveFailures += 1;
        if (this.consecutiveFailures >= this.opts.failureThreshold) {
          this.openUntilMs = Date.now() + this.opts.cooldownMs;
          throw err;
        }
        if (attempt < this.opts.maxRetries) {
          await new Promise((r) => setTimeout(r, this.opts.baseBackoffMs * 2 ** attempt));
        }
      }
    }
    throw lastErr;
  }
}
