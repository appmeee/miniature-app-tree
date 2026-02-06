/**
 * Teams Adapter Factory
 * Creates TeamsAdapter instances and registers with the global registry.
 */

import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
} from "../../types";
import { TEAMS_CAPABILITIES } from "../../types";
import { registerAdapter } from "../../registry";
import { TeamsAdapter } from "./adapter";

/**
 * Factory for creating Teams adapter instances.
 */
export class TeamsAdapterFactory implements AdapterFactory {
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    return new TeamsAdapter(credentials);
  }
}

/**
 * Register the Teams adapter with the global registry.
 * Call this once at application startup.
 */
export function registerTeamsAdapter(): void {
  registerAdapter("TEAMS", new TeamsAdapterFactory(), TEAMS_CAPABILITIES);
}

/**
 * Create a Teams adapter instance directly (without registry).
 */
export function createTeamsAdapter(
  credentials: EncryptedCredentials,
): TeamsAdapter {
  return new TeamsAdapter(credentials);
}
