'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n/context';
import {
  CuteCheckIcon,
  CuteXIcon,
  CuteAlertTriangleIcon,
  CuteClockIcon,
  CuteInfoIcon,
} from '@/components/icons';
import type { WorldState } from '@/lib/world-model/types';
import type { ValidationResult, ValidatedCandidate } from '@/lib/autocomplete';

// =============================================================================
// V1 REALISM CONSTRAINTS
// =============================================================================

/**
 * V1 realism constraints for outcome prediction.
 * Avoids overfitting to predicted response times without sufficient data.
 */
const MIN_INTERACTIONS_FOR_PREDICTION = 5;
const MIN_CONFIDENCE_FOR_PRECISE_TIME = 0.7;

// =============================================================================
// TYPE DEFINITIONS
// =============================================================================

/** Element checklist item showing included/missing elements */
export interface ElementChecklistItem {
  /** Unique identifier for the element */
  id: string;
  /** Human-readable label for the element */
  label: string;
  /** Whether the element is included in the message */
  included: boolean;
  /** Priority level (1-5, 5 being highest) */
  priority: number;
  /** Optional description for more context */
  description?: string;
}

/** Warning with resolution options */
export interface Warning {
  /** Unique identifier for the warning */
  id: string;
  /** Warning message */
  message: string;
  /** Severity level */
  severity: 'low' | 'medium' | 'high';
  /** Whether the warning can be ignored */
  canIgnore: boolean;
  /** Resolution action type */
  resolutionType?: 'fix' | 'edit' | 'confirm';
  /** Callback to fix the warning */
  onFix?: () => void;
}

/** Response window prediction with confidence labeling */
export interface ResponseWindow {
  /** Predicted response time bucket */
  bucket: 'fast' | 'normal' | 'slow' | 'unknown';
  /** Confidence level in the prediction */
  confidence: 'high' | 'medium' | 'low';
  /** Display string for the user */
  display: string;
  /** Whether to show the prediction (based on data availability) */
  shouldShow: boolean;
}

/** Telemetry event types for the outcome preview */
export type OutcomePreviewTelemetryEvent =
  | 'preview_shown'
  | 'preview_dismissed'
  | 'warning_ignored'
  | 'warning_fixed'
  | 'warning_fix_triggered'
  | 'element_added'
  | 'send_clicked'
  | 'send_anyway_clicked'
  | 'cancel_clicked';

/** Telemetry callback for tracking user interactions */
export type OutcomePreviewTelemetryCallback = (
  event: OutcomePreviewTelemetryEvent,
  context: Record<string, unknown>
) => void;

