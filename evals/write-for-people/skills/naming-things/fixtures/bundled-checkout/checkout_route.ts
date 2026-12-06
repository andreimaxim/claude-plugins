import { OrderProcessor, type OrderDeps, type OrderInput } from "./order_processor.ts";

export function handleCheckoutPost(deps: OrderDeps, body: OrderInput) {
  const processor = new OrderProcessor(deps);
  return processor.processOrder(body);
}
