import { writeDeadLetter } from "./dead_letter.ts";
import { ackMessage, enqueueEvent, leaseNext, type QueueMessage } from "./queue.ts";

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const MAX_ATTEMPTS = 3;
const BASE_BACKOFF_MS = 1_000;

export async function processNext(
  deliver: (msg: QueueMessage) => Promise<void>,
  writeAuditLog: (msg: QueueMessage) => Promise<void>,
  nowMs = Date.now(),
): Promise<boolean> {
  const msg = await leaseNext(nowMs);
  if (!msg) return false;

  try {
    await deliver(msg);
    await ackMessage(msg.id);
    await writeAuditLog(msg);
  } catch (err) {
    const nextAttempts = msg.attempts + 1;
    if (err instanceof ValidationError || nextAttempts >= MAX_ATTEMPTS) {
      await writeDeadLetter(msg, err instanceof Error ? err.message : String(err));
      await ackMessage(msg.id);
    } else {
      const delayMs = BASE_BACKOFF_MS * 2 ** (nextAttempts - 1);
      await enqueueEvent({
        ...msg,
        attempts: nextAttempts,
        availableAtMs: nowMs + delayMs,
      });
    }
  }
  return true;
}
