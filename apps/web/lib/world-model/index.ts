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
export * from "./types";

// Event log
export { EventLog, eventLog } from "./event-log";
export type { EventLogConfig, AppendResult, QueryOptions } from "./event-log";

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
} from "./state-machine";
export type { TransitionResult, StateEffect } from "./state-machine";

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
} from "./state";

// Observers (Phase 2)
export {
  MessageObserver,
  messageObserver,
  initializeMessageObserver,
  CalendarObserver,
  calendarObserver,
  initializeCalendarObserver,
  TypingObserver,
  typingObserver,
  initializeTypingObserver,
  initializeAllObservers,
  disposeAllObservers,
} from "./observers";
export type {
  MessageObserverConfig,
  CalendarObserverConfig,
  CalendarSyncResult,
  AvailabilityWindow,
  TypingObserverConfig,
} from "./observers";

// Normalizers (Phase 2)
export {
  normalizeMessage,
  denormalizeMessage,
  normalizeMessages,
  getNormalizer,
  hasNormalizer,
  getSupportedChannels,
  SlackNormalizer,
  EmailNormalizer,
  DiscordNormalizer,
  IMessageNormalizer,
  MatrixNormalizer,
} from "./normalizers";
export type {
  NormalizedMessage,
  MessageNormalizer,
  MessageParticipant,
  MessageAttachment,
  MessageContent,
} from "./normalizers";

// Inference (Phase 3)
export {
  // Entity extraction
  EntityExtractor,
  entityExtractor,
  extractEntities,
  // Obligation detection
  ObligationDetector,
  obligationDetector,
  detectOpenLoops,
  detectCommitments,
  extractDueDate,
  detectUrgency,
  // Intent classification
  IntentClassifier,
  intentClassifier,
  classifyIntent,
  extractSlots,
  getSupportedActions,
  detectIntent,
  // Grounding (coreference)
  GroundingResolver,
  groundingResolver,
  resolveGrounding,
  // Rules engine
  RuleEngine,
  ruleEngine,
  applyRules,
  extractTimeExpressions,
  parseRelativeTime,
  extractCommitmentPhrases,
  hasCommitmentLanguage,
  hasTimeExpressions,
  hasSchedulingIntent,
  extractMeetingTime,
  // Unified inference pipeline
  runInference,
  runLightInference,
  hasSchedulingContent,
} from "./inference";
export type {
  InferenceResult,
  ConversationContext,
  FullInferenceResult,
  TimePattern,
  TimeExpression,
  CommitmentPattern,
  CommitmentPhrase,
  RuleExtractionResult,
} from "./inference";
