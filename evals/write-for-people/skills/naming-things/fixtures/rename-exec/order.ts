export interface Order {
  id: string;
  legacyStatus: "pending" | "packed" | "shipped";
}

export function isShipped(order: Order): boolean {
  return order.legacyStatus === "shipped";
}
