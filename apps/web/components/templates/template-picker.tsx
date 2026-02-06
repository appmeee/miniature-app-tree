"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useTemplates, type Template } from "@/hooks/use-templates";
import {
  extractVariables,
  applyVariables,
  hasVariables,
} from "@/lib/templates/template-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface TemplatePickerProps {
  /**
   * Callback when a template is selected and ready to insert.
   * The content will have all variables substituted.
   */
  onInsert: (content: string, template: Template) => void;
  /**
   * Optional trigger element. If not provided, a default button is rendered.
   */
  trigger?: React.ReactNode;
  /**
   * Whether the picker is open (controlled mode)
   */
  open?: boolean;
  /**
   * Callback when open state changes (controlled mode)
   */
  onOpenChange?: (open: boolean) => void;
  /**
   * Auto-fill context for common variables
   */
  autoFillContext?: {
    userName?: string;
    userEmail?: string;
    recipientName?: string;
    recipientEmail?: string;
  };
  /** Custom class name */
  className?: string;
}

interface VariableInputState {
  template: Template | null;
  variables: string[];
  values: Record<string, string>;
}

const initialVariableState: VariableInputState = {
  template: null,
  variables: [],
  values: {},
};

/**
 * Quick picker for inserting templates in the composer.
 * Shows a searchable list of templates and prompts for variable values if needed.
 */
