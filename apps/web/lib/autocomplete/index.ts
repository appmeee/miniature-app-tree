/**
 * Autocomplete Module
 *
 * Intelligent auto-complete system powered by the world model.
 * Provides context-aware completions with policy constraints and privacy protection.
 *
 * Architecture:
 * - Generation Spec: Builds structured LLM input from WorldState
 * - Privacy Filter: Redacts PII before sending to LLM
 * - Policy Engine: Applies channel/user constraints
 *
 * @module autocomplete
 */

// =============================================================================
// GENERATION SPEC
// =============================================================================

export {
  buildGenerationSpec,
  buildGenerationSpecSync,
  generateRequestId,
  computeSpecHash,
} from "./generation-spec";

export type {
  GenerationSpec,
  RequiredElement,
  ForbiddenElement,
} from "./generation-spec";

// =============================================================================
// PRIVACY FILTER
// =============================================================================

export {
  detectPII,
  redactPII,
  redactCompositionContext,
  redactRecipientData,
  containsPII,
  redactObjectPII,
  getSensitivityLevel,
  isSensitiveField,
} from "./privacy-filter";

export type {
  PIIType,
  PIIDetectionResult,
  RedactionResult,
  CompositionRedactionResult,
  RecipientRedactionResult,
} from "./privacy-filter";

// =============================================================================
// POLICY ENGINE
// =============================================================================

export {
  PolicyEngine,
  createDefaultPolicyEngine,
  getDefaultConstraints,
  checkPolicyCompliance,
  isValidUserPolicy,
  isValidChannelPolicy,
  DEFAULT_CHANNEL_POLICIES,
  DEFAULT_USER_POLICY,
} from "./policy-engine";

export type {
  PolicyConstraints,
  PolicyViolation,
  MergedPolicy,
} from "./policy-engine";

// =============================================================================
// REQUEST CONTROLLER
// =============================================================================

export {
  RequestController,
  RegenerationController,
  RequestQueue,
  requestController,
  createRequestController,
  createRegenerationController,
  createRequestQueue,
  isResponseStale,
  computeQuickSpecHash,
} from "./request-controller";

export type {
  RequestControllerConfig,
  RequestHandle,
  PendingRequest,
  DismissalReason,
  LLMResponse,
  LLMResponseMeta,
  CompletionCandidate,
} from "./request-controller";

// =============================================================================
// OUTPUT VALIDATOR
// =============================================================================

export {
  OutputValidator,
  outputValidator,
  validateLLMOutput,
  scanForForbidden,
  scanForElements,
  checkLengthConstraints,
  detectPIILeak,
  detectUnverifiedClaims,
  ERROR_SEVERITY,
} from "./validator";

export type {
  ValidationResult,
  ValidationError,
  ValidationWarning,
  ValidatedCandidate,
  ValidatedMetadata,
  CompletionCandidateWithLLMReported,
  ErrorCode,
  ErrorSeverity,
} from "./validator";

// =============================================================================
// LLM CLIENT
// =============================================================================

export {
  LLMClient,
  llmClient,
  createLLMClient,
  buildPrompt,
  parseResponse,
} from "./llm-client";

export type {
  LLMClientConfig,
  GenerationOptions,
  RiskFlag,
  Assumption,
  ActionType,
  ActionProposal,
  PartialResponse,
} from "./llm-client";

// =============================================================================
// MODE SELECTOR
// =============================================================================

export {
  ModeSelector,
  modeSelector,
  createModeSelector,
  selectUIMode,
  shouldShowGhostText,
  getGhostTextBlockReason,
  hasDisplayableResult,
  getBestCandidate,
  DEFAULT_MODE_SELECTOR_CONFIG,
} from "./mode-selector";