/** Props for the OutcomePreview component */
export interface OutcomePreviewProps {
  /** Current world state */
  worldState: WorldState | null;
  /** Validation result from the autocomplete system */
  validationResult: ValidationResult | null;
  /** Best candidate for sending */
  candidate: ValidatedCandidate | null;
  /** Number of interactions with the recipient (for confidence calculation) */
  recipientInteractionCount: number;
  /** Whether the preview is visible */
  isVisible: boolean;
  /** Whether to use mobile (bottom sheet) or desktop (tooltip) mode */
  isMobile: boolean;
  /** Callback when user wants to send */
  onSend: () => void;
  /** Callback when user wants to send despite warnings */
  onSendAnyway: () => void;
  /** Callback when user cancels */
  onCancel: () => void;
  /** Callback for telemetry events */
  onTelemetry?: OutcomePreviewTelemetryCallback;
  /** Position for desktop tooltip (relative to send button) */
  position?: { x: number; y: number };
  /** Additional CSS classes */
  className?: string;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Builds the element checklist from validation result and world state.
 */
function buildChecklist(
  validationResult: ValidationResult | null,
  worldState: WorldState | null
): ElementChecklistItem[] {
  if (!validationResult || !worldState) {
    return [];
  }

  const items: ElementChecklistItem[] = [];

  // Check for candidates with validated metadata
  const candidate = validationResult.validatedCandidates[0];
  if (!candidate) {
    return items;
  }

  const { _validated } = candidate;

  // Add elements that are present
  _validated.elementsPresent.forEach((element, index) => {
    items.push({
      id: `present-${index}`,
      label: element,
      included: true,
      priority: 3,
    });
  });

  // Check intent required slots
  const { intent } = worldState;
  intent.missingSlots.forEach((slot, index) => {
    items.push({
      id: `missing-slot-${index}`,
      label: slot,
      included: false,
      priority: 4,
      description: 'Required for this message type',
    });
  });

  // Check for common elements based on intent
  if (intent.detectedGoal === 'schedule_meeting') {
    const hasTimeSlot = _validated.elementsPresent.some((e) =>
      e.toLowerCase().includes('time') || e.toLowerCase().includes('date')
    );
    if (!hasTimeSlot && !items.find((i) => i.label.toLowerCase().includes('time'))) {
      items.push({
        id: 'missing-time',
        label: 'Meeting time/date',
        included: false,
        priority: 5,
        description: 'Suggested for scheduling messages',
      });
    }
  }

  if (intent.detectedGoal === 'request_action') {
    const hasClearAsk = _validated.elementsPresent.some((e) =>
      e.toLowerCase().includes('request') || e.toLowerCase().includes('action')
    );
    if (!hasClearAsk && !items.find((i) => i.label.toLowerCase().includes('action'))) {
      items.push({
        id: 'missing-clear-ask',
        label: 'Clear action request',
        included: false,
        priority: 4,
        description: 'Helps ensure recipient understands what you need',
      });
    }
  }

  // Sort by priority (highest first) and included status
  return items.sort((a, b) => {
    if (a.included !== b.included) {
      return a.included ? -1 : 1;
    }
    return b.priority - a.priority;
  });
}

/**
 * Builds warnings from validation result and world state.
 */
function buildWarnings(
  validationResult: ValidationResult | null,
  worldState: WorldState | null,
  onFix?: (warningId: string) => void
): Warning[] {
  if (!validationResult || !worldState) {
    return [];
  }

  const warnings: Warning[] = [];

  // Add validation errors as warnings
  validationResult.errors.forEach((error, index) => {
    const severity =
      error.severity === 'block' ? 'high' : error.severity === 'downgrade' ? 'medium' : 'low';
    warnings.push({
      id: `error-${index}`,
      message: error.message,
      severity,
      canIgnore: error.severity !== 'block',
      resolutionType: 'edit',
      onFix: onFix ? () => onFix(`error-${index}`) : undefined,
    });
  });

  // Add validation warnings
  validationResult.warnings.forEach((warning, index) => {
    warnings.push({
      id: `warning-${index}`,
      message: warning.message,
      severity: 'low',
      canIgnore: true,
      resolutionType: 'confirm',
    });
  });

  // Check risk state
  const { risk } = worldState;
  if (risk.recipientRisk.isExternalDomain) {
    warnings.push({
      id: 'external-domain',
      message: 'Sending to external domain',
      severity: 'medium',
      canIgnore: true,
      resolutionType: 'confirm',
    });
  }

  if (risk.recipientRisk.isUnknownContact) {
    warnings.push({
      id: 'unknown-contact',
      message: 'Recipient not in your contacts',
      severity: 'low',
      canIgnore: true,
      resolutionType: 'confirm',
    });
  }

  if (risk.recipientRisk.isLargeGroup) {
    warnings.push({
      id: 'large-group',
      message: 'Message will be sent to a large group',
      severity: 'medium',
      canIgnore: true,
      resolutionType: 'confirm',
    });
  }

  // Check sensitivity flags
  if (risk.sensitivityFlags.containsPII) {
    warnings.push({
      id: 'contains-pii',
      message: 'Message may contain personal information',
      severity: 'medium',
      canIgnore: false,
      resolutionType: 'edit',
      onFix: onFix ? () => onFix('contains-pii') : undefined,
    });
  }

  if (risk.sensitivityFlags.containsFinancial) {
    warnings.push({
      id: 'contains-financial',
      message: 'Message contains financial information',
      severity: 'medium',
      canIgnore: true,
      resolutionType: 'confirm',
    });
  }

  // Sort by severity
  const severityOrder = { high: 0, medium: 1, low: 2 };
  return warnings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

/**
 * Computes the response window prediction with appropriate confidence labeling.
 */
function computeResponseWindow(
  worldState: WorldState | null,
  recipientInteractionCount: number
): ResponseWindow {
  if (!worldState) {
    return {
      bucket: 'unknown',
      confidence: 'low',
      display: 'Response time unknown',
      shouldShow: false,
    };
  }

  const { outcomeModel } = worldState;

  // Check if we have enough data to make a prediction
  if (recipientInteractionCount < MIN_INTERACTIONS_FOR_PREDICTION) {
    return {
      bucket: 'unknown',
      confidence: 'low',
      display: `Response time uncertain (${recipientInteractionCount} previous interactions)`,
      shouldShow: true,
    };
  }

  // Map outcome model bucket to our buckets
  const bucketMap: Record<string, 'fast' | 'normal' | 'slow' | 'unknown'> = {
    '<1h': 'fast',
    '1-4h': 'fast',
    '4-24h': 'normal',
    '1-3d': 'slow',
    '>3d': 'slow',
    unknown: 'unknown',
  };

  const bucket = bucketMap[outcomeModel.timeToResponse.bucket] ?? 'unknown';
  const modelConfidence = outcomeModel.timeToResponse.confidence;

  // Determine confidence level
  let confidence: 'high' | 'medium' | 'low';
  if (modelConfidence >= MIN_CONFIDENCE_FOR_PRECISE_TIME) {
    confidence = 'high';
  } else if (modelConfidence >= 0.4) {
    confidence = 'medium';
  } else {
    confidence = 'low';
  }

  // Build display string based on bucket and confidence
  const bucketLabels: Record<string, string> = {
    fast: 'Usually responds quickly',
    normal: 'Typically responds within a day',
    slow: 'May take a few days to respond',
    unknown: 'Response time uncertain',
  };

  const confidenceLabels: Record<string, string> = {
    high: 'high confidence',
    medium: 'based on limited data',
    low: 'low data',
  };

  const display = `${bucketLabels[bucket]} (${confidenceLabels[confidence]})`;

  return {
    bucket,
    confidence,
    display,
    shouldShow: true,
  };
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface ChecklistItemProps {
  item: ElementChecklistItem;
  onAdd?: () => void;
}

function ChecklistItem({ item, onAdd }: ChecklistItemProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 py-1.5 px-2 rounded-md',
        item.included ? 'bg-green-500/5' : 'bg-amber-500/5'
      )}
    >
      <div
        className={cn(
          'flex-shrink-0 w-4 h-4 rounded-full flex items-center justify-center',
          item.included
            ? 'bg-green-500/20 text-green-600 dark:text-green-400'
            : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
        )}
      >
        {item.included ? (
          <CuteCheckIcon className="w-3 h-3" />
        ) : (
          <CuteXIcon className="w-3 h-3" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <span
          className={cn(
            'text-sm',
            item.included ? 'text-foreground' : 'text-muted-foreground'
          )}
        >
          {item.label}
        </span>
        {item.description && !item.included && (
          <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
        )}
      </div>
      {!item.included && onAdd && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onAdd}
          className="h-6 px-2 text-xs text-brand-600 dark:text-brand-400 hover:bg-brand-500/10"
        >
          Add
        </Button>
      )}
    </div>
  );
}

