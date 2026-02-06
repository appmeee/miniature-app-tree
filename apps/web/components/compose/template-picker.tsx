"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { applyTemplate } from "@/lib/email/templates.shared";
import {
  CuteSearchIcon,
  CuteFileTextIcon,
  CuteLoaderIcon,
} from "@/components/icons";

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
  updatedAt: string;
}

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (subject: string, body: string) => void;
  /** Pre-fill variable values (e.g., from contact context) */
  defaultVariables?: Record<string, string>;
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

interface TemplateListItemProps {
  template: EmailTemplate;
  isSelected: boolean;
  onSelect: () => void;
  onHover: () => void;
}

function TemplateListItem({
  template,
  isSelected,
  onSelect,
  onHover,
}: TemplateListItemProps) {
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

interface PreviewPanelProps {
  template: EmailTemplate | null;
  variableValues: Record<string, string>;
  onVariableChange: (name: string, value: string) => void;
  onApply: () => void;
}

function PreviewPanel({
  template,
  variableValues,
  onVariableChange,
  onApply,
  t,
}: PreviewPanelProps & {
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
      {/* Variable inputs */}
      {template.variables.length > 0 && (
        <div className="p-4 border-b space-y-3">
          <h4 className="text-sm font-medium">
            {t("compose.templatePicker.variables")}
          </h4>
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

      {/* Preview */}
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

      {/* Apply button */}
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
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function TemplatePicker({
  open,
  onOpenChange,
  onSelect,
  defaultVariables = {},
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

  // Fetch templates
  const fetchTemplates = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (activeCategory !== "all") params.set("category", activeCategory);

      const response = await fetch(`/api/templates?${params}`);
      if (!response.ok) {
        throw new Error("Failed to fetch templates");
      }

      const data = await response.json();
      setTemplates(data.templates);
      setCategories(data.categories);
    } catch (err) {
      console.error("Failed to fetch templates:", err);
      setError(t("compose.templatePicker.errors.failedToLoad"));
    } finally {
      setIsLoading(false);
    }
  }, [search, activeCategory]);

  // Fetch on open and when filters change
  useEffect(() => {
    if (open) {
      fetchTemplates();
    }
  }, [open, fetchTemplates]);

  // Reset state when closing
  useEffect(() => {
    if (!open) {
      setSearch("");
      setActiveCategory("all");
      setSelectedTemplate(null);
      setVariableValues({});
    }
  }, [open]);

  // Initialize variable values when template is selected
  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, string> = { ...defaultVariables };
      selectedTemplate.variables.forEach((v) => {
        if (!initial[v]) {
          initial[v] = "";
        }
      });
      setVariableValues(initial);
    }
  }, [selectedTemplate, defaultVariables]);

  // Handle variable change
  const handleVariableChange = useCallback((name: string, value: string) => {
    setVariableValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  // Handle apply
  const handleApply = useCallback(() => {
    if (!selectedTemplate) return;

    const result = applyTemplate(selectedTemplate, variableValues);
    onSelect(result.subject, result.body);
    onOpenChange(false);
  }, [selectedTemplate, variableValues, onSelect, onOpenChange]);

  // Filter templates based on search (client-side filtering for instant feedback)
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl h-[600px] flex flex-col p-0 z-[10001]">
        <DialogHeader className="px-6 py-4 border-b shrink-0">
          <DialogTitle>{t("compose.templatePicker.title")}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-1 overflow-hidden">
          {/* Left panel: Template list */}
          <div className="w-1/2 border-r flex flex-col">
            {/* Search */}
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

            {/* Category tabs */}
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

          {/* Right panel: Preview */}
          <div className="w-1/2 flex flex-col">
            <PreviewPanel
              template={selectedTemplate}
              variableValues={variableValues}
              onVariableChange={handleVariableChange}
              onApply={handleApply}
              t={t}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TRIGGER BUTTON
// ═══════════════════════════════════════════════════════════════════════════

interface TemplatePickerButtonProps {
  onSelect: (subject: string, body: string) => void;
  defaultVariables?: Record<string, string>;
  className?: string;
}

export function TemplatePickerButton({
  onSelect,
  defaultVariables,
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
      />
    </>
  );
}

export default TemplatePicker;