export function TemplatePicker({
  onInsert,
  trigger,
  open: controlledOpen,
  onOpenChange,
  autoFillContext,
  className,
}: TemplatePickerProps) {
  const { templates, trackUsage, isLoading } = useTemplates();

  const [internalOpen, setInternalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [variableInput, setVariableInput] =
    useState<VariableInputState>(initialVariableState);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Controlled or uncontrolled open state
  const isOpen = controlledOpen ?? internalOpen;
  const setOpen = useCallback(
    (open: boolean) => {
      if (onOpenChange) {
        onOpenChange(open);
      } else {
        setInternalOpen(open);
      }
      if (!open) {
        setSearchQuery("");
        setSelectedCategory(null);
      }
    },
    [onOpenChange],
  );

  // Focus search input when popover opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Get unique categories - memoized to avoid recalculation on every render
  const categories = useMemo(
    () =>
      [
        ...new Set(templates.map((t) => t.category).filter(Boolean)),
      ] as string[],
    [templates],
  );

  // Filter templates - memoized to avoid recalculation on every render
  const filteredTemplates = useMemo(
    () =>
      templates.filter((t) => {
        if (selectedCategory && t.category !== selectedCategory) return false;
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          return (
            t.name.toLowerCase().includes(query) ||
            t.content.toLowerCase().includes(query) ||
            (t.shortcut?.toLowerCase().includes(query) ?? false)
          );
        }
        return true;
      }),
    [templates, selectedCategory, searchQuery],
  );

  // Handle template selection
  const handleSelectTemplate = useCallback(
    (template: Template) => {
      const variables = extractVariables(template.content);

      if (variables.length === 0) {
        // No variables, insert directly
        trackUsage(template.id);
        onInsert(template.content, template);
        setOpen(false);
      } else {
        // Has variables, show input dialog
        const autoFillValues: Record<string, string> = {};

        // Auto-fill common variables from context
        if (autoFillContext) {
          const now = new Date();
          autoFillValues.date = now.toLocaleDateString();
          autoFillValues.time = now.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          autoFillValues.dayOfWeek = now.toLocaleDateString([], {
            weekday: "long",
          });

          if (autoFillContext.userName) {
            autoFillValues.userName = autoFillContext.userName;
            autoFillValues.myName = autoFillContext.userName;
            autoFillValues.name = autoFillContext.userName;
          }
          if (autoFillContext.userEmail) {
            autoFillValues.userEmail = autoFillContext.userEmail;
            autoFillValues.myEmail = autoFillContext.userEmail;
          }
          if (autoFillContext.recipientName) {
            autoFillValues.recipientName = autoFillContext.recipientName;
            autoFillValues.recipient = autoFillContext.recipientName;
            autoFillValues.theirName = autoFillContext.recipientName;
          }
          if (autoFillContext.recipientEmail) {
            autoFillValues.recipientEmail = autoFillContext.recipientEmail;
          }
        }

        // Pre-fill values that we can auto-fill
        const prefilled: Record<string, string> = {};
        for (const variable of variables) {
          if (autoFillValues[variable]) {
            prefilled[variable] = autoFillValues[variable];
          }
        }

        setVariableInput({
          template,
          variables,
          values: prefilled,
        });
        setOpen(false);
      }
    },
    [autoFillContext, onInsert, setOpen, trackUsage],
  );

  // Handle variable form submission
  const handleVariableSubmit = useCallback(() => {
    if (!variableInput.template) return;

    const content = applyVariables(
      variableInput.template.content,
      variableInput.values,
    );
    trackUsage(variableInput.template.id);
    onInsert(content, variableInput.template);
    setVariableInput(initialVariableState);
  }, [variableInput, onInsert, trackUsage]);

  // Check if all required variables are filled
  const allVariablesFilled = variableInput.variables.every((v) =>
    variableInput.values[v]?.trim(),
  );

  // Preview with current variable values
  const previewContent = variableInput.template
    ? applyVariables(variableInput.template.content, variableInput.values)
    : "";

  return (
    <>
      <Popover open={isOpen} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          {trigger || (
            <Button variant="outline" size="sm" className={className}>
              Templates
            </Button>
          )}
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <div className="p-2 border-b">
            <Input
              ref={searchInputRef}
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9"
            />
          </div>

          {/* Category filter */}
          {categories.length > 0 && (
            <div className="p-2 border-b flex flex-wrap gap-1">
              <Badge
                variant={selectedCategory === null ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedCategory(null)}
              >
                All
              </Badge>
              {categories.map((cat) => (
                <Badge
                  key={cat}
                  variant={selectedCategory === cat ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </Badge>
              ))}
            </div>
          )}

          {/* Template list */}
          <div className="max-h-64 overflow-y-auto">
            {isLoading ? (
              <div className="p-4 text-center text-muted-foreground text-sm">
                Loading...
              </div>
            ) : filteredTemplates.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground text-sm">
                {searchQuery
                  ? "No matching templates"
                  : "No templates available"}
              </div>
            ) : (
              filteredTemplates.map((template) => (
                <TemplateListItem
                  key={template.id}
                  template={template}
                  onSelect={handleSelectTemplate}
                />
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Variable Input Dialog */}
      <Dialog
        open={variableInput.template !== null}
        onOpenChange={(open) => !open && setVariableInput(initialVariableState)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fill in Variables</DialogTitle>
            <DialogDescription>
              Enter values for the template variables below.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {variableInput.variables.map((variable) => (
              <div key={variable}>
                <label className="text-sm font-medium block mb-1 capitalize">
                  {variable.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}
                </label>
                <Input
                  placeholder={`Enter ${variable}`}
                  value={variableInput.values[variable] || ""}
                  onChange={(e) =>
                    setVariableInput((prev) => ({
                      ...prev,
                      values: { ...prev.values, [variable]: e.target.value },
                    }))
                  }
                  autoFocus={variableInput.variables.indexOf(variable) === 0}
                />
              </div>
            ))}

            {/* Preview */}
            <div>
              <label className="text-sm font-medium block mb-1">Preview</label>
              <div className="p-3 rounded-md bg-muted text-sm whitespace-pre-wrap max-h-32 overflow-y-auto">
                {previewContent}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setVariableInput(initialVariableState)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleVariableSubmit}
              disabled={!allVariablesFilled}
            >
              Insert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Template list item component
interface TemplateListItemProps {
  template: Template;
  onSelect: (template: Template) => void;
}

function TemplateListItem({ template, onSelect }: TemplateListItemProps) {
  const hasVars = hasVariables(template.content);
  const preview =
    template.content.length > 60
      ? template.content.substring(0, 60) + "..."
      : template.content;

  return (
    <button
      className={cn(
        "w-full text-left p-2 hover:bg-accent transition-colors",
        "border-b border-border/50 last:border-0",
      )}
      onClick={() => onSelect(template)}
    >
      <div className="flex items-center gap-2 mb-0.5">
        <span className="font-medium text-sm truncate">{template.name}</span>
        {template.shortcut && (
          <Badge variant="outline" className="font-mono text-xs h-5 px-1">
            ;{template.shortcut}
          </Badge>
        )}
        {hasVars && (
          <Badge variant="secondary" className="text-xs h-5 px-1">
            Has variables
          </Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground line-clamp-1">{preview}</p>
    </button>
  );
}

/**
 * Inline template trigger that appears when typing a shortcut prefix.
 * Use this in a composer to show template suggestions as the user types.
 */
interface InlineTemplatePickerProps {
  /** The current text being typed */
  typedText: string;
  /** Callback when a template is selected */
  onInsert: (content: string, template: Template) => void;
  /** The trigger prefix (default: ";") */
  triggerPrefix?: string;
  /** Auto-fill context */
  autoFillContext?: TemplatePickerProps["autoFillContext"];
}

export function useInlineTemplatePicker({
  typedText,
  onInsert,
  triggerPrefix = ";",
  autoFillContext,
}: InlineTemplatePickerProps) {
  const { getByShortcut, trackUsage } = useTemplates();
  const [isExpanding, setIsExpanding] = useState(false);

  // Check if the typed text ends with a potential shortcut
  const checkAndExpand = useCallback(async () => {
    // Find the last word that starts with the trigger prefix
    const words = typedText.split(/\s/);
    const lastWord = words[words.length - 1];

    if (!lastWord.startsWith(triggerPrefix)) {
      return null;
    }

    const shortcut = lastWord.slice(triggerPrefix.length);
    if (!shortcut || shortcut.length < 2) {
      return null;
    }

    setIsExpanding(true);
    try {
      const template = await getByShortcut(shortcut);

      if (template) {
        const variables = extractVariables(template.content);

        if (variables.length === 0) {
          // No variables, can expand directly
          trackUsage(template.id);
          const newText =
            typedText.slice(0, -lastWord.length) + template.content;
          onInsert(newText, template);
          return template;
        } else {
          // Has variables - return template but don't auto-expand
          // The component using this hook should show a variable input dialog
          return template;
        }
      }
    } finally {
      setIsExpanding(false);
    }

    return null;
  }, [typedText, triggerPrefix, getByShortcut, trackUsage, onInsert]);

  return {
    checkAndExpand,
    isExpanding,
  };
}
