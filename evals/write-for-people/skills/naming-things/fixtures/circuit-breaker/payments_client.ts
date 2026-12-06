import { CircuitBreaker } from "./circuit_breaker.ts";

const pspBreaker = new CircuitBreaker({
  failureThreshold: 5,
  cooldownMs: 30_000,
});

export interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: string;
}

export async function chargeCard(req: ChargeRequest): Promise<{ chargeId: string }> {
  return pspBreaker.execute(async () => {
    const res = await fetch("https://psp.example/v1/charges", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      throw new Error(`PSP error ${res.status}`);
    }
    return (await res.json()) as { chargeId: string };
  });
}
