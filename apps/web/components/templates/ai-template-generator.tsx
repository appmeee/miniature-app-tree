"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CuteLoaderIcon } from "@/components/icons/cute-icons";
import { TEMPLATE_CATEGORIES } from "@/lib/email/templates.shared";
import { toast } from "sonner";

interface GeneratedTemplate {
  name: string;
  subject?: string;
  body?: string;
  content?: string;
  variables: string[];
  category: string;
  shortcut?: string;
}

type GeneratorState = "idle" | "generating" | "preview" | "refining";

interface AITemplateGeneratorProps {
  type: "email" | "snippet";
  onSave: (template: GeneratedTemplate) => Promise<void>;
  onUseNow?: (template: GeneratedTemplate) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AITemplateGenerator({
  type,
  onSave,
  onUseNow,
  open,
  onOpenChange,
}: AITemplateGeneratorProps) {
  const [state, setState] = useState<GeneratorState>("idle");
  const [description, setDescription] = useState("");
  const [tone, setTone] = useState<string>("professional");
  const [category, setCategory] = useState("");
  const [generated, setGenerated] = useState<GeneratedTemplate | null>(null);
  const [refineFeedback, setRefineFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const resetState = useCallback(() => {
    setState("idle");
    setDescription("");
    setTone("professional");
    setCategory("");
    setGenerated(null);
    setRefineFeedback("");
  }, []);

  const handleGenerate = useCallback(
    async (feedback?: string) => {
      setState(feedback ? "refining" : "generating");

      try {
        const response = await fetch("/api/ai/generate-template", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            description,
            type,
            tone,
            category: category || undefined,
            refinementFeedback: feedback,
            previousTemplate: feedback ? generated : undefined,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Generation failed");
        }

        const data = await response.json();
        setGenerated(data.template);
        setState("preview");
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to generate template";
        toast.error(msg);
        setState("idle");
      }
    },
    [description, type, tone, category, generated],
  );

  const handleSave = useCallback(async () => {
    if (!generated) return;
    setIsSaving(true);
    try {
      await onSave(generated);
      toast.success("Template saved to library");
      onOpenChange(false);
      resetState();
    } catch {
      toast.error("Failed to save template");
    } finally {
      setIsSaving(false);
    }
  }, [generated, onSave, onOpenChange, resetState]);

  const handleUseNow = useCallback(() => {
    if (!generated || !onUseNow) return;
    onUseNow(generated);
    onOpenChange(false);
    resetState();
  }, [generated, onUseNow, onOpenChange, resetState]);

  const tones = ["professional", "friendly", "casual", "formal"] as const;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) resetState();
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate Template with AI</DialogTitle>
        </DialogHeader>

        {state === "idle" || state === "generating" ? (
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium">
                Describe the template you need
              </Label>
              <Textarea
                placeholder={
                  type === "email"
                    ? "e.g., A follow-up email after a sales demo, asking about next steps..."
                    : "e.g., A quick thank-you message for helping with a project..."
                }
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="mt-1.5"
              />
            </div>

            <div>
              <Label className="text-sm font-medium">Tone</Label>
              <div className="flex gap-2 mt-1.5">
                {tones.map((t) => (
                  <Button
                    key={t}
                    variant={tone === t ? "default" : "outline"}
                    size="sm"
                    onClick={() => setTone(t)}
                    className="capitalize"
                  >
                    {t}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium">
                Category{" "}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
              >
                <option value="">Auto-detect</option>
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end">
              <Button
                onClick={() => handleGenerate()}
                disabled={
                  description.trim().length < 5 || state === "generating"
                }
              >
                {state === "generating" ? (
                  <>
                    <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  "Generate"
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {generated && (
              <>
                <div>
                  <Label className="text-sm font-medium">Name</Label>
                  <Input
                    value={generated.name}
                    onChange={(e) =>
                      setGenerated({ ...generated, name: e.target.value })
                    }
                    className="mt-1"
                  />
                </div>

                {type === "email" && generated.subject !== undefined && (
                  <div>
                    <Label className="text-sm font-medium">Subject</Label>
                    <Input
                      value={generated.subject}
                      onChange={(e) =>
                        setGenerated({ ...generated, subject: e.target.value })
                      }
                      className="mt-1"
                    />
                  </div>
                )}

                <div>
                  <Label className="text-sm font-medium">
                    {type === "email" ? "Body" : "Content"}
                  </Label>
                  <Textarea
                    value={
                      type === "email"
                        ? generated.body || ""
                        : generated.content || ""
                    }
                    onChange={(e) =>
                      setGenerated(
                        type === "email"
                          ? { ...generated, body: e.target.value }
                          : { ...generated, content: e.target.value },
                      )
                    }
                    rows={8}
                    className="mt-1 font-mono text-sm"
                  />
                </div>

                {generated.variables.length > 0 && (
                  <div>
                    <Label className="text-sm font-medium">Variables</Label>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {generated.variables.map((v) => (
                        <Badge key={v} variant="secondary">
                          {type === "email" ? `{${v}}` : `{{${v}}}`}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">
                    {generated.category}
                  </Badge>
                  {generated.shortcut && (
                    <Badge variant="outline" className="font-mono">
                      ;{generated.shortcut}
                    </Badge>
                  )}
                </div>

                {state === "refining" ? (
                  <div className="flex items-center gap-2">
                    <CuteLoaderIcon className="h-4 w-4 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Refining...
                    </span>
                  </div>
                ) : (
                  <div>
                    <Label className="text-sm font-medium">
                      Refine{" "}
                      <span className="text-muted-foreground font-normal">
                        (optional)
                      </span>
                    </Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        placeholder="Make it shorter, add a P.S., change the tone..."
                        value={refineFeedback}
                        onChange={(e) => setRefineFeedback(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && refineFeedback.trim()) {
                            handleGenerate(refineFeedback);
                            setRefineFeedback("");
                          }
                        }}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!refineFeedback.trim()}
                        onClick={() => {
                          handleGenerate(refineFeedback);
                          setRefineFeedback("");
                        }}
                      >
                        Refine
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            <div
              className={cn(
                "flex gap-2",
                onUseNow ? "justify-between" : "justify-end",
              )}
            >
              <Button
                variant="outline"
                onClick={() => {
                  setState("idle");
                  setGenerated(null);
                }}
              >
                Start Over
              </Button>
              <div className="flex gap-2">
                {onUseNow && (
                  <Button variant="outline" onClick={handleUseNow}>
                    Use Now
                  </Button>
                )}
                <Button onClick={handleSave} disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save to Library"
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
