/**
 * Gmail Adapter Factory
 * Creates GmailAdapter instances and registers with the global registry.
 */

import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
} from "../../types";
import { GMAIL_CAPABILITIES } from "../../types";
import { registerAdapter } from "../../registry";
import { GmailAdapter } from "./adapter";

/**
 * Factory for creating Gmail adapter instances.
 */
export class GmailAdapterFactory implements AdapterFactory {
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    return new GmailAdapter(credentials);
  }
}

/**
 * Register the Gmail adapter with the global registry.
 * Call this once at application startup.
 */
export function registerGmailAdapter(): void {
  registerAdapter("GMAIL", new GmailAdapterFactory(), GMAIL_CAPABILITIES);
}

/**
 * Create a Gmail adapter instance directly (without registry).
 */
export function createGmailAdapter(
  credentials: EncryptedCredentials,
): GmailAdapter {
  return new GmailAdapter(credentials);
}