interface WarningItemProps {
  warning: Warning;
  onFix?: () => void;
  onIgnore?: () => void;
}

function WarningItem({ warning, onFix, onIgnore }: WarningItemProps) {
  const severityColors = {
    high: 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400',
    medium: 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400',
    low: 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-400',
  };

  const iconColors = {
    high: 'text-red-500',
    medium: 'text-amber-500',
    low: 'text-blue-500',
  };

  return (
    <div
      className={cn(
        'flex items-start gap-2 p-2 rounded-lg border',
        severityColors[warning.severity]
      )}
    >
      <CuteAlertTriangleIcon className={cn('w-4 h-4 flex-shrink-0 mt-0.5', iconColors[warning.severity])} />
      <div className="flex-1 min-w-0">
        <p className="text-sm">{warning.message}</p>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        {warning.onFix && warning.resolutionType === 'fix' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onFix}
            className="h-6 px-2 text-xs"
          >
            Fix
          </Button>
        )}
        {warning.onFix && warning.resolutionType === 'edit' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onFix}
            className="h-6 px-2 text-xs"
          >
            Edit
          </Button>
        )}
        {warning.canIgnore && onIgnore && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onIgnore}
            className="h-6 px-2 text-xs opacity-60 hover:opacity-100"
          >
            Ignore
          </Button>
        )}
      </div>
    </div>
  );
}

