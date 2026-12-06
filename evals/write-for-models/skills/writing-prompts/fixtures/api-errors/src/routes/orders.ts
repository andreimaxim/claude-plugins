import { jsonError, type ApiResponse } from "../errorHandler.ts";

export interface Order {
  id: string;
  userId: string;
  status: "open" | "shipped" | "cancelled";
}

export function getOrder(orders: Map<string, Order>, id: string): ApiResponse {
  const order = orders.get(id);
  if (!order) return jsonError(404, "Order not found", "ORDER_NOT_FOUND");
  return { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(order) };
}

export function createOrder(orders: Map<string, Order>, userId: string): ApiResponse {
  if (!userId) return jsonError(400, "Missing userId", "MISSING_USER_ID");
  const order: Order = { id: `ord_${orders.size + 1}`, userId, status: "open" };
  orders.set(order.id, order);
  return { status: 201, headers: { "content-type": "application/json" }, body: JSON.stringify(order) };
}

export function cancelOrder(orders: Map<string, Order>, id: string): ApiResponse {
  const order = orders.get(id);
  if (!order) return jsonError(404, "Order not found", "ORDER_NOT_FOUND");
  if (order.status === "shipped") {
    return jsonError(409, "Cannot cancel a shipped order", "ORDER_ALREADY_SHIPPED");
  }
  order.status = "cancelled";
  return { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify(order) };
}
