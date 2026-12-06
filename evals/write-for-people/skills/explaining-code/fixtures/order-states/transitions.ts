import type { Order, OrderState } from "./states.ts";

const ALLOWED: Record<OrderState, OrderState[]> = {
  draft: ["pending_payment", "cancelled"],
  pending_payment: ["paid", "cancelled"],
  paid: ["shipped", "refunded"],
  shipped: ["delivered"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function transitionOrder(order: Order, next: OrderState, trackingNumber?: string): Order {
  if (!ALLOWED[order.state].includes(next)) {
    throw new Error(`Invalid transition: ${order.state} -> ${next}`);
  }
  if (next === "shipped" && !trackingNumber) {
    throw new Error("Tracking number required to mark order as shipped");
  }
  return {
    ...order,
    state: next,
    ...(trackingNumber ? { trackingNumber } : {}),
  };
}