interface ResponseWindowDisplayProps {
  responseWindow: ResponseWindow;
}

function ResponseWindowDisplay({ responseWindow }: ResponseWindowDisplayProps) {
  if (!responseWindow.shouldShow) {
    return null;
  }

  const bucketColors = {
    fast: 'text-green-600 dark:text-green-400',
    normal: 'text-blue-600 dark:text-blue-400',
    slow: 'text-amber-600 dark:text-amber-400',
    unknown: 'text-muted-foreground',
  };

  const confidenceOpacity = {
    high: 'opacity-100',
    medium: 'opacity-80',
    low: 'opacity-60',
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 p-2 rounded-lg bg-muted/50',
        confidenceOpacity[responseWindow.confidence]
      )}
    >
      <CuteClockIcon className={cn('w-4 h-4 flex-shrink-0', bucketColors[responseWindow.bucket])} />
      <span className={cn('text-sm', bucketColors[responseWindow.bucket])}>
        {responseWindow.display}
      </span>
      {responseWindow.confidence === 'low' && (
        <CuteInfoIcon className="w-3.5 h-3.5 text-muted-foreground" />
      )}
    </div>
  );
}

// =============================================================================
// DESKTOP TOOLTIP COMPONENT
// =============================================================================

interface DesktopTooltipProps {
  isVisible: boolean;
  position: { x: number; y: number };
  checklist: ElementChecklistItem[];
  warnings: Warning[];
  responseWindow: ResponseWindow;
  hasBlockingWarnings: boolean;
  onSend: () => void;
  onSendAnyway: () => void;
  onCancel: () => void;
  onWarningFix: (warningId: string) => void;
  onWarningIgnore: (warningId: string) => void;
  onElementAdd: (elementId: string) => void;
  className?: string;
}

