/**
 * Agent Framework
 *
 * Main entry point for the agentic system. Exports all public APIs.
 */

// Core
export {
  orchestrator,
  createOrchestrator,
  AgentOrchestrator,
} from "./core/orchestrator";
export type {
  AgentEvent,
  AgentContext,
  AgentDecision,
  AgentActionPayload,
  ActionResult,
  AgentCapability,
  PlatformAdapter,
  SafetyValidator,
  SafetyValidationResult,
  AgentEventType,
  AgentEmittedEvent,
  ConversationMessage,
  CrossPlatformContext,
  CrossPlatformConversation,
  RelationshipSignals,
} from "./core/types";

// Context
export { contextManager, ContextManager } from "./context/manager";
export { buildCrossPlatformContext } from "./context/cross-platform";
export type {
  BuildCrossPlatformContextInput,
  BuildCrossPlatformContextOptions,
} from "./context/cross-platform";

// Decision
export { decisionEngine, DecisionEngine } from "./decision/engine";
export {
  evaluateModeRules,
  evaluateContactRules,
  evaluatePlatformRules,
  getConfidenceThresholds,
} from "./decision/rules";

// Actions
export { actionExecutor, ActionExecutor } from "./action/executor";
export {
  queueForApproval,
  approveAction,
  rejectAction,
  getPendingActions,
  expirePendingActions,
  batchApprove,
  batchReject,
} from "./action/confirmation";

// Capabilities
export { capabilityRegistry } from "./capabilities/registry";
export { respondCapability, RespondCapability } from "./capabilities/respond";
export {
  extractCommitments,
  extractCommitmentsFromMessages,
  mergeCommitments,
  hasCommitments,
  formatCommitmentsSummary,
} from "./capabilities/commitment-tracker";
export type { CommitmentExtraction } from "./capabilities/commitment-tracker";

// Safety
export {
  safetyGuard,
  SafetyGuard,
  createSafetyGuard,
  ConfidenceValidator,
  RateLimitValidator,
  OperatingHoursValidator,
  ContentValidator,
  ContactRuleValidator,
} from "./safety/guard";
export type { SafetyCheckResult } from "./safety/guard";
