export type OrderState =
  | "draft"
  | "pending_payment"
  | "paid"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface Order {
  id: string;
  state: OrderState;
  totalCents: number;
  trackingNumber?: string;
}
