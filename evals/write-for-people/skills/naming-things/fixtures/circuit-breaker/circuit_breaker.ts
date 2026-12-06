export interface CircuitBreakerOptions {
  failureThreshold: number;
  cooldownMs: number;
}

type State = "closed" | "open" | "half_open";

export class CircuitBreaker {
  private state: State = "closed";
  private consecutiveFailures = 0;
  private openedAt = 0;
  private probeInFlight = false;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;

  constructor(options: CircuitBreakerOptions) {
    this.failureThreshold = options.failureThreshold;
    this.cooldownMs = options.cooldownMs;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      if (Date.now() - this.openedAt < this.cooldownMs) {
        throw new Error("Circuit is open");
      }
      this.state = "half_open";
    }

    if (this.state === "half_open") {
      if (this.probeInFlight) {
        throw new Error("Circuit probe already in flight");
      }
      this.probeInFlight = true;
    }

    try {
      const result = await fn();
      this.consecutiveFailures = 0;
      this.state = "closed";
      return result;
    } catch (err) {
      this.consecutiveFailures += 1;
      if (this.state === "half_open" || this.consecutiveFailures >= this.failureThreshold) {
        this.state = "open";
        this.openedAt = Date.now();
      }
      throw err;
    } finally {
      this.probeInFlight = false;
    }
  }
}
