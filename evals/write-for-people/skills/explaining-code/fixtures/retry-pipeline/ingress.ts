import { enqueueEvent, type QueueMessage } from "./queue.ts";

export interface IncomingWebhook {
  eventId: string;
  tenantId: string;
  payload: Record<string, unknown>;
}

export async function receiveWebhook(req: IncomingWebhook): Promise<{ accepted: boolean }> {
  const msg: QueueMessage = {
    id: req.eventId,
    tenantId: req.tenantId,
    payload: req.payload,
    attempts: 0,
    availableAtMs: Date.now(),
  };
  await enqueueEvent(msg);
  return { accepted: true };
}
