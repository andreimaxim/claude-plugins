import { ApiGuard, type IncomingRequest } from "./api_guard.ts";

const guard = new ApiGuard(["k_live_1"], 60, 65_536);

export function postWebhook(req: IncomingRequest) {
  return guard.handle(req, async () => ({ status: 202, body: "{\"accepted\":true}" }));
}
