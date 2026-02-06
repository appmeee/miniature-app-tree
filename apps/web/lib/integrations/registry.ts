/**
 * Adapter Registry - Central registration and creation of integration adapters.
 * Enables dynamic discovery and easy addition of new integrations.
 */

import type { ChannelType } from "@prisma/client";
import type {
  AdapterFactory,
  EncryptedCredentials,
  IntegrationAdapter,
  ChannelCapabilities,
} from "./types";

/**
 * Registry for integration adapter factories.
 * Singleton pattern ensures consistent adapter creation across the application.
 */
export class AdapterRegistry {
  private static instance: AdapterRegistry | null = null;
  private factories = new Map<ChannelType, AdapterFactory>();
  private capabilities = new Map<ChannelType, ChannelCapabilities>();

  private constructor() {
    // Private constructor for singleton
  }

  /**
   * Get the singleton registry instance.
   */
  static getInstance(): AdapterRegistry {
    if (!AdapterRegistry.instance) {
      AdapterRegistry.instance = new AdapterRegistry();
    }
    return AdapterRegistry.instance;
  }

  /**
   * Reset the registry (for testing).
   */
  static resetInstance(): void {
    AdapterRegistry.instance = null;
  }

  /**
   * Register an adapter factory for a channel type.
   * @param type - The channel type to register
   * @param factory - Factory for creating adapter instances
   * @param capabilities - Capabilities declaration for this type
   */
  register(
    type: ChannelType,
    factory: AdapterFactory,
    capabilities: ChannelCapabilities,
  ): void {
    if (this.factories.has(type)) {
      console.warn(`Overwriting existing adapter factory for ${type}`);
    }
    this.factories.set(type, factory);
    this.capabilities.set(type, capabilities);
  }

  /**
   * Unregister an adapter factory.
   * @param type - The channel type to unregister
   */
  unregister(type: ChannelType): void {
    this.factories.delete(type);
    this.capabilities.delete(type);
  }

  /**
   * Create an adapter instance for a channel.
   * @param type - The channel type
   * @param channelId - Database channel ID
   * @param credentials - Encrypted credentials
   * @throws Error if no factory is registered for the type
   */
  create(
    type: ChannelType,
    channelId: string,
    credentials: EncryptedCredentials,
  ): IntegrationAdapter {
    const factory = this.factories.get(type);
    if (!factory) {
      throw new Error(
        `No adapter registered for channel type: ${type}. ` +
          `Available types: ${this.getSupportedTypes().join(", ")}`,
      );
    }
    return factory.create(channelId, credentials);
  }

  /**
   * Check if an adapter is registered for a channel type.
   */
  has(type: ChannelType): boolean {
    return this.factories.has(type);
  }

  /**
   * Get capabilities for a channel type.
   */
  getCapabilities(type: ChannelType): ChannelCapabilities | undefined {
    return this.capabilities.get(type);
  }

  /**
   * Get all registered channel types.
   */
  getSupportedTypes(): ChannelType[] {
    return Array.from(this.factories.keys());
  }

  /**
   * Get all registered types with their capabilities.
   */
  getAllCapabilities(): Map<ChannelType, ChannelCapabilities> {
    return new Map(this.capabilities);
  }

  /**
   * Find channel types that support a specific capability.
   */
  findByCapability(
    predicate: (capabilities: ChannelCapabilities) => boolean,
  ): ChannelType[] {
    const results: ChannelType[] = [];
    for (const [type, caps] of this.capabilities) {
      if (predicate(caps)) {
        results.push(type);
      }
    }
    return results;
  }
}

/**
 * Convenience function to get the global registry instance.
 */
export function getAdapterRegistry(): AdapterRegistry {
  return AdapterRegistry.getInstance();
}

/**
 * Convenience function to register an adapter.
 */
export function registerAdapter(
  type: ChannelType,
  factory: AdapterFactory,
  capabilities: ChannelCapabilities,
): void {
  getAdapterRegistry().register(type, factory, capabilities);
}

/**
 * Convenience function to create an adapter.
 */
export function createAdapter(
  type: ChannelType,
  channelId: string,
  credentials: EncryptedCredentials,
): IntegrationAdapter {
  return getAdapterRegistry().create(type, channelId, credentials);
}

/**
 * Check if an adapter type is supported.
 */
export function isAdapterSupported(type: ChannelType): boolean {
  return getAdapterRegistry().has(type);
}
