/**
 * Webhook Dispatcher
 *
 * Dispatches events to registered webhook subscriptions with:
 * - HMAC signing for security
 * - Exponential backoff retries
 * - Failure tracking and auto-disable
 */

import { createHmac } from "crypto";
import { prisma } from "@/lib/db/prisma";
import { SafeFetchError, safeFetch } from "@/lib/security/safe-fetch";

/**
 * Supported webhook events
 */
export const WEBHOOK_EVENTS = {
  // Messages
  "message.received": "New inbound message received",
  "message.sent": "Outbound message delivered",

  // Agent
  "agent.action_pending": "New action awaiting approval",
  "agent.action_approved": "Action was approved",
  "agent.action_rejected": "Action was rejected",
  "agent.action_executed": "Action was executed",
  "agent.action_expired": "Action expired without decision",

  // Conversations
  "conversation.created": "New conversation started",
  "conversation.updated": "Conversation updated",

  // Contacts
  "contact.created": "New contact added",
  "contact.updated": "Contact updated",

  // Sync
  "sync.completed": "Platform sync completed",
  "sync.failed": "Platform sync failed",
} as const;

export type WebhookEvent = keyof typeof WEBHOOK_EVENTS;

class DeliveryStatusError extends Error {}

interface WebhookPayload {
  event: WebhookEvent;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Sign a payload with HMAC-SHA256
 */
function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Sleep helper for retry delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Dispatch an event to all subscribed webhooks for a user
 */
export async function dispatchWebhook(
  userId: string,
  event: WebhookEvent,
  data: Record<string, unknown>,
): Promise<{ sent: number; failed: number }> {
  // Get active subscriptions for this event
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: {
      userId,
      isActive: true,
      events: { has: event },
    },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const payload: WebhookPayload = {
    event,
    timestamp: new Date().toISOString(),
    data,
  };

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      sendWebhook(sub.id, sub.url, sub.secret, payload),
    ),
  );

  const sent = results.filter(
    (r) => r.status === "fulfilled" && r.value,
  ).length;
  const failed = results.length - sent;

  return { sent, failed };
}

/**
 * Send a webhook with retries
 */
async function sendWebhook(
  subscriptionId: string,
  url: string,
  secret: string,
  payload: WebhookPayload,
): Promise<boolean> {
  const body = JSON.stringify(payload);
  const signature = signPayload(body, secret);
  const maxRetries = 3;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await safeFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Event": payload.event,
          "X-Webhook-Signature": `sha256=${signature}`,
          "X-Webhook-Timestamp": payload.timestamp,
          "User-Agent": "AppMeee-Webhooks/1.0",
        },
        body,
        timeoutMs: 10000,
        redirect: "manual",
        allowConfiguredHosts: true,
      });

      if (response.ok) {
        // Success - reset fail count
        await prisma.webhookSubscription.update({
          where: { id: subscriptionId },
          data: {
            failCount: 0,
            lastError: null,
            lastTriggeredAt: new Date(),
          },
        });
        return true;
      }

      // Non-2xx response
      throw new DeliveryStatusError(`HTTP ${response.status}`);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      if (attempt < maxRetries - 1) {
        // Exponential backoff: 1s, 2s, 4s
        await sleep(1000 * Math.pow(2, attempt));
        continue;
      }

      // Final failure - update subscription
      const updated = await prisma.webhookSubscription.update({
        where: { id: subscriptionId },
        data: {
          failCount: { increment: 1 },
          lastError:
            error instanceof DeliveryStatusError ||
            error instanceof SafeFetchError
              ? error.message
              : "Request failed",
          lastTriggeredAt: new Date(),
        },
      });

      // Auto-disable after 10 consecutive failures
      if (updated.failCount >= 10) {
        await prisma.webhookSubscription.update({
          where: { id: subscriptionId },
          data: { isActive: false },
        });
        console.warn(
          `[Webhook] Disabled subscription ${subscriptionId} after 10 failures`,
        );
      }

      console.error(`[Webhook] Failed to send to ${url}:`, errorMessage);
      return false;
    }
  }

  return false;
}

/**
 * Send a test webhook to verify configuration
 */
export async function sendTestWebhook(
  url: string,
  secret: string,
): Promise<{ success: boolean; error?: string; statusCode?: number }> {
  const payload: WebhookPayload = {
    event: "message.received",
    timestamp: new Date().toISOString(),
    data: {
      test: true,
      message: "This is a test webhook from AppMeee",
    },
  };

  const body = JSON.stringify(payload);
  const signature = signPayload(body, secret);

  try {
    const response = await safeFetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Webhook-Event": "test",
        "X-Webhook-Signature": `sha256=${signature}`,
        "X-Webhook-Timestamp": payload.timestamp,
        "User-Agent": "AppMeee-Webhooks/1.0",
      },
      body,
      timeoutMs: 10000,
      redirect: "manual",
      allowConfiguredHosts: true,
    });

    if (response.ok) {
      return { success: true, statusCode: response.status };
    }

    return {
      success: false,
      statusCode: response.status,
      error: `HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof SafeFetchError ? error.message : "Request failed",
    };
  }
}

/**
 * Create a webhook subscription
 */
export async function createWebhookSubscription(
  userId: string,
  name: string,
  url: string,
  events: WebhookEvent[],
): Promise<{
  id: string;
  name: string;
  url: string;
  secret: string;
  events: string[];
  createdAt: Date;
}> {
  // Generate a random secret
  const { randomBytes } = await import("crypto");
  const secret = `whsec_${randomBytes(24).toString("base64url")}`;

  const subscription = await prisma.webhookSubscription.create({
    data: {
      userId,
      name,
      url,
      secret,
      events,
    },
  });

  return {
    id: subscription.id,
    name: subscription.name,
    url: subscription.url,
    secret, // Only returned once at creation
    events: subscription.events,
    createdAt: subscription.createdAt,
  };
}

/**
 * List webhook subscriptions for a user
 */
export async function listWebhookSubscriptions(userId: string) {
  return prisma.webhookSubscription.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      url: true,
      events: true,
      isActive: true,
      failCount: true,
      lastError: true,
      lastTriggeredAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Delete a webhook subscription
 */
export async function deleteWebhookSubscription(
  subscriptionId: string,
  userId: string,
): Promise<boolean> {
  const result = await prisma.webhookSubscription.deleteMany({
    where: {
      id: subscriptionId,
      userId,
    },
  });
  return result.count > 0;
}

/**
 * Toggle webhook subscription active state
 */
export async function toggleWebhookSubscription(
  subscriptionId: string,
  userId: string,
  isActive: boolean,
): Promise<boolean> {
  const result = await prisma.webhookSubscription.updateMany({
    where: {
      id: subscriptionId,
      userId,
    },
    data: {
      isActive,
      ...(isActive && { failCount: 0, lastError: null }), // Reset on re-enable
    },
  });
  return result.count > 0;
}
