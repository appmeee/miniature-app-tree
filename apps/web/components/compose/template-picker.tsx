"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  applyTemplate,
  extractAllVariables,
  TEMPLATE_CATEGORIES,
} from "@/lib/email/templates.shared";
import {
  CuteSearchIcon,
  CuteFileTextIcon,
  CuteLoaderIcon,
} from "@/components/icons";
import { AITemplateGenerator } from "@/components/templates/ai-template-generator";
import { toast } from "sonner";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: string[];
  category: string | null;
  usageCount?: number;
  updatedAt: string;
}

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (subject: string, body: string) => void;
  defaultVariables?: Record<string, string>;
  /** Current draft content for "Save as Template" pre-fill */
  currentDraft?: { subject?: string; body?: string };
  /** Conversation context for AI variable suggestions */
  conversationContext?: string[];
}

// ═══════════════════════════════════════════════════════════════════════════
// VARIABLE HIGHLIGHT COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function VariableHighlight({ content }: { content: string }) {
  const parts = content.split(/(\{[a-zA-Z][a-zA-Z0-9_]*\})/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (part.match(/^\{[a-zA-Z][a-zA-Z0-9_]*\}$/)) {
          return (
            <span
              key={i}
              className="px-1 mx-0.5 rounded bg-primary/10 text-primary font-mono text-xs"
            >
              {part}
            </span>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TEMPLATE LIST ITEM
// ═══════════════════════════════════════════════════════════════════════════

function TemplateListItem({
  template,
  isSelected,
  onSelect,
  onHover,
}: {
  template: EmailTemplate;
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={onHover}
      className={cn(
        "w-full px-3 py-2.5 text-left transition-colors rounded-md",
        "flex flex-col gap-1",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
      )}
    >
      <div className="flex items-center gap-2">
        <CuteFileTextIcon className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="font-medium text-sm truncate">{template.name}</span>
        {template.category && (
          <span className="px-1.5 py-0.5 text-[10px] rounded bg-muted text-muted-foreground shrink-0">
            {template.category}
          </span>
        )}
        {template.usageCount && template.usageCount > 0 ? (
          <span className="text-[10px] text-muted-foreground shrink-0">
            {template.usageCount}x
          </span>
        ) : null}
      </div>
      {template.subject && (
        <div className="text-xs text-muted-foreground truncate pl-6">
          <VariableHighlight content={template.subject} />
        </div>
      )}
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// PREVIEW PANEL
// ═══════════════════════════════════════════════════════════════════════════

function PreviewPanel({
  template,
  variableValues,
  onVariableChange,
  onApply,
  onAISuggest,
  isLoadingSuggestions,
  t,
}: {
  template: EmailTemplate | null;
  variableValues: Record<string, string>;
  onVariableChange: (name: string, value: string) => void;
  onApply: () => void;
  onAISuggest?: () => void;
  isLoadingSuggestions?: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  if (!template) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        {t("compose.templatePicker.selectToPreview")}
      </div>
    );
  }

  const preview = applyTemplate(template, variableValues);
  const missingVars = template.variables.filter(
    (v) => !variableValues[v] || variableValues[v].trim() === "",
  );

  return (
    <div className="flex flex-col h-full">
      {template.variables.length > 0 && (
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium">
              {t("compose.templatePicker.variables")}
            </h4>
            {onAISuggest && missingVars.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={onAISuggest}
                disabled={isLoadingSuggestions}
                className="text-xs h-7"
              >
                {isLoadingSuggestions ? (
                  <CuteLoaderIcon className="h-3 w-3 mr-1 animate-spin" />
                ) : null}
                AI Suggest
              </Button>
            )}
          </div>
          <div className="grid gap-2">
            {template.variables.map((variable) => (
              <div key={variable} className="flex items-center gap-2">
                <Label
                  htmlFor={`var-${variable}`}
                  className="text-xs text-muted-foreground w-24 shrink-0"
                >
                  {`{${variable}}`}
                </Label>
                <Input
                  id={`var-${variable}`}
                  value={variableValues[variable] || ""}
                  onChange={(e) => onVariableChange(variable, e.target.value)}
                  placeholder={variable}
                  className="h-8 text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 p-4 overflow-auto">
        <h4 className="text-sm font-medium mb-2">
          {t("compose.templatePicker.preview")}
        </h4>
        {preview.subject && (
          <div className="mb-3">
            <div className="text-xs text-muted-foreground mb-1">
              {t("compose.templatePicker.subjectLabel")}
            </div>
            <div className="text-sm p-2 bg-muted/50 rounded">
              <VariableHighlight content={preview.subject} />
            </div>
          </div>
        )}
        <div>
          <div className="text-xs text-muted-foreground mb-1">
            {t("compose.templatePicker.bodyLabel")}
          </div>
          <div className="text-sm p-2 bg-muted/50 rounded whitespace-pre-wrap max-h-[200px] overflow-auto">
            <VariableHighlight content={preview.body} />
          </div>
        </div>
      </div>

      <div className="p-4 border-t">
        <Button
          onClick={onApply}
          className="w-full"
          disabled={missingVars.length > 0}
        >
          {missingVars.length > 0
            ? missingVars.length > 1
              ? t("compose.templatePicker.fillVariablesPlural", {
                  count: missingVars.length,
                })
              : t("compose.templatePicker.fillVariables", {
                  count: missingVars.length,
                })
            : t("compose.templatePicker.useTemplate")}
        </Button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// CREATE TEMPLATE DIALOG
// ═══════════════════════════════════════════════════════════════════════════

function CreateTemplateDialog({
  open,
  onOpenChange,
  onCreated,
  initialSubject,
  initialBody,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
  initialSubject?: string;
  initialBody?: string;
}) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState(initialSubject || "");
  const [body, setBody] = useState(initialBody || "");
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

  const variables = useMemo(() => extractAllVariables(subject, body), [subject, body]);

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
      if (!response.ok) throw new Error("Failed to create template");
      toast.success("Template created");
      onOpenChange(false);
      onCreated();
    } catch {
      toast.error("Failed to create template");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl z-[10002]">
        <DialogHeader>
          <DialogTitle>Create Template</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label className="text-sm font-medium">Name</Label>
            <Input
              placeholder="Template name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-sm font-medium">Subject</Label>
            <Input
              placeholder="Email subject with {variables}"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-sm font-medium">Body</Label>
            <Textarea
              placeholder="Hi {firstName}, ..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              className="mt-1 font-mono text-sm"
            />
          </div>
          <div>
            <Label className="text-sm font-medium">
              Category <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
            >
              <option value="">None</option>
              {TEMPLATE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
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
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving || !name.trim() || !body.trim()}>
            {isSaving ? "Saving..." : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function TemplatePicker({
  open,
  onOpenChange,
  onSelect,
  defaultVariables = {},
  currentDraft,
  conversationContext,
}: TemplatePickerProps) {
  const { t } = useTranslation();
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedTemplate, setSelectedTemplate] =
    useState<EmailTemplate | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>(
    {},
  );

  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (activeCategory !== "all") params.set("category", activeCategory);

      const response = await fetch(`/api/templates?${params}`);
      if (!response.ok) throw new Error("Failed to fetch templates");

      const data = await response.json();
      setTemplates(data.templates);
      setCategories(data.categories);
    } catch (err) {
      console.error("Failed to fetch templates:", err);
      setError(t("compose.templatePicker.errors.failedToLoad"));
    } finally {
      setIsLoading(false);
    }
  }, [search, activeCategory, t]);

  useEffect(() => {
    if (open) fetchTemplates();
  }, [open, fetchTemplates]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setActiveCategory("all");
      setSelectedTemplate(null);
      setVariableValues({});
    }
  }, [open]);

  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, string> = { ...defaultVariables };
      selectedTemplate.variables.forEach((v) => {
        if (!initial[v]) initial[v] = "";
      });
      setVariableValues(initial);
    }
  }, [selectedTemplate, defaultVariables]);

  const handleVariableChange = useCallback((name: string, value: string) => {
    setVariableValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleApply = useCallback(() => {
    if (!selectedTemplate) return;

    const result = applyTemplate(selectedTemplate, variableValues);
    onSelect(result.subject, result.body);
    onOpenChange(false);

    // Track usage (fire-and-forget)
    fetch(`/api/templates/${selectedTemplate.id}`, { method: "PUT" }).catch(
      () => {},
    );
  }, [selectedTemplate, variableValues, onSelect, onOpenChange]);

  const handleAISuggest = useCallback(async () => {
    if (!selectedTemplate || !conversationContext?.length) return;

    const missingVars = selectedTemplate.variables.filter(
      (v) => !variableValues[v] || variableValues[v].trim() === "",
    );
    if (missingVars.length === 0) return;

    setIsLoadingSuggestions(true);
    try {
      const response = await fetch("/api/ai/suggest-variables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variables: missingVars,
          conversationContext,
        }),
      });

      const data = await response.json();
      if (data.suggestions) {
        for (const s of data.suggestions) {
          if (s.confidence >= 0.3) {
            handleVariableChange(s.variable, s.value);
          }
        }
      }
    } catch {
      // Non-critical — don't toast
    } finally {
      setIsLoadingSuggestions(false);
    }
  }, [selectedTemplate, variableValues, conversationContext, handleVariableChange]);

  const handleAISave = useCallback(
    async (template: {
      name: string;
      subject?: string;
      body?: string;
      category: string;
    }) => {
      const response = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: template.name,
          subject: template.subject || "",
          body: template.body || "",
          category: template.category,
        }),
      });
      if (!response.ok) throw new Error("Failed to save template");
      fetchTemplates();
    },
    [fetchTemplates],
  );

  const handleAIUseNow = useCallback(
    (template: { subject?: string; body?: string }) => {
      onSelect(template.subject || "", template.body || "");
      onOpenChange(false);
    },
    [onSelect, onOpenChange],
  );

  const filteredTemplates = useMemo(() => {
    if (!search) return templates;
    const lowerSearch = search.toLowerCase();
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(lowerSearch) ||
        t.subject.toLowerCase().includes(lowerSearch) ||
        t.body.toLowerCase().includes(lowerSearch),
    );
  }, [templates, search]);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl h-[600px] flex flex-col p-0 z-[10001]">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle>{t("compose.templatePicker.title")}</DialogTitle>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateDialog(true)}
                >
                  Create
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAIGenerator(true)}
                >
                  AI Generate
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-1 overflow-hidden">
            <div className="w-1/2 border-r flex flex-col">
              <div className="p-3 border-b">
                <div className="relative">
                  <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={t("compose.templatePicker.searchPlaceholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 h-9"
                  />
                </div>
              </div>

              <Tabs
                value={activeCategory}
                onValueChange={setActiveCategory}
                className="flex flex-col flex-1 overflow-hidden"
              >
                <TabsList className="mx-3 mt-2 shrink-0 justify-start w-auto h-auto p-1 overflow-x-auto">
                  <TabsTrigger value="all" className="text-xs px-2 py-1">
                    {t("compose.templatePicker.all")}
                  </TabsTrigger>
                  {categories.map((cat) => (
                    <TabsTrigger
                      key={cat}
                      value={cat}
                      className="text-xs px-2 py-1 capitalize"
                    >
                      {cat}
                    </TabsTrigger>
                  ))}
                </TabsList>

                <TabsContent
                  value={activeCategory}
                  className="flex-1 overflow-hidden m-0"
                >
                  <ScrollArea className="h-full">
                    <div className="p-2 space-y-1">
                      {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <CuteLoaderIcon className="w-5 h-5 text-muted-foreground" />
                        </div>
                      ) : error ? (
                        <div className="text-center py-8 text-sm text-destructive">
                          {error}
                        </div>
                      ) : filteredTemplates.length === 0 ? (
                        <div className="text-center py-8 text-sm text-muted-foreground">
                          {search
                            ? t("compose.templatePicker.noTemplatesMatch")
                            : t("compose.templatePicker.noTemplatesYet")}
                        </div>
                      ) : (
                        filteredTemplates.map((template) => (
                          <TemplateListItem
                            key={template.id}
                            template={template}
                            isSelected={selectedTemplate?.id === template.id}
                            onSelect={() => setSelectedTemplate(template)}
                            onHover={() => setSelectedTemplate(template)}
                          />
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </TabsContent>
              </Tabs>
            </div>

            <div className="w-1/2 flex flex-col">
              <PreviewPanel
                template={selectedTemplate}
                variableValues={variableValues}
                onVariableChange={handleVariableChange}
                onApply={handleApply}
                onAISuggest={
                  conversationContext?.length ? handleAISuggest : undefined
                }
                isLoadingSuggestions={isLoadingSuggestions}
                t={t}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AITemplateGenerator
        type="email"
        open={showAIGenerator}
        onOpenChange={setShowAIGenerator}
        onSave={handleAISave}
        onUseNow={handleAIUseNow}
      />

      <CreateTemplateDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreated={fetchTemplates}
        initialSubject={currentDraft?.subject}
        initialBody={currentDraft?.body}
      />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TRIGGER BUTTON
// ═══════════════════════════════════════════════════════════════════════════

interface TemplatePickerButtonProps {
  onSelect: (subject: string, body: string) => void;
  defaultVariables?: Record<string, string>;
  currentDraft?: { subject?: string; body?: string };
  conversationContext?: string[];
  className?: string;
}

export function TemplatePickerButton({
  onSelect,
  defaultVariables,
  currentDraft,
  conversationContext,
  className,
}: TemplatePickerButtonProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className={cn("gap-2", className)}
      >
        <CuteFileTextIcon className="w-4 h-4" />
        <span className="hidden sm:inline">{t("compose.templates")}</span>
      </Button>
      <TemplatePicker
        open={open}
        onOpenChange={setOpen}
        onSelect={onSelect}
        defaultVariables={defaultVariables}
        currentDraft={currentDraft}
        conversationContext={conversationContext}
      />
    </>
  );
}

export default TemplatePicker;
