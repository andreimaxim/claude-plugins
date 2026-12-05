import type { Order } from "./order.ts";

// Outbound webhook payload consumed by third-party fulfillment partners
export function buildPartnerWebhookPayload(order: Order): string {
  return JSON.stringify({
    orderId: order.id,
    legacyStatus: order.legacyStatus,
  });
}
