"use client";

import React from "react";
import { ControlMode } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  CuteBotIcon,
  CuteHandIcon,
  CuteSlidersIcon,
  CutePauseIcon,
  CutePlayIcon,
} from "@/components/icons/cute-icons";

const modeConfig: Record<
  ControlMode,
  {
    label: string;
    description: string;
    icon: React.ReactNode;
    gradient: string;
  }
> = {
  MANUAL: {
    label: "Manual",
    description: "AI assists only with /ai commands",
    icon: <CuteHandIcon className="h-4 w-4" />,
    gradient: "from-slate-500 to-gray-600",
  },
  SEMI_AUTO: {
    label: "Semi-Auto",
    description: "You control which features automate",
    icon: <CuteSlidersIcon className="h-4 w-4" />,
    gradient: "from-blue-500 to-cyan-500",
  },
  FULL_AUTO: {
    label: "Full Auto",
    description: "24/7 autonomous with safety rails",
    icon: <CuteBotIcon className="h-4 w-4" />,
    gradient: "from-green-500 to-emerald-500",
  },
};

interface AgentModeSwitcherProps {
  mode?: ControlMode | null;
  isPaused?: boolean;
  onModeChange?: (mode: ControlMode) => Promise<void>;
  onPause?: () => Promise<void>;
  onResume?: () => Promise<void>;
  onSetup?: () => void;
  className?: string;
  disabled?: boolean;
}

export function AgentModeSwitcher({
  mode,
  isPaused = false,
  onModeChange,
  onPause,
  onResume,
  onSetup,
  className,
  disabled = false,
}: AgentModeSwitcherProps) {
  const [open, setOpen] = React.useState(false);
  const [isUpdating, setIsUpdating] = React.useState(false);

  // Handle unconfigured state
  const isConfigured = mode !== undefined && mode !== null;
  const effectiveMode = isConfigured ? mode : "MANUAL";
  const currentConfig = modeConfig[effectiveMode];

  const handleModeSelect = async (newMode: ControlMode) => {
    if (!isConfigured || !onModeChange) {
      onSetup?.();
      setOpen(false);
      return;
    }
    if (newMode === mode || isUpdating || disabled) return;

    setIsUpdating(true);
    try {
      await onModeChange(newMode);
      setOpen(false);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTogglePause = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isConfigured || isUpdating || disabled) return;

    setIsUpdating(true);
    try {
      if (isPaused) {
        await onResume?.();
      } else {
        await onPause?.();
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              disabled={disabled}
              className={cn(
                "relative h-8 w-8",
                isConfigured && isPaused && "opacity-60",
                !isConfigured &&
                  "opacity-50 border border-dashed border-gray-500",
                className,
              )}
            >
              <CuteBotIcon
                className={cn(
                  "h-5 w-5",
                  !isConfigured && "text-gray-500",
                  isConfigured && isPaused && "text-yellow-500",
                  isConfigured &&
                    !isPaused &&
                    effectiveMode === "MANUAL" &&
                    "text-gray-400",
                  isConfigured &&
                    !isPaused &&
                    effectiveMode === "SEMI_AUTO" &&
                    "text-blue-500",
                  isConfigured &&
                    !isPaused &&
                    effectiveMode === "FULL_AUTO" &&
                    "text-green-500",
                )}
              />
              {!isConfigured && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-gray-400 ring-2 ring-background" />
              )}
              {isConfigured && isPaused && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-yellow-500" />
              )}
              {isConfigured && !isPaused && effectiveMode === "FULL_AUTO" && (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-green-500" />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {isConfigured ? (
            <>
              Agent Mode: {currentConfig.label}
              {isPaused && " (Paused)"}
            </>
          ) : (
            "Agent Mode: Not configured"
          )}
        </TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-80 p-3">
        <div className="space-y-2">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-2">
              <CuteBotIcon className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Agent Mode</span>
            </div>
            {/* Pause/Resume Button - only show when configured */}
            {isConfigured && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleTogglePause}
                disabled={isUpdating || disabled}
                className={cn(
                  "h-7 gap-1 px-2 text-xs",
                  isPaused
                    ? "text-green-600 hover:text-green-700"
                    : "text-yellow-600 hover:text-yellow-700",
                )}
              >
                {isPaused ? (
                  <>
                    <CutePlayIcon className="h-3 w-3" />
                    Resume
                  </>
                ) : (
                  <>
                    <CutePauseIcon className="h-3 w-3" />
                    Pause
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Unconfigured state - setup prompt */}
          {!isConfigured && (
            <div className="rounded-md bg-muted/50 px-3 py-4 text-center">
              <CuteBotIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm font-medium mb-1">Agent not configured</p>
              <p className="text-xs text-muted-foreground mb-3">
                Set up your AI agent to automate messages and tasks.
              </p>
              <Button
                size="sm"
                onClick={() => {
                  onSetup?.();
                  setOpen(false);
                }}
                className="w-full"
              >
                Set Up Agent
              </Button>
            </div>
          )}

          {/* Configured state content */}
          {isConfigured && (
            <>
              {/* Paused Warning */}
              {isPaused && (
                <div className="rounded-md bg-yellow-500/10 px-3 py-2 text-xs text-yellow-600">
                  Agent is paused. No automatic actions will be taken.
                </div>
              )}

              {/* Mode Options */}
              <div className="space-y-1">
                {(Object.keys(modeConfig) as ControlMode[]).map((modeKey) => {
                  const config = modeConfig[modeKey];
                  const isActive = mode === modeKey;

                  return (
                    <button
                      key={modeKey}
                      onClick={() => handleModeSelect(modeKey)}
                      disabled={isUpdating || disabled}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg p-3 transition-all",
                        "hover:bg-accent/50",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                        isActive && "bg-accent ring-1 ring-primary/20",
                        isPaused && "opacity-70",
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-lg",
                          `bg-gradient-to-br ${config.gradient}`,
                          "text-white",
                        )}
                      >
                        {config.icon}
                      </div>
                      <div className="flex-1 text-left">
                        <p className="text-sm font-medium">{config.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {config.description}
                        </p>
                      </div>
                      {isActive && (
                        <div
                          className={cn(
                            "h-2 w-2 rounded-full",
                            isPaused ? "bg-yellow-500" : "bg-primary",
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Full Auto Notice */}
              {mode === "FULL_AUTO" && !isPaused && (
                <div className="rounded-md bg-green-500/10 px-3 py-2 text-xs text-green-600">
                  Full autonomous mode active. The agent will respond to
                  messages automatically within your configured boundaries.
                </div>
              )}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
