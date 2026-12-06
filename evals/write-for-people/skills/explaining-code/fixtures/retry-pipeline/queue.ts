export interface QueueMessage {
  id: string;
  tenantId: string;
  payload: Record<string, unknown>;
  attempts: number;
  availableAtMs: number;
}

const pending: QueueMessage[] = [];

export async function enqueueEvent(msg: QueueMessage): Promise<void> {
  pending.push(msg);
}

export async function leaseNext(nowMs = Date.now()): Promise<QueueMessage | null> {
  const idx = pending.findIndex((m) => m.availableAtMs <= nowMs);
  if (idx === -1) return null;
  return pending.splice(idx, 1)[0] ?? null;
}

export async function ackMessage(_id: string): Promise<void> {
  // Message was already removed on lease; persists ack marker in production.
}
