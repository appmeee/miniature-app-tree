/**
 * Discord Adapter Factory
 * Creates DiscordAdapter instances and registers with the global registry.
 */

import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
} from "../../types";
import { DISCORD_CAPABILITIES } from "../../types";
import { registerAdapter } from "../../registry";
import { DiscordAdapter } from "./adapter";

/**
 * Factory for creating Discord adapter instances.
 */
export class DiscordAdapterFactory implements AdapterFactory {
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    return new DiscordAdapter(credentials);
  }
}

/**
 * Register the Discord adapter with the global registry.
 * Call this once at application startup.
 */
export function registerDiscordAdapter(): void {
  registerAdapter("DISCORD", new DiscordAdapterFactory(), DISCORD_CAPABILITIES);
}

/**
 * Create a Discord adapter instance directly (without registry).
 */
export function createDiscordAdapter(
  credentials: EncryptedCredentials,
): DiscordAdapter {
  return new DiscordAdapter(credentials);
}
