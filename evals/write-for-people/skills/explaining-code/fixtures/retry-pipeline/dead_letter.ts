import type { QueueMessage } from "./queue.ts";

export interface DeadLetterEntry {
  eventId: string;
  tenantId: string;
  attempts: number;
  reason: string;
  recordedAtMs: number;
}

export const deadLetters: DeadLetterEntry[] = [];

export async function writeDeadLetter(msg: QueueMessage, reason: string): Promise<void> {
  deadLetters.push({
    eventId: msg.id,
    tenantId: msg.tenantId,
    attempts: msg.attempts + 1,
    reason,
    recordedAtMs: Date.now(),
  });
}
