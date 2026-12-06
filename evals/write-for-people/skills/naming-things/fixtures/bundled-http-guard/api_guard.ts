export interface IncomingRequest {
  headers: Record<string, string | undefined>;
  clientIp: string;
  bodyText: string;
}

export interface ApiResponse {
  status: number;
  body: string;
}

export class ApiGuard {
  private readonly validKeys: Set<string>;
  private readonly ipHits = new Map<string, number[]>();
  private readonly idempotencyCache = new Map<string, ApiResponse>();

  constructor(keys: string[], private readonly maxPerMinute: number, private readonly maxBodyBytes: number) {
    this.validKeys = new Set(keys);
  }

  async handle(req: IncomingRequest, next: (req: IncomingRequest) => Promise<ApiResponse>): Promise<ApiResponse> {
    const apiKey = req.headers["x-api-key"];
    if (!apiKey || !this.validKeys.has(apiKey)) {
      return { status: 401, body: "Unauthorized" };
    }

    const now = Date.now();
    const recent = (this.ipHits.get(req.clientIp) ?? []).filter((ts) => now - ts < 60_000);
    if (recent.length >= this.maxPerMinute) {
      return { status: 429, body: "Too Many Requests" };
    }
    recent.push(now);
    this.ipHits.set(req.clientIp, recent);

    if (req.headers["content-type"] !== "application/json" || Buffer.byteLength(req.bodyText, "utf8") > this.maxBodyBytes) {
      return { status: 400, body: "Invalid request payload" };
    }

    const idempotencyKey = req.headers["idempotency-key"];
    if (idempotencyKey && this.idempotencyCache.has(idempotencyKey)) {
      return this.idempotencyCache.get(idempotencyKey)!;
    }

    const res = await next(req);
    if (idempotencyKey && res.status < 500) {
      this.idempotencyCache.set(idempotencyKey, res);
    }
    return res;
  }
}