function DesktopTooltip({
  isVisible,
  position,
  checklist,
  warnings,
  responseWindow,
  hasBlockingWarnings,
  onSend,
  onSendAnyway,
  onCancel,
  onWarningFix,
  onWarningIgnore,
  onElementAdd,
  className,
}: DesktopTooltipProps) {
  const { t } = useTranslation();

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.95 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          style={{
            position: 'fixed',
            left: position.x,
            top: position.y,
            transform: 'translateX(-100%)',
          }}
          className={cn(
            'w-80 max-h-96 overflow-hidden',
            'bg-white dark:bg-gray-900',
            'rounded-xl shadow-xl border border-border/50',
            'z-50',
            className
          )}
        >
          <div className="p-4 space-y-4 overflow-y-auto max-h-80">
            {/* Checklist Section */}
            {checklist.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  {t('compose.outcomePreview.checklist') || 'Message Elements'}
                </h4>
                <div className="space-y-1">
                  {checklist.slice(0, 5).map((item) => (
                    <ChecklistItem
                      key={item.id}
                      item={item}
                      onAdd={!item.included ? () => onElementAdd(item.id) : undefined}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Warnings Section */}
            {warnings.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                  {t('compose.outcomePreview.warnings') || 'Warnings'}
                </h4>
                <div className="space-y-2">
                  {warnings.map((warning) => (
                    <WarningItem
                      key={warning.id}
                      warning={warning}
                      onFix={() => onWarningFix(warning.id)}
                      onIgnore={warning.canIgnore ? () => onWarningIgnore(warning.id) : undefined}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Response Window */}
            <ResponseWindowDisplay responseWindow={responseWindow} />
          </div>

          {/* Actions Footer */}
          <div className="border-t border-border/50 p-3 bg-muted/30">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={onCancel}
                className="flex-1"
              >
                {t('common.cancel') || 'Cancel'}
              </Button>
              {warnings.length > 0 && !hasBlockingWarnings ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onSendAnyway}
                  className="flex-1"
                >
                  {t('compose.outcomePreview.sendAnyway') || 'Send anyway'}
                </Button>
              ) : null}
              <Button
                size="sm"
                onClick={onSend}
                disabled={hasBlockingWarnings}
                className="flex-1"
              >
                {t('common.send') || 'Send'}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// MOBILE BOTTOM SHEET COMPONENT
// =============================================================================

interface MobileBottomSheetProps {
  isVisible: boolean;
  checklist: ElementChecklistItem[];
  warnings: Warning[];
  responseWindow: ResponseWindow;
  hasBlockingWarnings: boolean;
  onSend: () => void;
  onSendAnyway: () => void;
  onCancel: () => void;
  onWarningFix: (warningId: string) => void;
  onWarningIgnore: (warningId: string) => void;
  onElementAdd: (elementId: string) => void;
  className?: string;
}

function MobileBottomSheet({
  isVisible,
  checklist,
  warnings,
  responseWindow,
  hasBlockingWarnings,
  onSend,
  onSendAnyway,
  onCancel,
  onWarningFix,
  onWarningIgnore,
  onElementAdd,
  className,
}: MobileBottomSheetProps) {
  const { t } = useTranslation();

  // Handle escape key
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isVisible) {
        onCancel();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isVisible, onCancel]);

  // Prevent body scroll when open
  React.useEffect(() => {
    if (isVisible) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isVisible]);

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-50">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/50"
            onClick={onCancel}
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className={cn(
              'absolute bottom-0 inset-x-0',
              'bg-white dark:bg-gray-950',
              'rounded-t-2xl shadow-2xl',
              'max-h-[85vh] overflow-hidden',
              className
            )}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-slate-300 dark:bg-gray-700 rounded-full" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-4 pb-3 border-b border-border/50">
              <h2 className="text-lg font-semibold">
                {t('compose.outcomePreview.title') || 'Before you send'}
              </h2>
              <Button variant="ghost" size="icon" onClick={onCancel}>
                <CuteXIcon className="h-5 w-5" />
              </Button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto max-h-[calc(85vh-180px)] p-4 space-y-5">
              {/* Checklist Section */}
              {checklist.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">
                    {t('compose.outcomePreview.checklist') || 'Message Elements'}
                  </h4>
                  <div className="space-y-2">
                    {checklist.map((item) => (
                      <ChecklistItem
                        key={item.id}
                        item={item}
                        onAdd={!item.included ? () => onElementAdd(item.id) : undefined}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Warnings Section */}
              {warnings.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">
                    {t('compose.outcomePreview.warnings') || 'Things to check'}
                  </h4>
                  <div className="space-y-2">
                    {warnings.map((warning) => (
                      <WarningItem
                        key={warning.id}
                        warning={warning}
                        onFix={() => onWarningFix(warning.id)}
                        onIgnore={warning.canIgnore ? () => onWarningIgnore(warning.id) : undefined}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Response Window */}
              {responseWindow.shouldShow && (
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">
                    {t('compose.outcomePreview.expectedResponse') || 'Expected Response'}
                  </h4>
                  <ResponseWindowDisplay responseWindow={responseWindow} />
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="border-t border-border/50 p-4 safe-area-bottom bg-muted/30">
              <div className="flex flex-col gap-2">
                <Button
                  size="lg"
                  onClick={onSend}
                  disabled={hasBlockingWarnings}
                  className="w-full"
                >
                  {t('common.send') || 'Send'}
                </Button>
                {warnings.length > 0 && !hasBlockingWarnings && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={onSendAnyway}
                    className="w-full"
                  >
                    {t('compose.outcomePreview.sendAnyway') || 'Send anyway'}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="lg"
                  onClick={onCancel}
                  className="w-full"
                >
                  {t('common.cancel') || 'Cancel'}
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

/**
 * OutcomePreview Component
 *
 * A pre-send confidence preview component that shows:
 * - Element checklist (included/missing elements)
 * - Warnings with resolution options
 * - Response window prediction with appropriate confidence labeling
 *
 * Desktop: Shows as a hover tooltip near the Send button
 * Mobile: Shows as a bottom sheet modal on Send tap
 *
 * V1 Realism Constraints:
 * - Requires minimum 5 interactions for response time predictions
 * - Requires 0.7 confidence for precise time estimates
 * - Shows appropriate uncertainty labels for low-data scenarios
 */
export function OutcomePreview({
  worldState,
  validationResult,
  candidate,
  recipientInteractionCount,
  isVisible,
  isMobile,
  onSend,
  onSendAnyway,
  onCancel,
  onTelemetry,
  position = { x: 0, y: 0 },
  className,
}: OutcomePreviewProps) {
  const [ignoredWarnings, setIgnoredWarnings] = React.useState<Set<string>>(new Set());

  // Callback for buildWarnings to set up onFix handlers
  // This enables the fix button functionality for warnings that support it
  const handleWarningFixTrigger = React.useCallback(
    (warningId: string) => {
      onTelemetry?.('warning_fix_triggered', { warningId });
      // Future: could trigger specific fix actions based on warningId
      // (e.g., scroll to problematic text, suggest edits)
    },
    [onTelemetry]
  );

  // Track preview shown
  React.useEffect(() => {
    if (isVisible) {
      onTelemetry?.('preview_shown', {
        isMobile,
        warningCount: buildWarnings(validationResult, worldState, handleWarningFixTrigger).length,
        checklistCount: buildChecklist(validationResult, worldState).length,
      });
    }
  }, [isVisible, isMobile, validationResult, worldState, onTelemetry, handleWarningFixTrigger]);

  // Build data
  const checklist = React.useMemo(
    () => buildChecklist(validationResult, worldState),
    [validationResult, worldState]
  );

  const allWarnings = React.useMemo(
    () => buildWarnings(validationResult, worldState, handleWarningFixTrigger),
    [validationResult, worldState, handleWarningFixTrigger]
  );

  // Filter out ignored warnings
  const warnings = React.useMemo(
    () => allWarnings.filter((w) => !ignoredWarnings.has(w.id)),
    [allWarnings, ignoredWarnings]
  );

  const responseWindow = React.useMemo(
    () => computeResponseWindow(worldState, recipientInteractionCount),
    [worldState, recipientInteractionCount]
  );

  const hasBlockingWarnings = React.useMemo(
    () => warnings.some((w) => w.severity === 'high' && !w.canIgnore),
    [warnings]
  );

  // Handlers
  const handleWarningFix = React.useCallback(
    (warningId: string) => {
      onTelemetry?.('warning_fixed', { warningId });
      // The actual fix action is handled by the warning's onFix callback
      const warning = warnings.find((w) => w.id === warningId);
      warning?.onFix?.();
    },
    [warnings, onTelemetry]
  );

  const handleWarningIgnore = React.useCallback(
    (warningId: string) => {
      onTelemetry?.('warning_ignored', { warningId });
      setIgnoredWarnings((prev) => new Set(prev).add(warningId));
    },
    [onTelemetry]
  );

  const handleElementAdd = React.useCallback(
    (elementId: string) => {
      onTelemetry?.('element_added', { elementId });
      // Element addition would trigger re-composition
    },
    [onTelemetry]
  );

  const handleSend = React.useCallback(() => {
    onTelemetry?.('send_clicked', {
      warningsIgnored: ignoredWarnings.size,
      warningsRemaining: warnings.length,
    });
    onSend();
  }, [onSend, ignoredWarnings.size, warnings.length, onTelemetry]);

  const handleSendAnyway = React.useCallback(() => {
    onTelemetry?.('send_anyway_clicked', {
      warningsIgnored: ignoredWarnings.size,
      warningsRemaining: warnings.length,
    });
    onSendAnyway();
  }, [onSendAnyway, ignoredWarnings.size, warnings.length, onTelemetry]);

  const handleCancel = React.useCallback(() => {
    onTelemetry?.('cancel_clicked', {});
    onCancel();
  }, [onCancel, onTelemetry]);

  // Render appropriate variant
  if (isMobile) {
    return (
      <MobileBottomSheet
        isVisible={isVisible}
        checklist={checklist}
        warnings={warnings}
        responseWindow={responseWindow}
        hasBlockingWarnings={hasBlockingWarnings}
        onSend={handleSend}
        onSendAnyway={handleSendAnyway}
        onCancel={handleCancel}
        onWarningFix={handleWarningFix}
        onWarningIgnore={handleWarningIgnore}
        onElementAdd={handleElementAdd}
        className={className}
      />
    );
  }

  return (
    <DesktopTooltip
      isVisible={isVisible}
      position={position}
      checklist={checklist}
      warnings={warnings}
      responseWindow={responseWindow}
      hasBlockingWarnings={hasBlockingWarnings}
      onSend={handleSend}
      onSendAnyway={handleSendAnyway}
      onCancel={handleCancel}
      onWarningFix={handleWarningFix}
      onWarningIgnore={handleWarningIgnore}
      onElementAdd={handleElementAdd}
      className={className}
    />
  );
}

// =============================================================================
// HOOK FOR INTEGRATION
// =============================================================================

/**
 * Hook for managing OutcomePreview state.
 * Provides a simple API for showing/hiding the preview and handling actions.
 */
export function useOutcomePreview(options?: {
  onTelemetry?: OutcomePreviewTelemetryCallback;
}) {
  const [isVisible, setIsVisible] = React.useState(false);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const sendButtonRef = React.useRef<HTMLButtonElement | null>(null);

  const show = React.useCallback((buttonRef?: React.RefObject<HTMLButtonElement | null>) => {
    // Use provided buttonRef or fall back to previously cached ref
    const targetRef = buttonRef?.current || sendButtonRef.current;
    if (targetRef) {
      if (buttonRef?.current) {
        sendButtonRef.current = buttonRef.current;
      }
      const rect = targetRef.getBoundingClientRect();
      setPosition({
        x: rect.left - 8,
        y: rect.top,
      });
    }
    setIsVisible(true);
  }, []);

  const hide = React.useCallback(() => {
    setIsVisible(false);
  }, []);

  const toggle = React.useCallback(
    (buttonRef?: React.RefObject<HTMLButtonElement | null>) => {
      if (isVisible) {
        hide();
      } else {
        show(buttonRef);
      }
    },
    [isVisible, show, hide]
  );

  return {
    isVisible,
    position,
    show,
    hide,
    toggle,
    onTelemetry: options?.onTelemetry,
  };
}

/**
 * Export default for convenience
 */
export default OutcomePreview;
