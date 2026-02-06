"use client";

/**
 * ConversationInsights Component
 *
 * Displays AI-generated insights for message threads including:
 * - Priority assessment with visual indicators
 * - Urgency signals
 * - Conversation summary with key points
 * - Extracted information (dates, names, amounts)
 *
 * Design: Editorial/data-dense aesthetic with clear hierarchy
 */

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  CuteChevronDownIcon,
  CuteChevronRightIcon,
  CuteAlertIcon,
  CuteClockIcon,
  CuteCalendarIcon,
  CuteUserIcon,
  CuteDollarSignIcon,
  CuteTagIcon,
  CuteCheckCircleIcon,
  CuteArrowUpRightIcon,
  CuteZapIcon,
  CuteSparklesIcon,
  CuteTrendingUpIcon,
  CuteTrendingDownIcon,
  CuteMinusIcon,
  CuteFileIcon,
  CuteTargetIcon,
  CuteLightbulbIcon,
} from "@/components/icons/cute-icons";
import type {
  PriorityLevel,
  PrioritizeOutput,
} from "@/lib/agent/capabilities/prioritize";
import type {
  SummarizeOutput,
  ActionItem,
} from "@/lib/agent/capabilities/summarize";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface ConversationInsightsProps {
  /** Priority data from the agent */
  priority?: PrioritizeOutput;
  /** Summary data from the agent */
  summary?: SummarizeOutput;
  /** Whether insights are still loading */
  isLoading?: boolean;
  /** Compact mode for sidebar integration */
  compact?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Callback when user clicks on an action item */
  onActionItemClick?: (item: ActionItem) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// PRIORITY CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const PRIORITY_CONFIG: Record<
  PriorityLevel,
  {
    label: string;
    color: string;
    bgColor: string;
    borderColor: string;
    icon: React.ReactNode;
    pulse?: boolean;
  }
> = {
  CRITICAL: {
    label: "Critical",
    color: "text-red-500 dark:text-red-400",
    bgColor: "bg-red-500/10 dark:bg-red-500/20",
    borderColor: "border-red-500/30",
    icon: <CuteAlertIcon className="h-3.5 w-3.5" />,
    pulse: true,
  },
  HIGH: {
    label: "High",
    color: "text-orange-500 dark:text-orange-400",
    bgColor: "bg-orange-500/10 dark:bg-orange-500/20",
    borderColor: "border-orange-500/30",
    icon: <CuteZapIcon className="h-3.5 w-3.5" />,
  },
  MEDIUM: {
    label: "Medium",
    color: "text-yellow-600 dark:text-yellow-400",
    bgColor: "bg-yellow-500/10 dark:bg-yellow-500/20",
    borderColor: "border-yellow-500/30",
    icon: <CuteClockIcon className="h-3.5 w-3.5" />,
  },
  LOW: {
    label: "Low",
    color: "text-blue-500 dark:text-blue-400",
    bgColor: "bg-blue-500/10 dark:bg-blue-500/20",
    borderColor: "border-blue-500/30",
    icon: <CuteMinusIcon className="h-3.5 w-3.5" />,
  },
  DEFER: {
    label: "Defer",
    color: "text-slate-500 dark:text-slate-400",
    bgColor: "bg-slate-500/10 dark:bg-slate-500/20",
    borderColor: "border-slate-500/30",
    icon: <CuteClockIcon className="h-3.5 w-3.5" />,
  },
};

const SENTIMENT_CONFIG: Record<
  string,
  {
    label: string;
    icon: React.ReactNode;
    color: string;
  }
> = {
  positive: {
    label: "Positive",
    icon: <CuteTrendingUpIcon className="h-3 w-3" />,
    color: "text-emerald-500",
  },
  negative: {
    label: "Negative",
    icon: <CuteTrendingDownIcon className="h-3 w-3" />,
    color: "text-red-500",
  },
  neutral: {
    label: "Neutral",
    icon: <CuteMinusIcon className="h-3 w-3" />,
    color: "text-slate-400",
  },
  mixed: {
    label: "Mixed",
    icon: <CuteSparklesIcon className="h-3 w-3" />,
    color: "text-purple-500",
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

function PriorityBadge({
  priority,
  score,
  showScore = true,
}: {
  priority: PriorityLevel;
  score: number;
  showScore?: boolean;
}) {
  const config = PRIORITY_CONFIG[priority];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border",
        config.bgColor,
        config.borderColor,
        config.pulse && "animate-pulse",
      )}
    >
      <span className={config.color}>{config.icon}</span>
      <span className={cn("text-xs font-semibold tracking-wide", config.color)}>
        {config.label.toUpperCase()}
      </span>
      {showScore && (
        <span className={cn("text-[10px] font-mono opacity-70", config.color)}>
          {score}%
        </span>
      )}
    </div>
  );
}

