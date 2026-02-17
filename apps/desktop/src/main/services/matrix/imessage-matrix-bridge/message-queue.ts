import crypto from "node:crypto";
import type { BridgeDatabase } from "./bridge-database";
import type { QueuedMessage } from "./types";

const MAX_ATTEMPTS = 10;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const BACKOFF_SCHEDULE = [1000, 5000, 30_000, 120_000, 600_000];

export class MessageQueue {
  private readonly db: BridgeDatabase;

  constructor({ db }: { db: BridgeDatabase }) {
    this.db = db;
  }

  enqueue(
    chatId: number,
    direction: "inbound" | "outbound",
    payload: unknown
  ): string {
    const id = crypto.randomUUID();
    const msg: QueuedMessage = {
      id,
      chatId,
      direction,
      payload: JSON.stringify(payload),
      status: "pending",
      attempts: 0,
      createdAt: Date.now(),
      lastAttemptAt: null,
    };
    this.db.enqueue(msg);
    return id;
  }

  async processQueue(
    handler: (msg: QueuedMessage) => Promise<boolean>
  ): Promise<number> {
    const batch = this.db.dequeuePending(50);
    let processed = 0;
    const now = Date.now();

    for (const msg of batch) {
      if (!this.shouldRetry(msg)) {
        this.db.updateQueueStatus(msg.id, "failed", msg.attempts);
        continue;
      }

      const delay = this.getBackoffDelay(msg.attempts);
      if (msg.lastAttemptAt !== null && now - msg.lastAttemptAt < delay) {
        continue;
      }

      try {
        const success = await handler(msg);

        if (success) {
          this.db.deleteFromQueue(msg.id);
          processed++;
        } else {
          const nextAttempts = msg.attempts + 1;
          const nextStatus =
            nextAttempts >= MAX_ATTEMPTS ? "failed" : "pending";
          this.db.updateQueueStatus(msg.id, nextStatus, nextAttempts);
        }
      } catch {
        const nextAttempts = msg.attempts + 1;
        const nextStatus = nextAttempts >= MAX_ATTEMPTS ? "failed" : "pending";
        this.db.updateQueueStatus(msg.id, nextStatus, nextAttempts);
      }
    }

    return processed;
  }

  getDepth(): number {
    return this.db.getQueueDepth();
  }

  prune(): number {
    return this.db.pruneExpiredQueue(MAX_AGE_MS);
  }

  getBackoffDelay(attempts: number): number {
    if (attempts >= BACKOFF_SCHEDULE.length) {
      return BACKOFF_SCHEDULE[BACKOFF_SCHEDULE.length - 1];
    }
    return BACKOFF_SCHEDULE[attempts];
  }

  shouldRetry(msg: QueuedMessage): boolean {
    if (msg.attempts >= MAX_ATTEMPTS) {
      return false;
    }
    const age = Date.now() - msg.createdAt;
    return age < MAX_AGE_MS;
  }
}
