export interface SigningKey {
  kid: string;
  publicKeyPem: string;
  fetchedAtMs: number;
}

export class TokenCache {
  private readonly keys = new Map<string, SigningKey>();
  private refreshing = false;
  private readonly ttlMs: number;
  private readonly fetchKey: (kid: string) => Promise<string>;

  constructor(fetchKey: (kid: string) => Promise<string>, ttlMs = 5 * 60 * 1000) {
    this.fetchKey = fetchKey;
    this.ttlMs = ttlMs;
  }

  async getKey(kid: string, nowMs = Date.now()): Promise<string> {
    const cached = this.keys.get(kid);
    if (cached && nowMs - cached.fetchedAtMs < this.ttlMs) {
      return cached.publicKeyPem;
    }

    if (this.refreshing && cached) {
      return cached.publicKeyPem;
    }

    this.refreshing = true;
    try {
      const publicKeyPem = await this.fetchKey(kid);
      this.keys.set(kid, { kid, publicKeyPem, fetchedAtMs: nowMs });
      return publicKeyPem;
    } finally {
      this.refreshing = false;
    }
  }
}