function CollapsibleSection({
  title,
  icon,
  children,
  defaultOpen = true,
  count,
  badge,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  count?: number;
  badge?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-border/50 first:border-t-0">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full flex items-center gap-2 py-2.5 px-1 text-left",
          "hover:bg-accent/30 transition-colors rounded-sm",
          "group",
        )}
      >
        <span className="text-muted-foreground group-hover:text-foreground transition-colors">
          {isOpen ? (
            <CuteChevronDownIcon className="h-3.5 w-3.5" />
          ) : (
            <CuteChevronRightIcon className="h-3.5 w-3.5" />
          )}
        </span>
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-medium text-foreground uppercase tracking-wider">
          {title}
        </span>
        {count !== undefined && count > 0 && (
          <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {count}
          </span>
        )}
        {badge && <span className="ml-auto">{badge}</span>}
      </button>
      {isOpen && (
        <div className="pb-3 pl-6 pr-1 animate-in slide-in-from-top-1 duration-200">
          {children}
        </div>
      )}
    </div>
  );
}

function UrgencyIndicatorList({ indicators }: { indicators: string[] }) {
  if (!indicators.length) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {indicators.map((indicator, i) => (
        <Badge
          key={i}
          variant="outline"
          className={cn(
            "text-[10px] font-normal bg-muted/50 border-border/50",
            "hover:bg-muted transition-colors cursor-default",
          )}
        >
          {indicator}
        </Badge>
      ))}
    </div>
  );
}

