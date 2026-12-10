"use client";

import React from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CuteBotIcon,
  CuteHandIcon,
  CuteSlidersIcon,
  CutePauseIcon,
  CutePlayIcon,
  CuteSparklesIcon,
  CuteInfoIcon,
  CuteMessageIcon,
  CuteAlertIcon,
  CuteEditIcon,
  CuteClockIcon,
  CuteTagIcon,
} from "@/components/icons/cute-icons";
import { useAgentSettings } from "@/hooks/use-agent-settings";
import { OpenClawSection } from "../openclaw-section";
import { ControlMode, AgentAction } from "@prisma/client";
import type { ModeConfigRecord, AgentFeature } from "../types";

const modeConfig: ModeConfigRecord = {
  MANUAL: {
    label: "Manual",
    description: "AI assists only when you use /ai commands",
    icon: <CuteHandIcon className="h-5 w-5" />,
    gradient: "from-neutral-500 to-neutral-600",
    features: [
      "Smart replies on demand",
      "AI summarization",
      "Priority suggestions",
    ],
  },
  SEMI_AUTO: {
    label: "Semi-Auto",
    description: "You control which features run automatically",
    icon: <CuteSlidersIcon className="h-5 w-5" />,
    gradient: "from-blue-500 to-cyan-500",
    features: [
      "Auto-prioritize messages",
      "Auto-label emails",
      "Draft suggestions",
    ],
  },
  FULL_AUTO: {
    label: "Full Auto",
    description: "24/7 autonomous operation with safety rails",
    icon: <CuteBotIcon className="h-5 w-5" />,
    gradient: "from-green-500 to-emerald-500",
    features: [
      "Auto-reply to routine messages",
      "Calendar management",
      "Full automation",
    ],
  },
};

/**
 * Agent feature configurations
 */
const agentFeatures: AgentFeature[] = [
  {
    action: "AUTO_REPLY",
    label: "Auto Reply",
    description: "Automatically respond to messages",
    icon: <CuteMessageIcon className="h-4 w-4" />,
  },
  {
    action: "AUTO_PRIORITIZE",
    label: "Auto Prioritize",
    description: "Rank messages by importance",
    icon: <CuteAlertIcon className="h-4 w-4" />,
  },
  {
    action: "AUTO_SUMMARIZE",
    label: "Auto Summarize",
    description: "Summarize long threads",
    icon: <CuteEditIcon className="h-4 w-4" />,
  },
  {
    action: "AUTO_CALENDAR",
    label: "Calendar Integration",
    description: "Detect and create events",
    icon: <CuteClockIcon className="h-4 w-4" />,
  },
  {
    action: "AUTO_LABEL",
    label: "Auto Label",
    description: "Categorize messages automatically",
    icon: <CuteTagIcon className="h-4 w-4" />,
  },
  {
    action: "AUTO_DRAFT",
    label: "Auto Draft",
    description: "Generate draft responses",
    icon: <CuteEditIcon className="h-4 w-4" />,
  },
];

