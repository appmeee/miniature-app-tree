/**
 * Capability Registry
 *
 * Central registry for all agent capabilities. Manages registration,
 * discovery, and lookup of capabilities.
 *
 * Uses lazy initialization to avoid loading heavy AI SDKs at import time,
 * which reduces memory usage during build and improves cold start times.
 */

import type { AgentAction } from "@prisma/client";
import type { AgentCapability } from "../core/types";

// Only import the lightweight respond capability statically
// Heavy AI capabilities (prioritize, summarize) are loaded dynamically
import { respondCapability } from "./respond";

/**
 * Registry for all agent capabilities
 */
class CapabilityRegistry {
  private capabilities: Map<AgentAction, AgentCapability> = new Map();
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize the registry with all default capabilities
   * Uses dynamic imports for heavy AI capabilities
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.doInitialize();
    return this.initPromise;
  }

  private async doInitialize(): Promise<void> {
    // Register lightweight capabilities first
    this.register(respondCapability);

    // Dynamically import heavy AI capabilities to reduce bundle size
    try {
      const [{ prioritizeCapability }, { summarizeCapability }] =
        await Promise.all([import("./prioritize"), import("./summarize")]);
      this.register(prioritizeCapability);
      this.register(summarizeCapability);
    } catch (error) {
      console.error(
        "[CapabilityRegistry] Failed to load AI capabilities:",
        error,
      );
    }

    // Future capabilities:
    // this.register(scheduleCapability);
    // this.register(labelCapability);

    this.initialized = true;
  }

  /**
   * Synchronous initialization for backwards compatibility
   * Only registers the respond capability (no AI)
   */
  initializeSync(): void {
    if (this.initialized) return;
    this.register(respondCapability);
    // Note: AI capabilities loaded async via ensureInitialized()
  }

  /**
   * Register a capability
   */
  register(capability: AgentCapability): void {
    if (this.capabilities.has(capability.action)) {
      console.warn(
        `[CapabilityRegistry] Overwriting capability for action: ${capability.action}`,
      );
    }
    this.capabilities.set(capability.action, capability);
  }

  /**
   * Get a capability by action
   */
  get(action: AgentAction): AgentCapability | undefined {
    if (!this.initialized) {
      this.initialize();
    }
    return this.capabilities.get(action);
  }

  /**
   * Get all registered capabilities
   */
  getAll(): AgentCapability[] {
    if (!this.initialized) {
      this.initialize();
    }
    return Array.from(this.capabilities.values());
  }

  /**
   * Check if a capability is registered
   */
  has(action: AgentAction): boolean {
    if (!this.initialized) {
      this.initialize();
    }
    return this.capabilities.has(action);
  }

  /**
   * Unregister a capability
   */
  unregister(action: AgentAction): boolean {
    return this.capabilities.delete(action);
  }

  /**
   * Clear all capabilities (useful for testing)
   */
  clear(): void {
    this.capabilities.clear();
    this.initialized = false;
  }
}

// Export singleton instance
export const capabilityRegistry = new CapabilityRegistry();

// Initialize on import
capabilityRegistry.initialize();
