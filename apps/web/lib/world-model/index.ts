/**
 * World Model Module
 *
 * Event-sourced state management for the intelligent auto-complete system.
 *
 * Architecture:
 * - Types: Core type definitions for WorldState and events
 * - Event Log: Append-only event store for observations and inferences
 * - State Machine: Pure functions for state transitions
 * - State: High-level API for state access with caching
 *
 * @module world-model
 */

// Type exports
export * from './types';

// Event log
export { EventLog, eventLog } from './event-log';
export type { EventLogConfig, AppendResult, QueryOptions } from './event-log';

// State machine
export {
  applyEvent,
  applyEvents,
  createInitialState,
  updateComposition,
  updateRecipient,
  addOpenLoop,
  resolveOpenLoop,
  addCommitment,
  addEntity,
  recomputeUncertainty,
  recomputeRisk,
} from './state-machine';
export type { TransitionResult, StateEffect } from './state-machine';

// State management
export {
  getState,
  getStateIfExists,
  applyEventToState,
  invalidateCache,
  invalidateUserCache,
  persistProjection,
  rebuildState,
  initializeStateManager,
  shutdownStateManager,
  getCacheStats,
  getStateVersion,
  computeStateHash,
} from './state';
