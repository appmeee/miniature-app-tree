"use client";

import { useState } from "react";
import { ControlMode } from "@prisma/client";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CuteHandIcon,
  CuteSlidersIcon,
  CuteBotIcon,
  CuteCheckIcon,
  CuteAlertIcon,
  CutePauseIcon,
} from "@/components/icons/cute-icons";
import { CONTROL_MODE_INFO } from "@/types/agent";

interface ControlModeSelectorProps {
  currentMode: ControlMode;
  isPaused: boolean;
  pauseReason?: string | null;
  onModeChange: (mode: ControlMode) => Promise<void>;
  onPause: (reason?: string) => Promise<void>;
  onResume: () => Promise<void>;
  disabled?: boolean;
}

const MODE_ICONS: Record<ControlMode, React.ReactNode> = {
  MANUAL: <CuteHandIcon className="h-5 w-5" />,
  SEMI_AUTO: <CuteSlidersIcon className="h-5 w-5" />,
  FULL_AUTO: <CuteBotIcon className="h-5 w-5" />,
};

const MODE_COLORS: Record<ControlMode, string> = {
  MANUAL: "border-gray-300 bg-gray-50 hover:bg-gray-100",
  SEMI_AUTO: "border-blue-300 bg-blue-50 hover:bg-blue-100",
  FULL_AUTO: "border-green-300 bg-green-50 hover:bg-green-100",
};

const MODE_SELECTED_COLORS: Record<ControlMode, string> = {
  MANUAL: "border-gray-500 bg-gray-100 ring-2 ring-gray-200",
  SEMI_AUTO: "border-blue-500 bg-blue-100 ring-2 ring-blue-200",
  FULL_AUTO: "border-green-500 bg-green-100 ring-2 ring-green-200",
};

export function ControlModeSelector({
  currentMode,
  isPaused,
  pauseReason,
  onModeChange,
  onPause,
  onResume,
  disabled = false,
}: ControlModeSelectorProps) {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleModeSelect = async (mode: ControlMode) => {
    if (mode === currentMode || isUpdating || disabled) return;

    setIsUpdating(true);
    try {
      await onModeChange(mode);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTogglePause = async () => {
    if (isUpdating || disabled) return;

    setIsUpdating(true);
    try {
      if (isPaused) {
        await onResume();
      } else {
        await onPause();
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Pause Warning */}
      {isPaused && (
        <div className="flex items-center gap-3 rounded-lg border border-yellow-300 bg-yellow-50 p-3">
          <CutePauseIcon className="h-5 w-5 text-yellow-600" />
          <div className="flex-1">
            <p className="text-sm font-medium text-yellow-800">Agent Paused</p>
            {pauseReason && (
              <p className="text-xs text-yellow-700">{pauseReason}</p>
            )}
          </div>
          <button
            onClick={handleTogglePause}
            disabled={isUpdating || disabled}
            className="rounded-md bg-yellow-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-yellow-700 disabled:opacity-50"
          >
            Resume
          </button>
        </div>
      )}

      {/* Mode Selection */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(Object.keys(CONTROL_MODE_INFO) as ControlMode[]).map((mode) => {
          const info = CONTROL_MODE_INFO[mode];
          const isSelected = mode === currentMode;

          return (
            <Card
              key={mode}
              onClick={() => handleModeSelect(mode)}
              className={cn(
                "relative cursor-pointer border-2 p-4 transition-all",
                isSelected ? MODE_SELECTED_COLORS[mode] : MODE_COLORS[mode],
                (isUpdating || disabled) && "cursor-not-allowed opacity-60",
                isPaused && "opacity-50",
              )}
            >
              {/* Selected Check */}
              {isSelected && (
                <div className="absolute right-2 top-2">
                  <div
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full",
                      mode === "MANUAL" && "bg-gray-500",
                      mode === "SEMI_AUTO" && "bg-blue-500",
                      mode === "FULL_AUTO" && "bg-green-500",
                    )}
                  >
                    <CuteCheckIcon className="h-3 w-3 text-white" />
                  </div>
                </div>
              )}

              {/* Icon */}
              <div
                className={cn(
                  "mb-3 flex h-10 w-10 items-center justify-center rounded-lg",
                  mode === "MANUAL" && "bg-gray-200 text-gray-700",
                  mode === "SEMI_AUTO" && "bg-blue-200 text-blue-700",
                  mode === "FULL_AUTO" && "bg-green-200 text-green-700",
                )}
              >
                {MODE_ICONS[mode]}
              </div>

              {/* Label */}
              <h3 className="mb-1 font-semibold text-gray-900">{info.label}</h3>

              {/* Description */}
              <p className="text-xs text-gray-600">{info.description}</p>

              {/* Mode Badge */}
              <div className="mt-3">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    mode === "MANUAL" && "border-gray-400 text-gray-600",
                    mode === "SEMI_AUTO" && "border-blue-400 text-blue-600",
                    mode === "FULL_AUTO" && "border-green-400 text-green-600",
                  )}
                >
                  {mode === "MANUAL" && "User-triggered"}
                  {mode === "SEMI_AUTO" && "Selective automation"}
                  {mode === "FULL_AUTO" && "24/7 autonomous"}
                </Badge>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Full Auto Warning */}
      {currentMode === "FULL_AUTO" && !isPaused && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <CuteAlertIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">
              Full Autonomous Mode Active
            </p>
            <p className="text-xs text-amber-700">
              The agent will automatically respond to messages within your
              configured safety boundaries. Use the kill switch to pause
              immediately if needed.
            </p>
          </div>
          <button
            onClick={handleTogglePause}
            disabled={isUpdating || disabled}
            className="flex-shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
          >
            <CutePauseIcon className="mr-1 inline h-3 w-3" />
            Pause
          </button>
        </div>
      )}
    </div>
  );
}
