"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CuteSparklesIcon,
  CuteThumbsUpIcon,
  CuteThumbsDownIcon,
  CuteCopyIcon,
  CuteSendIcon,
} from "@/components/icons/cute-icons";
import { ShieldAlert, ShieldCheck, Info } from "lucide-react";
import { toast } from "sonner";

interface SmartReplySuggestion {
  id: string;
  suggestion: string;
  confidence: number;
  reasoning?: string;
  securityWarnings?: string[];
}

interface SecurityScanInfo {
  isClean: boolean;
  riskScore: number;
  warnings: string[];
  threatCategories: string[];
}

interface SmartReplySuggestionsProps {
  messageId: string;
  onSelectReply: (reply: string) => void;
  onSendReply?: (reply: string) => void;
}

export function SmartReplySuggestions({
  messageId,
  onSelectReply,
  onSendReply,
}: SmartReplySuggestionsProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<SmartReplySuggestion[]>([]);
  const [securityInfo, setSecurityInfo] = useState<SecurityScanInfo | null>(
    null,
  );
  const [selectedTone, setSelectedTone] = useState<
    "professional" | "friendly" | "casual" | "formal"
  >("professional");
  const [selectedLength, setSelectedLength] = useState<
    "short" | "medium" | "long"
  >("medium");

  const generateSuggestions = async () => {
    try {
      setIsGenerating(true);
      setSecurityInfo(null);

      const response = await fetch("/api/ai/smart-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId,
          options: {
            tone: selectedTone,
            length: selectedLength,
            includeContext: true,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));

        // Handle security-blocked responses
        if (response.status === 403 && errorData.securityBlocked) {
          setSecurityInfo({
            isClean: false,
            riskScore: errorData.riskScore || 100,
            warnings: errorData.warnings || [
              "Content flagged for security review",
            ],
            threatCategories: errorData.threatCategories || [],
          });
          toast.error("Message content was flagged for security review");
          return;
        }

        throw new Error("Failed to generate suggestions");
      }

      const data = await response.json();
      setSuggestions(data.replies);

      // Store security scan info if returned
      if (data.inputScan) {
        setSecurityInfo(data.inputScan);
      }
    } catch (error) {
      console.error("Error generating smart replies:", error);
      toast.error("Failed to generate reply suggestions");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectReply = async (reply: SmartReplySuggestion) => {
    onSelectReply(reply.suggestion);

    // Mark as used
    try {
      await fetch("/api/ai/smart-reply", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replyId: reply.id }),
      });
    } catch (error) {
      console.error("Error marking reply as used:", error);
    }
  };

  const handleFeedback = async (
    replyId: string,
    feedback: "helpful" | "not_helpful",
  ) => {
    try {
      await fetch("/api/ai/smart-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          replyId,
          feedback,
        }),
      });

      toast.success("Thanks for your feedback!");
    } catch (error) {
      console.error("Error sending feedback:", error);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {/* Security Alert for blocked or high-risk content */}
        {securityInfo &&
          !securityInfo.isClean &&
          securityInfo.riskScore >= 40 && (
            <Alert
              variant={securityInfo.riskScore >= 60 ? "destructive" : "default"}
              className="border-amber-500/50 bg-amber-50 dark:bg-amber-950/20"
            >
              <ShieldAlert
                className={`h-4 w-4 ${securityInfo.riskScore >= 60 ? "text-red-500" : "text-amber-500"}`}
              />
              <AlertTitle className="flex items-center gap-2">
                Security Notice
                <span className="text-xs font-normal text-muted-foreground">
                  (Risk Score: {securityInfo.riskScore}/100)
                </span>
              </AlertTitle>
              <AlertDescription>
                <p className="text-sm mb-2">
                  {securityInfo.riskScore >= 80
                    ? "This message was flagged for security review. Reply generation was blocked."
                    : "This message contains patterns that may require caution."}
                </p>
                {securityInfo.warnings.length > 0 && (
                  <ul className="text-xs list-disc list-inside space-y-1 text-muted-foreground">
                    {securityInfo.warnings.slice(0, 3).map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                    {securityInfo.warnings.length > 3 && (
                      <li>
                        ...and {securityInfo.warnings.length - 3} more warnings
                      </li>
                    )}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}

        {/* Clean content indicator */}
        {securityInfo && securityInfo.isClean && suggestions.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-green-600 dark:text-green-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Content verified safe</span>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CuteSparklesIcon className="h-5 w-5 text-purple-500" />
            <span className="font-semibold">Smart Reply</span>
          </div>

          {(suggestions.length === 0 && !securityInfo?.riskScore) ||
          (securityInfo && securityInfo.riskScore < 80) ? (
            <div className="flex items-center space-x-2">
              <select
                value={selectedTone}
                onChange={(e) =>
                  setSelectedTone(
                    e.target.value as
                      | "professional"
                      | "friendly"
                      | "casual"
                      | "formal",
                  )
                }
                className="text-sm border rounded-md px-2 py-1"
              >
                <option value="professional">Professional</option>
                <option value="friendly">Friendly</option>
                <option value="casual">Casual</option>
                <option value="formal">Formal</option>
              </select>

              <select
                value={selectedLength}
                onChange={(e) =>
                  setSelectedLength(
                    e.target.value as "short" | "medium" | "long",
                  )
                }
                className="text-sm border rounded-md px-2 py-1"
              >
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="long">Long</option>
              </select>

              <Button
                onClick={generateSuggestions}
                disabled={isGenerating}
                size="sm"
              >
                {isGenerating ? "Generating..." : "Generate"}
              </Button>
            </div>
          ) : null}
        </div>

        {/* Suggestions */}
        {suggestions.length > 0 && (
          <div className="space-y-3">
            {suggestions.map((suggestion) => (
              <Card
                key={suggestion.id}
                className={`p-4 hover:shadow-md transition-shadow cursor-pointer ${
                  suggestion.securityWarnings?.length
                    ? "border-amber-300 dark:border-amber-700"
                    : ""
                }`}
              >
                <div className="space-y-3">
                  {/* Security warning badge for this suggestion */}
                  {suggestion.securityWarnings &&
                    suggestion.securityWarnings.length > 0 && (
                      <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded px-2 py-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center gap-1.5 cursor-help">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              <span>Review recommended</span>
                              <Info className="h-3 w-3" />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-xs">
                            <p className="font-medium mb-1">
                              Security Notices:
                            </p>
                            <ul className="text-xs list-disc list-inside space-y-0.5">
                              {suggestion.securityWarnings.map((w, i) => (
                                <li key={i}>{w}</li>
                              ))}
                            </ul>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    )}

                  <p className="text-sm whitespace-pre-wrap">
                    {suggestion.suggestion}
                  </p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="text-xs text-muted-foreground">
                        Confidence: {Math.round(suggestion.confidence * 100)}%
                      </span>
                      {suggestion.reasoning && (
                        <span className="text-xs text-muted-foreground">
                          • {suggestion.reasoning}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => handleFeedback(suggestion.id, "helpful")}
                      >
                        <CuteThumbsUpIcon className="h-4 w-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() =>
                          handleFeedback(suggestion.id, "not_helpful")
                        }
                      >
                        <CuteThumbsDownIcon className="h-4 w-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => copyToClipboard(suggestion.suggestion)}
                      >
                        <CuteCopyIcon className="h-4 w-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => handleSelectReply(suggestion)}
                      >
                        <CuteSendIcon className="h-4 w-4" />
                      </Button>

                      {onSendReply && (
                        <Button
                          size="sm"
                          onClick={() => {
                            handleSelectReply(suggestion);
                            onSendReply(suggestion.suggestion);
                          }}
                        >
                          Send
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))}

            <Button
              onClick={() => {
                setSuggestions([]);
                setSecurityInfo(null);
              }}
              variant="outline"
              size="sm"
              className="w-full"
            >
              Generate New Suggestions
            </Button>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
