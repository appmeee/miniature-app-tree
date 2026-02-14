"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  extractAllVariables,
  TEMPLATE_CATEGORIES,
} from "@/lib/email/templates.shared";
import { toast } from "sonner";

interface SaveAsTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSubject?: string;
  initialBody?: string;
}

export function SaveAsTemplateDialog({
  open,
  onOpenChange,
  initialSubject,
  initialBody,
}: SaveAsTemplateDialogProps) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName("");
      setSubject(initialSubject || "");
      setBody(initialBody || "");
      setCategory("");
    }
  }, [open, initialSubject, initialBody]);

  const variables = useMemo(
    () => extractAllVariables(subject, body),
    [subject, body],
  );

  const handleSave = async () => {
    if (!name.trim() || !body.trim()) return;
    setIsSaving(true);
    try {
      const response = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          subject,
          body,
          category: category || null,
        }),
      });
      if (!response.ok) throw new Error("Failed to save template");
      toast.success("Template saved to library");
      onOpenChange(false);
    } catch {
      toast.error("Failed to save template");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl z-[10002]">
        <DialogHeader>
          <DialogTitle>Save as Template</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-sm font-medium">Template Name</Label>
            <Input
              placeholder="e.g., Weekly Update, Client Follow-up"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
              autoFocus
            />
          </div>
          <div>
            <Label className="text-sm font-medium">Subject</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1"
              placeholder="Tip: Replace names with {firstName} to make it reusable"
            />
          </div>
          <div>
            <Label className="text-sm font-medium">Body</Label>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              className="mt-1 text-sm"
              placeholder="Tip: Use {variableName} for parts that change each time"
            />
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
              className="mt-1 w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
            >
              <option value="">None</option>
              {TEMPLATE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          {variables.length > 0 && (
            <div>
              <Label className="text-sm font-medium">Variables detected</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {variables.map((v) => (
                  <Badge key={v} variant="secondary">{`{${v}}`}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || !name.trim() || !body.trim()}
          >
            {isSaving ? "Saving..." : "Save Template"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
