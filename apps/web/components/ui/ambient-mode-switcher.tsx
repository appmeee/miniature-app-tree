"use client";

import React from "react";
import {
  useAmbientMode,
  type AmbientMode,
} from "@/contexts/ambient-mode-context";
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
  CuteSparklesIcon,
  CuteTargetIcon,
  CuteWavesIcon,
  CuteMoonIcon,
} from "@/components/icons/cute-icons";

const modeConfig: Record<
  AmbientMode,
  {
    label: string;
    description: string;
    icon: React.ReactNode;
    gradient: string;
  }
> = {
  focus: {
    label: "Focus",
    description: "Clean and sharp for productivity",
    icon: <CuteTargetIcon className="h-4 w-4" />,
    gradient: "from-slate-500 to-gray-500",
  },
  flow: {
    label: "Flow",
    description: "Relaxed with ambient effects",
    icon: <CuteWavesIcon className="h-4 w-4" />,
    gradient: "from-brand-500 to-cyan-500",
  },
  zen: {
    label: "Zen",
    description: "Calm and tranquil atmosphere",
    icon: <CuteMoonIcon className="h-4 w-4" />,
    gradient: "from-purple-500 to-indigo-500",
  },
};

interface AmbientModeSwitcherProps {
  className?: string;
}

export function AmbientModeSwitcher({ className }: AmbientModeSwitcherProps) {
  const { mode, setMode } = useAmbientMode();
  const [open, setOpen] = React.useState(false);
  const currentConfig = modeConfig[mode];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn("relative h-8 w-8", className)}
            >
              <CuteSparklesIcon
                className={cn(
                  "h-5 w-5",
                  mode === "focus" && "text-gray-400",
                  mode === "flow" && "text-brand-500",
                  mode === "zen" && "text-purple-500",
                )}
              />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Ambient Mode: {currentConfig.label}</TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-72 p-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 pb-2 border-b border-border">
            <CuteSparklesIcon className="h-4 w-4 text-primary" />
            <span className="font-medium text-sm">Ambient Mode</span>
          </div>

          <div className="space-y-1">
            {(Object.keys(modeConfig) as AmbientMode[]).map((modeKey) => {
              const config = modeConfig[modeKey];
              const isActive = mode === modeKey;

              return (
                <button
                  key={modeKey}
                  onClick={() => {
                    setMode(modeKey);
                    setOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-lg transition-all",
                    "hover:bg-accent/50",
                    isActive && "bg-accent ring-1 ring-primary/20",
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center justify-center w-9 h-9 rounded-lg",
                      `bg-gradient-to-br ${config.gradient}`,
                      "text-white",
                    )}
                  >
                    {config.icon}
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium text-sm">{config.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {config.description}
                    </p>
                  </div>
                  {isActive && (
                    <div className="w-2 h-2 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
