export interface OrderInput {
  orderId: string;
  customerEmail: string;
  sku: string;
  qty: number;
  amountCents: number;
  paymentToken: string;
}

export interface OrderDeps {
  inventory: { reserve(sku: string, qty: number, ttlSeconds: number): Promise<string> };
  payments: { capture(token: string, amountCents: number, idempotencyKey: string): Promise<string> };
  ledger: {
    post(entries: Array<{ account: string; debitCents?: number; creditCents?: number; ref: string }>): Promise<void>;
  };
  outbox: { enqueue(topic: string, payload: Record<string, unknown>): Promise<void> };
  mailer: { sendReceipt(email: string, orderId: string, amountCents: number): Promise<void> };
}

export class OrderProcessor {
  constructor(private readonly deps: OrderDeps) {}

  async processOrder(input: OrderInput): Promise<{ holdId: string; chargeId: string }> {
    const holdId = await this.deps.inventory.reserve(input.sku, input.qty, 900);
    const chargeId = await this.deps.payments.capture(
      input.paymentToken,
      input.amountCents,
      `order:${input.orderId}`,
    );
    await this.deps.ledger.post([
      { account: "cash:clearing", debitCents: input.amountCents, ref: chargeId },
      { account: "revenue:sales", creditCents: input.amountCents, ref: chargeId },
    ]);
    await this.deps.outbox.enqueue("order.paid", {
      orderId: input.orderId,
      chargeId,
      holdId,
    });
    await this.deps.mailer.sendReceipt(input.customerEmail, input.orderId, input.amountCents);
    return { holdId, chargeId };
  }
}
