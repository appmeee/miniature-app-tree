/**
 * Slack Adapter Factory
 * Creates SlackAdapter instances and registers with the global registry.
 */

import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
} from "../../types";
import { SLACK_CAPABILITIES } from "../../types";
import { registerAdapter } from "../../registry";
import { SlackAdapter } from "./adapter";

/**
 * Factory for creating Slack adapter instances.
 */
export class SlackAdapterFactory implements AdapterFactory {
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    return new SlackAdapter(credentials);
  }
}

/**
 * Register the Slack adapter with the global registry.
 * Call this once at application startup.
 */
export function registerSlackAdapter(): void {
  registerAdapter("SLACK", new SlackAdapterFactory(), SLACK_CAPABILITIES);
}

/**
 * Create a Slack adapter instance directly (without registry).
 */
export function createSlackAdapter(
  credentials: EncryptedCredentials,
): SlackAdapter {
  return new SlackAdapter(credentials);
}
