"use client";

import { useState, useCallback } from "react";
import {
  useTemplates,
  type Template,
  type CreateTemplateInput,
  type UpdateTemplateInput,
} from "@/hooks/use-templates";
import {
  extractVariables,
  previewTemplate,
} from "@/lib/templates/template-utils";
import { useSubscription } from "@/hooks/use-subscription";
import { AITemplateGenerator } from "@/components/templates/ai-template-generator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface TemplateManagerProps {
  /** Callback when a template is selected for use */
  onSelectTemplate?: (template: Template) => void;
  /** Custom class name */
  className?: string;
}

type EditorMode = "create" | "edit" | null;

interface EditorState {
  mode: EditorMode;
  template: Template | null;
  name: string;
  content: string;
  shortcut: string;
  category: string;
}

const initialEditorState: EditorState = {
  mode: null,
  template: null,
  name: "",
  content: "",
  shortcut: "",
  category: "",
};

/**
 * Full template management UI with list, create, edit, and delete functionality.
 */
export function TemplateManager({
  onSelectTemplate,
  className,
}: TemplateManagerProps) {
  const {
    templates,
    categories,
    limit,
    count,
    canCreate,
    isLoading,
    error,
    isSaving,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  } = useTemplates();

  const { tier } = useSubscription();
  const [showAIGenerator, setShowAIGenerator] = useState(false);

  const [editor, setEditor] = useState<EditorState>(initialEditorState);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<Template | null>(null);

  // Filter templates
  const filteredTemplates = templates.filter((t) => {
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
  });

  // Open create dialog
  const handleCreate = useCallback(() => {
    if (!canCreate) return;
    setEditor({
      mode: "create",
      template: null,
      name: "",
      content: "",
      shortcut: "",
      category: selectedCategory || "",
    });
  }, [canCreate, selectedCategory]);

  // Open edit dialog
  const handleEdit = useCallback((template: Template) => {
    setEditor({
      mode: "edit",
      template,
      name: template.name,
      content: template.content,
      shortcut: template.shortcut || "",
      category: template.category || "",
    });
  }, []);

  // Close editor
  const handleCloseEditor = useCallback(() => {
    setEditor(initialEditorState);
  }, []);

  // Save template
  const handleSave = useCallback(async () => {
    if (!editor.name.trim() || !editor.content.trim()) return;

    try {
      if (editor.mode === "create") {
        const input: CreateTemplateInput = {
          name: editor.name.trim(),
          content: editor.content,
          shortcut: editor.shortcut.trim() || null,
          category: editor.category.trim() || null,
        };
        await createTemplate(input);
      } else if (editor.mode === "edit" && editor.template) {
        const input: UpdateTemplateInput = {
          name: editor.name.trim(),
          content: editor.content,
          shortcut: editor.shortcut.trim() || null,
          category: editor.category.trim() || null,
        };
        await updateTemplate(editor.template.id, input);
      }
      handleCloseEditor();
    } catch {
      // Error is set in the hook
    }
  }, [editor, createTemplate, updateTemplate, handleCloseEditor]);

  // Delete template
  const handleDelete = useCallback(async () => {
    if (!deleteConfirm) return;
    try {
      await deleteTemplate(deleteConfirm.id);
      setDeleteConfirm(null);
    } catch {
      // Error is set in the hook
    }
  }, [deleteConfirm, deleteTemplate]);

  // Extract variables from current editor content
  const editorVariables = extractVariables(editor.content);
  const editorPreview = previewTemplate(editor.content);

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">Message Templates</h2>
          <p className="text-sm text-muted-foreground">
            {limit === -1 ? (
              "Unlimited templates"
            ) : (
              <>
                {count} / {limit} templates used
              </>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setShowAIGenerator(true)}
          >
            AI Generate
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!canCreate}
            title={
              !canCreate
                ? `Upgrade to create more templates (${tier} plan limit: ${limit})`
                : undefined
            }
          >
            New Template
          </Button>
        </div>
      </div>

      {/* Limit warning */}
      {!canCreate && (
        <div className="mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-sm">
          You have reached your template limit ({limit}). Upgrade to{" "}
          {tier === "free" ? "Pro" : tier === "pro" ? "Business" : "Enterprise"}{" "}
          for more templates.
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
          {error}
        </div>
      )}

      {/* Search and filter */}
      <div className="flex gap-2 mb-4">
        <Input
          placeholder="Search templates..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1"
        />
        {categories.length > 0 && (
          <select
            value={selectedCategory || ""}
            onChange={(e) => setSelectedCategory(e.target.value || null)}
            className="px-3 py-2 rounded-md border border-input bg-background text-sm"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Template list */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {isLoading ? (
          <div className="text-center text-muted-foreground py-8">
            Loading templates...
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            {searchQuery || selectedCategory
              ? "No matching templates found"
              : "No templates yet. Create your first one!"}
          </div>
        ) : (
          filteredTemplates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              onSelect={onSelectTemplate}
              onEdit={handleEdit}
              onDelete={setDeleteConfirm}
            />
          ))
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog
        open={editor.mode !== null}
        onOpenChange={(open) => !open && handleCloseEditor()}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editor.mode === "create" ? "Create Template" : "Edit Template"}
            </DialogTitle>
            <DialogDescription>
              Use {"{{variableName}}"} syntax for dynamic content that will be
              filled in when using the template.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Name */}
            <div>
              <label className="text-sm font-medium block mb-1">Name</label>
              <Input
                placeholder="Template name"
                value={editor.name}
                onChange={(e) =>
                  setEditor((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>

            {/* Shortcut */}
            <div>
              <label className="text-sm font-medium block mb-1">
                Shortcut{" "}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">;</span>
                <Input
                  placeholder="followup"
                  value={editor.shortcut}
                  onChange={(e) =>
                    setEditor((prev) => ({
                      ...prev,
                      shortcut: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""),
                    }))
                  }
                  className="flex-1"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Type ;{editor.shortcut || "shortcut"} in the composer to quickly
                insert this template
              </p>
            </div>

            {/* Category */}
            <div>
              <label className="text-sm font-medium block mb-1">
                Category{" "}
                <span className="text-muted-foreground font-normal">
                  (optional)
                </span>
              </label>
              <Input
                placeholder="e.g., Sales, Support, Personal"
                value={editor.category}
                onChange={(e) =>
                  setEditor((prev) => ({ ...prev, category: e.target.value }))
                }
                list="category-suggestions"
              />
              {categories.length > 0 && (
                <datalist id="category-suggestions">
                  {categories.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              )}
            </div>

            {/* Content */}
            <div>
              <label className="text-sm font-medium block mb-1">Content</label>
              <Textarea
                placeholder="Hi {{name}}, thank you for reaching out about {{topic}}..."
                value={editor.content}
                onChange={(e) =>
                  setEditor((prev) => ({ ...prev, content: e.target.value }))
                }
                rows={6}
                className="font-mono text-sm"
              />
            </div>

            {/* Variables preview */}
            {editorVariables.length > 0 && (
              <div>
                <label className="text-sm font-medium block mb-1">
                  Variables
                </label>
                <div className="flex flex-wrap gap-1">
                  {editorVariables.map((variable) => (
                    <Badge key={variable} variant="secondary">
                      {variable}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Preview */}
            {editor.content && (
              <div>
                <label className="text-sm font-medium block mb-1">
                  Preview
                </label>
                <div className="p-3 rounded-md bg-muted text-sm whitespace-pre-wrap">
                  {editorPreview}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleCloseEditor}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={
                isSaving || !editor.name.trim() || !editor.content.trim()
              }
            >
              {isSaving
                ? "Saving..."
                : editor.mode === "create"
                  ? "Create"
                  : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirm !== null}
        onOpenChange={(open) => !open && setDeleteConfirm(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Template</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteConfirm?.name}
              &rdquo;? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteConfirm(null)}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isSaving}
            >
              {isSaving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AITemplateGenerator
        type="snippet"
        open={showAIGenerator}
        onOpenChange={setShowAIGenerator}
        onSave={async (template) => {
          await createTemplate({
            name: template.name,
            content: template.content || "",
            shortcut: template.shortcut || null,
            category: template.category || null,
          });
        }}
      />
    </div>
  );
}

// Template card component
interface TemplateCardProps {
  template: Template;
  onSelect?: (template: Template) => void;
  onEdit: (template: Template) => void;
  onDelete: (template: Template) => void;
}

function TemplateCard({
  template,
  onSelect,
  onEdit,
  onDelete,
}: TemplateCardProps) {
  const variables = extractVariables(template.content);
  const preview =
    template.content.length > 100
      ? template.content.substring(0, 100) + "..."
      : template.content;

  return (
    <div className="p-3 rounded-lg border border-border bg-card hover:border-primary/50 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-medium truncate">{template.name}</h3>
            {template.shortcut && (
              <Badge variant="outline" className="font-mono text-xs">
                ;{template.shortcut}
              </Badge>
            )}
            {template.isTeam && (
              <Badge variant="secondary" className="text-xs">
                Team
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {preview}
          </p>
          {(template.category || variables.length > 0 || template.usageCount > 0) && (
            <div className="flex items-center gap-2 mt-2">
              {template.category && (
                <Badge variant="secondary" className="text-xs">
                  {template.category}
                </Badge>
              )}
              {variables.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {variables.length} variable{variables.length !== 1 ? "s" : ""}
                </span>
              )}
              {template.usageCount > 0 && (
                <span className="text-xs text-muted-foreground">
                  Used {template.usageCount}x
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          {onSelect && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onSelect(template)}
            >
              Use
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => onEdit(template)}>
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(template)}
          >
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