export type {
  ModeSelectorConfig,
  UIModeType,
  DropdownVariant,
  NudgeVariant,
  GhostTextMode,
  DropdownMode,
  NudgeMode,
  NoneMode,
  UIMode,
  NudgeAction,
  AmbiguousEntity,
  ModeSelectorResult,
  ModeSelectorDiagnostics,
  ConditionCheck,
} from "./mode-selector";

// =============================================================================
// GHOST TEXT REGENERATION CONTROLLER
// =============================================================================

export {
  GhostTextRegenerationController,
  ghostTextRegenerationController,
  createGhostTextRegenerationController,
  isUserRejection,
  isSuccessfulCompletion,
  isErrorDismissal,
  calculateAcceptanceRate,
  summarizeDismissals,
  DEFAULT_GHOST_TEXT_REGENERATION_CONFIG,
} from "./regeneration-controller";

export type {
  GhostTextDismissalReason,
  DismissalEvent,
  TelemetryEventType as RegenerationTelemetryEventType,
  TelemetryEvent as RegenerationTelemetryEvent,
  TelemetryCallback,
  GhostTextRegenerationConfig,
  EditorState,
  RegenerationCheckResult,
} from "./regeneration-controller";

// =============================================================================
// TELEMETRY
// =============================================================================

export {
  AutocompleteTelemetry,
  autocompleteTelemetry,
  createAutocompleteTelemetry,
  createProductionTelemetry,
  createNoopTelemetry,
  ConsoleTelemetrySink,
  ApiTelemetrySink,
  NoopTelemetrySink,
  aggregateStatistics,
  DEFAULT_TELEMETRY_CONFIG,
} from "./telemetry";

export type {
  TelemetryConfig,
  TelemetrySink,
  TelemetryEvent,
  TelemetryEventType,
  AutocompleteTelemetryEvent,
  RequestStartedEvent,
  RequestCompletedEvent,
  RequestCancelledEvent,
  RequestErrorEvent,
  ResponseReceivedEvent,
  ResponseDiscardedEvent,
  ValidationCompletedEvent,
  ModeSelectedEvent,
  TelemetryStatistics,
  EarlyTelemetry,
} from "./telemetry";

// =============================================================================
// ANALYTICS
// =============================================================================

export {
  AutocompleteAnalytics,
  autocompleteAnalytics,
  createAutocompleteAnalytics,
  computeModificationPercentage,
  determineModificationType,
  durationToMs,
  hours,
  days,
  minutes,
  DEFAULT_ANALYTICS_CONFIG,
} from "./analytics";

export type {
  ChannelType,
  Duration,
  SuggestionLifecycleState,
  SuggestionShownEvent,
  SuggestionAcceptedEvent,
  SuggestionModifiedEvent,
  SuggestionRejectedEvent,
  SuggestionLifecycleEvent,
  AcceptanceMetrics,
  LatencyMetrics,
  LatencyBucket,
  DowngradeMetrics,
  BlockReasonDistribution,
  ThresholdRecommendation,
  DowngradeEvent,
  BlockEvent,
  DashboardExport,
  AnalyticsPipeline,
  AnalyticsConfig,
} from "./analytics";

// =============================================================================
// LEARNING
// =============================================================================

export {
  AutocompleteLearningEngine,
  learningEngine,
  createLearningEngine,
  createTestLearningEngine,
  getEffectiveThreshold,
  createCompletionFeedback,
  calculateEditDistance,
  applyTemporalDecay,
  DEFAULT_LEARNING_CONFIG,
} from "./learning";

export type {
  LearningEngine,
  LearningEngineConfig,
  CompletionFeedback,
  ToneType,
  LearnedPreferences,
  RecipientModel,
  AdaptiveThresholds,
  AcceptanceMetrics as LearningAcceptanceMetrics,
  ChannelMetrics as LearningChannelMetrics,
  ModeMetrics as LearningModeMetrics,
  ConfidenceBucketMetrics,
  LearningExport,
  AggregatedPreferences,
  RecipientModelSummary,
  ThresholdHistoryEntry,
  FeatureImportance,
} from "./learning";