function ActionItemRow({
  item,
  onClick,
}: {
  item: ActionItem;
  onClick?: () => void;
}) {
  const priorityColors = {
    high: "bg-red-500",
    medium: "bg-yellow-500",
    low: "bg-blue-500",
  };

  return (
    <div
      className={cn(
        "group flex items-start gap-2 p-2 rounded-md",
        "bg-muted/30 hover:bg-muted/50 transition-colors",
        onClick && "cursor-pointer",
      )}
      onClick={onClick}
    >
      <div
        className={cn(
          "w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0",
          priorityColors[item.priority],
        )}
      />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">
          {item.description}
        </p>
        <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
          {item.assignee && (
            <span className="flex items-center gap-0.5">
              <CuteUserIcon className="h-2.5 w-2.5" />
              {item.assignee}
            </span>
          )}
          {item.deadline && (
            <span className="flex items-center gap-0.5">
              <CuteCalendarIcon className="h-2.5 w-2.5" />
              {item.deadline}
            </span>
          )}
        </div>
      </div>
      {onClick && (
        <CuteArrowUpRightIcon className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </div>
  );
}

function ExtractedInfoSection({
  extractedInfo,
}: {
  extractedInfo: NonNullable<PrioritizeOutput["extractedInfo"]>;
}) {
  const sections = [
    {
      key: "dates",
      icon: <CuteCalendarIcon className="h-3 w-3" />,
      label: "Dates",
      items: extractedInfo.dates,
    },
    {
      key: "names",
      icon: <CuteUserIcon className="h-3 w-3" />,
      label: "People",
      items: extractedInfo.names,
    },
    {
      key: "amounts",
      icon: <CuteDollarSignIcon className="h-3 w-3" />,
      label: "Amounts",
      items: extractedInfo.amounts,
    },
    {
      key: "topics",
      icon: <CuteTagIcon className="h-3 w-3" />,
      label: "Topics",
      items: extractedInfo.topics,
    },
  ].filter((s) => s.items && s.items.length > 0);

  if (sections.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-2">
      {sections.map((section) => (
        <div key={section.key} className="space-y-1">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground uppercase tracking-wide">
            {section.icon}
            <span>{section.label}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {section.items?.map((item, i) => (
              <span
                key={i}
                className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function ConversationInsights({
  priority,
  summary,
  isLoading = false,
  compact = false,
  className,
  onActionItemClick,
}: ConversationInsightsProps) {
  const hasPriority = !!priority;
  const hasSummary = !!summary;
  const hasData = hasPriority || hasSummary;

  if (isLoading) {
    return (
      <div
        className={cn(
          "rounded-lg border border-border/50 bg-card/50 backdrop-blur-sm p-4",
          className,
        )}
      >
        <div className="flex items-center gap-2 text-muted-foreground">
          <CuteSparklesIcon className="h-4 w-4 animate-pulse" />
          <span className="text-xs">Analyzing conversation...</span>
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-4 bg-muted/50 rounded animate-pulse w-3/4" />
          <div className="h-4 bg-muted/50 rounded animate-pulse w-1/2" />
        </div>
      </div>
    );
  }

  if (!hasData) {
    return null;
  }

  return (
    <TooltipProvider>
      <div
        className={cn(
          "rounded-lg border border-border/50 bg-gradient-to-br from-card/80 to-card/60",
          "backdrop-blur-sm overflow-hidden",
          "shadow-sm dark:shadow-none",
          className,
        )}
      >
        {/* Header with Priority */}
        <div
          className={cn(
            "flex items-center justify-between gap-3 px-3 py-2.5",
            "bg-muted/30 border-b border-border/30",
          )}
        >
          <div className="flex items-center gap-2">
            <CuteSparklesIcon className="h-4 w-4 text-primary" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Insights
            </span>
          </div>
          {hasPriority && (
            <PriorityBadge
              priority={priority.priority}
              score={priority.score}
              showScore={!compact}
            />
          )}
        </div>

        <ScrollArea className={cn(compact ? "max-h-[280px]" : "max-h-[400px]")}>
          <div className="p-3 space-y-0">
            {/* Summary Section */}
            {hasSummary && summary.summary && (
              <CollapsibleSection
                title="Summary"
                icon={<CuteFileIcon className="h-3.5 w-3.5" />}
                defaultOpen={true}
                badge={
                  <span
                    className={cn(
                      "flex items-center gap-1 text-[10px]",
                      SENTIMENT_CONFIG[summary.sentiment]?.color,
                    )}
                  >
                    {SENTIMENT_CONFIG[summary.sentiment]?.icon}
                    {SENTIMENT_CONFIG[summary.sentiment]?.label}
                  </span>
                }
              >
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {summary.summary}
                </p>
              </CollapsibleSection>
            )}

            {/* Key Points */}
            {hasSummary &&
              summary.keyPoints &&
              summary.keyPoints.length > 0 && (
                <CollapsibleSection
                  title="Key Points"
                  icon={<CuteLightbulbIcon className="h-3.5 w-3.5" />}
                  count={summary.keyPoints.length}
                  defaultOpen={!compact}
                >
                  <ul className="space-y-1.5">
                    {summary.keyPoints.map((point, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-foreground/80"
                      >
                        <span className="text-primary mt-1">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </CollapsibleSection>
              )}

            {/* Action Items */}
            {hasSummary &&
              summary.actionItems &&
              summary.actionItems.length > 0 && (
                <CollapsibleSection
                  title="Action Items"
                  icon={<CuteTargetIcon className="h-3.5 w-3.5" />}
                  count={summary.actionItems.length}
                  defaultOpen={true}
                >
                  <div className="space-y-1.5">
                    {summary.actionItems.map((item, i) => (
                      <ActionItemRow
                        key={i}
                        item={item}
                        onClick={
                          onActionItemClick
                            ? () => onActionItemClick(item)
                            : undefined
                        }
                      />
                    ))}
                  </div>
                </CollapsibleSection>
              )}

            {/* Urgency Indicators */}
            {hasPriority &&
              priority.urgencyIndicators &&
              priority.urgencyIndicators.length > 0 && (
                <CollapsibleSection
                  title="Signals"
                  icon={<CuteZapIcon className="h-3.5 w-3.5" />}
                  count={priority.urgencyIndicators.length}
                  defaultOpen={!compact}
                >
                  <UrgencyIndicatorList
                    indicators={priority.urgencyIndicators}
                  />
                </CollapsibleSection>
              )}

            {/* Suggested Actions */}
            {hasPriority &&
              priority.suggestedActions &&
              priority.suggestedActions.length > 0 && (
                <CollapsibleSection
                  title="Suggested Actions"
                  icon={<CuteCheckCircleIcon className="h-3.5 w-3.5" />}
                  defaultOpen={!compact}
                >
                  <ul className="space-y-1.5">
                    {priority.suggestedActions.map((action, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-sm text-foreground/80"
                      >
                        <CuteCheckCircleIcon className="h-3 w-3 text-primary mt-1 flex-shrink-0" />
                        <span>{action}</span>
                      </li>
                    ))}
                  </ul>
                </CollapsibleSection>
              )}

            {/* Extracted Information */}
            {hasPriority && priority.extractedInfo && (
              <CollapsibleSection
                title="Extracted"
                icon={<CuteTagIcon className="h-3.5 w-3.5" />}
                defaultOpen={!compact}
              >
                <ExtractedInfoSection extractedInfo={priority.extractedInfo} />
              </CollapsibleSection>
            )}

            {/* Decisions */}
            {hasSummary &&
              summary.decisions &&
              summary.decisions.length > 0 && (
                <CollapsibleSection
                  title="Decisions Made"
                  icon={<CuteCheckCircleIcon className="h-3.5 w-3.5" />}
                  count={summary.decisions.length}
                  defaultOpen={false}
                >
                  <ul className="space-y-1">
                    {summary.decisions.map((decision, i) => (
                      <li
                        key={i}
                        className="text-sm text-foreground/80 pl-4 border-l-2 border-primary/30"
                      >
                        {decision}
                      </li>
                    ))}
                  </ul>
                </CollapsibleSection>
              )}

            {/* Topics */}
            {hasSummary && summary.topics && summary.topics.length > 0 && (
              <CollapsibleSection
                title="Topics"
                icon={<CuteTagIcon className="h-3.5 w-3.5" />}
                defaultOpen={false}
              >
                <div className="flex flex-wrap gap-1.5">
                  {summary.topics.map((topic, i) => (
                    <Badge
                      key={i}
                      variant="secondary"
                      className="text-[10px] font-normal"
                    >
                      {topic}
                    </Badge>
                  ))}
                </div>
              </CollapsibleSection>
            )}
          </div>
        </ScrollArea>

        {/* Footer with deadline if present */}
        {hasPriority && priority.deadline && (
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-2",
              "bg-orange-500/10 border-t border-orange-500/20",
            )}
          >
            <CuteCalendarIcon className="h-3.5 w-3.5 text-orange-500" />
            <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
              Deadline: {priority.deadline}
            </span>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

// Export types for external use
export type { PriorityLevel } from "@/lib/agent/capabilities/prioritize";
export type { ActionItem } from "@/lib/agent/capabilities/summarize";