export function AgentTab() {
  const {
    settings,
    isLoading,
    error,
    setControlMode,
    pauseAgent,
    resumeAgent,
    updateSettings,
    updateFeature,
    initializeSettings,
  } = useAgentSettings();

  const [isInitializing, setIsInitializing] = React.useState(false);
  const [localMinConfidence, setLocalMinConfidence] = React.useState<
    number | null
  >(null);
  const [localAutoApproval, setLocalAutoApproval] = React.useState<
    number | null
  >(null);
  React.useEffect(() => {
    if (
      settings?.minConfidenceThreshold !== undefined &&
      localMinConfidence === null
    ) {
      setLocalMinConfidence(settings.minConfidenceThreshold * 100);
    }
    if (
      settings?.autoApprovalThreshold !== undefined &&
      localAutoApproval === null
    ) {
      setLocalAutoApproval(settings.autoApprovalThreshold * 100);
    }
  }, [
    settings?.minConfidenceThreshold,
    settings?.autoApprovalThreshold,
    localMinConfidence,
    localAutoApproval,
  ]);

  const handleInitialize = async () => {
    setIsInitializing(true);
    try {
      await initializeSettings();
      toast.success("Agent initialized successfully!");
    } catch {
      toast.error("Failed to initialize agent");
    } finally {
      setIsInitializing(false);
    }
  };

  const handleModeChange = async (mode: ControlMode) => {
    try {
      await setControlMode(mode);
      toast.success(`Switched to ${modeConfig[mode].label} mode`);
    } catch {
      toast.error("Failed to change mode");
    }
  };

  const handleTogglePause = async () => {
    try {
      if (settings?.isPaused) {
        await resumeAgent();
        toast.success("Agent resumed");
      } else {
        await pauseAgent();
        toast.success("Agent paused");
      }
    } catch {
      toast.error("Failed to toggle pause state");
    }
  };

  const handleThresholdChange = async (
    field: "minConfidenceThreshold" | "autoApprovalThreshold",
    value: number,
  ) => {
    try {
      await updateSettings({ [field]: value });
    } catch {
      toast.error("Failed to update threshold");
    }
  };
  const isFeatureEnabled = (action: AgentAction): boolean => {
    const featureSetting = settings?.featureSettings?.find(
      (f) => f.action === action,
    );
    return featureSetting?.enabled ?? false;
  };
  const handleFeatureToggle = async (action: AgentAction, enabled: boolean) => {
    try {
      await updateFeature({ action, enabled });
      const feature = agentFeatures.find((f) => f.action === action);
      toast.success(
        `${feature?.label ?? action} ${enabled ? "enabled" : "disabled"}`,
      );
    } catch {
      toast.error("Failed to update feature");
    }
  };

  if (isLoading) {
    return (
      <TabsContent value="agent" className="space-y-8">
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </TabsContent>
    );
  }
  if (!settings) {
    return (
      <TabsContent value="agent" className="space-y-8">
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-brand-500 to-cyan-500 flex items-center justify-center mb-4">
            <CuteBotIcon className="h-8 w-8 text-white" />
          </div>
          <h3 className="text-base font-semibold mb-2">Set Up Your AI Agent</h3>
          <p className="text-muted-foreground max-w-md mb-6">
            Enable intelligent automation for your messages. Choose how much
            control to give your AI assistant.
          </p>
          <Button onClick={handleInitialize} disabled={isInitializing}>
            {isInitializing ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent mr-2" />
                Initializing...
              </>
            ) : (
              <>
                <CuteSparklesIcon className="h-4 w-4 mr-2" />
                Initialize Agent
              </>
            )}
          </Button>
        </div>
      </TabsContent>
    );
  }

  return (
    <TabsContent value="agent" className="space-y-8">
      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
          {error}
        </div>
      )}
      <div
        className={cn(
          "p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3",
          settings.isPaused
            ? "bg-yellow-500/10 border-yellow-500/30"
            : settings.controlMode === "FULL_AUTO"
              ? "bg-green-500/10 border-green-500/30"
              : "bg-muted/50",
        )}
      >
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "h-10 w-10 rounded-xl flex items-center justify-center",
              settings.isPaused
                ? "bg-yellow-500/20"
                : `bg-gradient-to-br ${modeConfig[settings.controlMode].gradient}`,
            )}
          >
            {settings.isPaused ? (
              <CutePauseIcon className="h-5 w-5 text-yellow-600" />
            ) : (
              <span className="text-white">
                {modeConfig[settings.controlMode].icon}
              </span>
            )}
          </div>
          <div>
            <p className="font-medium">
              {settings.isPaused
                ? "Agent Paused"
                : `${modeConfig[settings.controlMode].label} Mode`}
            </p>
            <p className="text-sm text-muted-foreground">
              {settings.isPaused
                ? "No automatic actions are being taken"
                : modeConfig[settings.controlMode].description}
            </p>
          </div>
        </div>
        <Button
          variant={settings.isPaused ? "default" : "outline"}
          size="sm"
          onClick={handleTogglePause}
        >
          {settings.isPaused ? (
            <>
              <CutePlayIcon className="h-4 w-4 mr-1" />
              Resume
            </>
          ) : (
            <>
              <CutePauseIcon className="h-4 w-4 mr-1" />
              Pause
            </>
          )}
        </Button>
      </div>

      <SettingsSection title="Control Mode">
        <div className="py-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(Object.keys(modeConfig) as ControlMode[]).map((mode) => {
              const config = modeConfig[mode];
              const isActive = settings.controlMode === mode;

              return (
                <Button
                  key={mode}
                  variant="outline"
                  onClick={() => handleModeChange(mode)}
                  disabled={settings.isPaused}
                  className={cn(
                    "h-auto flex-col items-start justify-start whitespace-normal rounded-xl p-4 text-left font-normal",
                    isActive &&
                      "border-primary bg-primary/5 ring-1 ring-primary/20",
                  )}
                >
                  <div
                    className={cn(
                      "h-10 w-10 rounded-lg flex items-center justify-center mb-3",
                      `bg-gradient-to-br ${config.gradient}`,
                      "text-white",
                    )}
                  >
                    {config.icon}
                  </div>
                  <p className="text-sm font-medium">{config.label}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {config.description}
                  </p>
                  <div className="mt-3 space-y-1">
                    {config.features.map((feature, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 text-sm text-muted-foreground"
                      >
                        <div className="h-1 w-1 rounded-full bg-current" />
                        {feature}
                      </div>
                    ))}
                  </div>
                </Button>
              );
            })}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Safety Thresholds">
        <SettingsRow
          stacked
          label={
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span>Minimum Confidence</span>
                <Tooltip>
                  <TooltipTrigger>
                    <CuteInfoIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    Actions below this confidence level will be skipped
                    entirely. Higher = safer but fewer actions.
                  </TooltipContent>
                </Tooltip>
              </span>
              <Badge variant="outline">
                {Math.round(
                  localMinConfidence ??
                    (settings.minConfidenceThreshold ?? 0.85) * 100,
                )}
                %
              </Badge>
            </span>
          }
        >
          <div className="w-full space-y-1">
            <input
              type="range"
              min="50"
              max="95"
              value={
                localMinConfidence ??
                (settings.minConfidenceThreshold ?? 0.85) * 100
              }
              onChange={(e) => setLocalMinConfidence(parseInt(e.target.value))}
              onPointerUp={() => {
                if (localMinConfidence !== null) {
                  handleThresholdChange(
                    "minConfidenceThreshold",
                    localMinConfidence / 100,
                  );
                }
              }}
              onMouseUp={() => {
                if (localMinConfidence !== null) {
                  handleThresholdChange(
                    "minConfidenceThreshold",
                    localMinConfidence / 100,
                  );
                }
              }}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>50% (More actions)</span>
              <span>95% (Safer)</span>
            </div>
          </div>
        </SettingsRow>

        <SettingsRow
          stacked
          label={
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span>Auto-Approval Threshold</span>
                <Tooltip>
                  <TooltipTrigger>
                    <CuteInfoIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    Actions above this confidence execute automatically. Below
                    requires your approval.
                  </TooltipContent>
                </Tooltip>
              </span>
              <Badge variant="outline">
                {Math.round(
                  localAutoApproval ??
                    (settings.autoApprovalThreshold ?? 0.95) * 100,
                )}
                %
              </Badge>
            </span>
          }
        >
          <div className="w-full space-y-1">
            <input
              type="range"
              min="70"
              max="99"
              value={
                localAutoApproval ??
                (settings.autoApprovalThreshold ?? 0.95) * 100
              }
              onChange={(e) => setLocalAutoApproval(parseInt(e.target.value))}
              onPointerUp={() => {
                if (localAutoApproval !== null) {
                  handleThresholdChange(
                    "autoApprovalThreshold",
                    localAutoApproval / 100,
                  );
                }
              }}
              onMouseUp={() => {
                if (localAutoApproval !== null) {
                  handleThresholdChange(
                    "autoApprovalThreshold",
                    localAutoApproval / 100,
                  );
                }
              }}
              className="w-full accent-primary"
            />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>70% (More auto)</span>
              <span>99% (More review)</span>
            </div>
          </div>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Rate Limits">
        <SettingsRow label="Max Actions Per Hour">
          <Input
            type="number"
            min={1}
            max={100}
            value={settings.maxActionsPerHour ?? 20}
            onChange={(e) =>
              updateSettings({
                maxActionsPerHour: parseInt(e.target.value) || 20,
              })
            }
            className="w-full sm:w-28"
          />
        </SettingsRow>
        <SettingsRow label="Max Actions Per Day">
          <Input
            type="number"
            min={1}
            max={1000}
            value={settings.maxActionsPerDay ?? 100}
            onChange={(e) =>
              updateSettings({
                maxActionsPerDay: parseInt(e.target.value) || 100,
              })
            }
            className="w-full sm:w-28"
          />
        </SettingsRow>
      </SettingsSection>

      {settings.controlMode === "SEMI_AUTO" && (
        <SettingsSection title="Enabled Features">
          {agentFeatures.map((feature) => {
            const implementedFeatures: AgentAction[] = [
              "AUTO_REPLY",
              "AUTO_PRIORITIZE",
              "AUTO_SUMMARIZE",
            ];
            const isImplemented = implementedFeatures.includes(feature.action);
            const enabled = isFeatureEnabled(feature.action);
            const getDescription = () => {
              if (feature.action === "AUTO_PRIORITIZE") {
                return "Automatically rank unread messages by importance";
              }
              if (feature.action === "AUTO_SUMMARIZE") {
                return "Automatically summarize unread conversations";
              }
              return feature.description;
            };

            return (
              <SettingsRow
                key={feature.action}
                className={cn(!isImplemented && "opacity-60")}
                label={
                  <span className="flex items-center gap-2">
                    {feature.icon}
                    {feature.label}
                  </span>
                }
                description={getDescription()}
              >
                {isImplemented ? (
                  <Switch
                    checked={enabled}
                    onCheckedChange={(checked) =>
                      handleFeatureToggle(feature.action, checked)
                    }
                  />
                ) : (
                  <Badge variant="outline" className="text-xs">
                    Coming soon
                  </Badge>
                )}
              </SettingsRow>
            );
          })}
        </SettingsSection>
      )}

      <OpenClawSection />
    </TabsContent>
  );
}
