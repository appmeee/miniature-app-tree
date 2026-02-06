/**
 * Outlook Adapter Factory
 * Creates OutlookAdapter instances and registers with the global registry.
 */

import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
} from "../../types";
import { OUTLOOK_CAPABILITIES } from "../../types";
import { registerAdapter } from "../../registry";
import { OutlookAdapter } from "./adapter";

/**
 * Factory for creating Outlook adapter instances.
 */
export class OutlookAdapterFactory implements AdapterFactory {
  create(
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    return new OutlookAdapter(credentials);
  }
}

/**
 * Register the Outlook adapter with the global registry.
 * Call this once at application startup.
 */
export function registerOutlookAdapter(): void {
  registerAdapter("OUTLOOK", new OutlookAdapterFactory(), OUTLOOK_CAPABILITIES);
}

/**
 * Create an Outlook adapter instance directly (without registry).
 */
export function createOutlookAdapter(
  credentials: EncryptedCredentials,
): OutlookAdapter {
  return new OutlookAdapter(credentials);
}
