/**
 * Capability Registry
 *
 * Central registry for all agent capabilities. Manages registration,
 * discovery, and lookup of capabilities.
 */

import type { AgentAction } from '@prisma/client';
import type { AgentCapability } from '../core/types';
import { respondCapability } from './respond';
import { prioritizeCapability } from './prioritize';
import { summarizeCapability } from './summarize';

/**
 * Registry for all agent capabilities
 */
class CapabilityRegistry {
  private capabilities: Map<AgentAction, AgentCapability> = new Map();
  private initialized = false;

  /**
   * Initialize the registry with all default capabilities
   */
  initialize(): void {
    if (this.initialized) return;

    // Register built-in capabilities
    this.register(respondCapability);
    this.register(prioritizeCapability);
    this.register(summarizeCapability);

    // Future capabilities:
    // this.register(scheduleCapability);
    // this.register(labelCapability);

    this.initialized = true;
  }

  /**
   * Register a capability
   */
  register(capability: AgentCapability): void {
    if (this.capabilities.has(capability.action)) {
      console.warn(
        `[CapabilityRegistry] Overwriting capability for action: ${capability.action}`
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
