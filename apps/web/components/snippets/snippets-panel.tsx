"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  CutePlusIcon,
  CuteSearchIcon,
  CuteEditIcon,
  CuteTrashIcon,
  CuteCopyIcon,
  CuteChevronRightIcon,
  CuteSnippetIcon,
} from "@/components/icons/cute-icons";

// Snippet type
interface Snippet {
  id: string;
  name: string;
  content: string;
  shortcut: string | null;
  category: string | null;
  isTeam: boolean;
  usageCount: number;
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

// Lightning icon for shortcuts
function LightningIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

// Variable highlight component
function VariableHighlight({ content }: { content: string }) {
  // Split content by variables and render with highlighting
  const parts = content.split(/(\{[a-zA-Z_][a-zA-Z0-9_]*\})/g);

  return (
    <span>
      {parts.map((part, i) => {
        if (part.match(/^\{[a-zA-Z_][a-zA-Z0-9_]*\}$/)) {
          return (
            <span
              key={i}
              className="px-1 py-0.5 mx-0.5 rounded bg-brand-500/20 text-brand-400 font-mono text-xs"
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

interface SnippetsPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInsert?: (content: string) => void;
}

export function SnippetsPanel({
  open,
  onOpenChange,
  onInsert,
}: SnippetsPanelProps) {
  const [snippets, setSnippets] = React.useState<Snippet[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(
    null,
  );
  const [categories, setCategories] = React.useState<string[]>([]);
  const [editingSnippet, setEditingSnippet] = React.useState<Snippet | null>(
    null,
  );
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [expandPreview, setExpandPreview] = React.useState<{
    snippet: Snippet;
    variables: Record<string, string>;
  } | null>(null);

  // Fetch snippets
  const fetchSnippets = React.useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (selectedCategory) params.set("category", selectedCategory);

      const response = await fetch(`/api/snippets?${params}`);
      if (!response.ok) throw new Error("Failed to fetch snippets");

      const data = await response.json();
      setSnippets(data.snippets);
      setCategories(data.categories);
    } catch (error) {
      console.error("Error fetching snippets:", error);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory]);

  React.useEffect(() => {
    if (open) {
      fetchSnippets();
    }
  }, [open, fetchSnippets]);

  // Debounced search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (open) fetchSnippets();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, open, fetchSnippets]);

  // Handle snippet insertion
  const handleInsert = async (snippet: Snippet) => {
    if (snippet.variables.length > 0) {
      // Show variable expansion UI
      setExpandPreview({
        snippet,
        variables: Object.fromEntries(snippet.variables.map((v) => [v, ""])),
      });
    } else {
      // Direct insert
      onInsert?.(snippet.content);
      onOpenChange(false);
    }
  };

  // Handle expanded insert
  const handleExpandedInsert = async () => {
    if (!expandPreview) return;

    try {
      const response = await fetch(
        `/api/snippets/${expandPreview.snippet.id}/expand`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variables: expandPreview.variables }),
        },
      );

      if (!response.ok) throw new Error("Failed to expand snippet");

      const data = await response.json();
      onInsert?.(data.expanded);
      onOpenChange(false);
      setExpandPreview(null);
    } catch (error) {
      console.error("Error expanding snippet:", error);
    }
  };

  // Delete snippet
  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/snippets/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete snippet");
      fetchSnippets();
    } catch (error) {
      console.error("Error deleting snippet:", error);
    }
  };

  // Copy to clipboard
  const handleCopy = async (content: string) => {
    await navigator.clipboard.writeText(content);
  };

  // Filter snippets
  const filteredSnippets = React.useMemo(() => {
    return snippets.filter((s) => {
      if (selectedCategory && s.category !== selectedCategory) return false;
      return true;
    });
  }, [snippets, selectedCategory]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[600px] p-0 gap-0 overflow-hidden">
        <AnimatePresence mode="wait">
          {expandPreview ? (
            <motion.div
              key="expand"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex flex-col h-full"
            >
              <DialogHeader className="px-6 py-4 border-b">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setExpandPreview(null)}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <CuteChevronRightIcon className="w-4 h-4 rotate-180" />
                  </button>
                  <div>
                    <DialogTitle>Fill in variables</DialogTitle>
                    <DialogDescription>
                      Complete the placeholders to insert your snippet
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 p-6 space-y-6 overflow-auto">
                {/* Variable inputs */}
                <div className="space-y-4">
                  {expandPreview.snippet.variables.map((variable) => (
                    <div key={variable}>
                      <label className="text-sm font-medium text-foreground">
                        {variable}
                      </label>
                      <Input
                        value={expandPreview.variables[variable] || ""}
                        onChange={(e) =>
                          setExpandPreview({
                            ...expandPreview,
                            variables: {
                              ...expandPreview.variables,
                              [variable]: e.target.value,
                            },
                          })
                        }
                        placeholder={`Enter ${variable}...`}
                        className="mt-1.5"
                      />
                    </div>
                  ))}
                </div>

                {/* Live preview */}
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Preview
                  </label>
                  <div className="mt-2 p-4 rounded-lg bg-muted/50 border border-border/50">
                    <p className="text-sm whitespace-pre-wrap">
                      {expandPreview.snippet.content.replace(
                        /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g,
                        (_, varName) =>
                          expandPreview.variables[varName] || `{${varName}}`,
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t bg-muted/30">
                <Button onClick={handleExpandedInsert} className="w-full">
                  Insert Snippet
                </Button>
              </div>
            </motion.div>
          ) : editingSnippet || showCreateForm ? (
            <SnippetForm
              snippet={editingSnippet}
              onClose={() => {
                setEditingSnippet(null);
                setShowCreateForm(false);
              }}
              onSave={() => {
                setEditingSnippet(null);
                setShowCreateForm(false);
                fetchSnippets();
              }}
            />
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col h-full"
            >
              <DialogHeader className="px-6 py-4 border-b shrink-0">
                <div className="flex items-center justify-between pr-8">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-500/20 dark:to-amber-500/10 shadow-sm">
                      <CuteSnippetIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <DialogTitle>Snippets</DialogTitle>
                      <DialogDescription>
                        Reusable text templates with variables
                      </DialogDescription>
                    </div>
                  </div>
                  <Button size="sm" onClick={() => setShowCreateForm(true)}>
                    <CutePlusIcon className="w-4 h-4 mr-2" />
                    New Snippet
                  </Button>
                </div>
              </DialogHeader>

              {/* Search & Filters */}
              <div className="px-6 py-3 border-b shrink-0">
                <div className="relative">
                  <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search snippets..."
                    className="pl-10"
                  />
                </div>

                {categories.length > 0 && (
                  <div className="flex gap-2 mt-3 flex-wrap">
                    <button
                      onClick={() => setSelectedCategory(null)}
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                        !selectedCategory
                          ? "bg-brand-500 text-white"
                          : "bg-muted hover:bg-muted/80 text-muted-foreground",
                      )}
                    >
                      All
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                          selectedCategory === cat
                            ? "bg-brand-500 text-white"
                            : "bg-muted hover:bg-muted/80 text-muted-foreground",
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Snippets List */}
              <ScrollArea className="flex-1">
                <div className="p-4 space-y-2">
                  {loading ? (
                    <div className="flex items-center justify-center py-12">
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          ease: "linear",
                        }}
                        className="w-6 h-6 border-2 border-brand-500/30 border-t-brand-500 rounded-full"
                      />
                    </div>
                  ) : filteredSnippets.length === 0 ? (
                    <div className="text-center py-12">
                      <CuteSnippetIcon className="w-12 h-12 mx-auto text-muted-foreground/30 mb-4" />
                      <p className="text-muted-foreground">No snippets found</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => setShowCreateForm(true)}
                      >
                        Create your first snippet
                      </Button>
                    </div>
                  ) : (
                    filteredSnippets.map((snippet, index) => (
                      <motion.div
                        key={snippet.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className={cn(
                          "p-4 rounded-lg border border-border/50",
                          "bg-card hover:bg-accent/30 transition-colors",
                          "group cursor-pointer",
                        )}
                        onClick={() => handleInsert(snippet)}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium text-sm truncate">
                                {snippet.name}
                              </h4>
                              {snippet.shortcut && (
                                <Badge variant="secondary" className="shrink-0">
                                  <LightningIcon className="w-3 h-3 mr-1" />;
                                  {snippet.shortcut}
                                </Badge>
                              )}
                              {snippet.isTeam && (
                                <Badge variant="outline" className="shrink-0">
                                  Team
                                </Badge>
                              )}
                            </div>

                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              <VariableHighlight content={snippet.content} />
                            </p>

                            {snippet.variables.length > 0 && (
                              <div className="flex gap-1 mt-2">
                                {snippet.variables.map((v) => (
                                  <span
                                    key={v}
                                    className="px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-500 text-[10px] font-mono"
                                  >
                                    {v}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopy(snippet.content);
                              }}
                              className="p-1.5 rounded hover:bg-muted transition-colors"
                              title="Copy"
                              aria-label="Copy"
                            >
                              <CuteCopyIcon className="w-4 h-4 text-muted-foreground" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSnippet(snippet);
                              }}
                              className="p-1.5 rounded hover:bg-muted transition-colors"
                              title="Edit"
                              aria-label="Edit"
                            >
                              <CuteEditIcon className="w-4 h-4 text-muted-foreground" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(snippet.id);
                              }}
                              className="p-1.5 rounded hover:bg-destructive/10 transition-colors"
                              title="Delete"
                              aria-label="Delete"
                            >
                              <CuteTrashIcon className="w-4 h-4 text-destructive" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}

// Snippet Create/Edit Form
interface SnippetFormProps {
  snippet?: Snippet | null;
  onClose: () => void;
  onSave: () => void;
}

function SnippetForm({ snippet, onClose, onSave }: SnippetFormProps) {
  const [name, setName] = React.useState(snippet?.name || "");
  const [content, setContent] = React.useState(snippet?.content || "");
  const [shortcut, setShortcut] = React.useState(snippet?.shortcut || "");
  const [category, setCategory] = React.useState(snippet?.category || "");
  const [saving, setSaving] = React.useState(false);

  // Extract variables from content
  const variables = React.useMemo(() => {
    const matches = content.match(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g);
    if (!matches) return [];
    return [...new Set(matches.map((m) => m.slice(1, -1)))];
  }, [content]);

  const handleSave = async () => {
    try {
      setSaving(true);

      const url = snippet ? `/api/snippets/${snippet.id}` : "/api/snippets";
      const method = snippet ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          content,
          shortcut: shortcut || null,
          category: category || null,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save snippet");
      }

      onSave();
    } catch (error) {
      console.error("Error saving snippet:", error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="flex flex-col h-full"
    >
      <DialogHeader className="px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-accent transition-colors"
          >
            <CuteChevronRightIcon className="w-4 h-4 rotate-180" />
          </button>
          <div>
            <DialogTitle>
              {snippet ? "Edit Snippet" : "Create Snippet"}
            </DialogTitle>
            <DialogDescription>
              {snippet
                ? "Modify your text template"
                : "Create a reusable text template"}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="flex-1 p-6 space-y-4 overflow-auto">
        <div>
          <label className="text-sm font-medium">Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Follow-up email"
            className="mt-1.5"
          />
        </div>

        <div>
          <label className="text-sm font-medium">Content</label>
          <p className="text-xs text-muted-foreground mt-1">
            Use {"{"}variable{"}"} syntax for placeholders
          </p>
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Hi {name}, just following up on {topic}..."
            className="mt-1.5 min-h-[150px] font-mono text-sm"
          />

          {variables.length > 0 && (
            <div className="flex gap-1 mt-2 flex-wrap">
              <span className="text-xs text-muted-foreground mr-1">
                Variables:
              </span>
              {variables.map((v) => (
                <span
                  key={v}
                  className="px-1.5 py-0.5 rounded bg-brand-500/10 text-brand-500 text-xs font-mono"
                >
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium">Shortcut</label>
            <p className="text-xs text-muted-foreground mt-1">
              Type ;shortcut to insert
            </p>
            <div className="relative mt-1.5">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                ;
              </span>
              <Input
                value={shortcut}
                onChange={(e) =>
                  setShortcut(
                    e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""),
                  )
                }
                placeholder="followup"
                className="pl-6"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Category</label>
            <p className="text-xs text-muted-foreground mt-1">
              For organization
            </p>
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Sales, Support"
              className="mt-1.5"
            />
          </div>
        </div>
      </div>

      <div className="px-6 py-4 border-t bg-muted/30 flex gap-3 justify-end">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={!name || !content || saving}>
          {saving ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
            />
          ) : (
            <>Save Snippet</>
          )}
        </Button>
      </div>
    </motion.div>
  );
}

// Hook for snippet insertion trigger
export function useSnippetTrigger(
  inputRef: React.RefObject<HTMLTextAreaElement | HTMLInputElement | null>,
  onSnippetFound: (snippet: {
    id: string;
    content: string;
    variables: string[];
  }) => void,
) {
  const checkForTrigger = React.useCallback(async () => {
    const input = inputRef.current;
    if (!input) return;

    const value = input.value;
    const cursorPos = input.selectionStart || 0;

    // Look for ;shortcut pattern before cursor
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/;([a-z0-9_-]+)$/i);

    if (match) {
      const shortcut = match[1];

      try {
        const response = await fetch(`/api/snippets/by-shortcut?s=${shortcut}`);
        if (response.ok) {
          const data = await response.json();
          onSnippetFound(data.snippet);
        }
      } catch (error) {
        // Snippet not found, ignore
      }
    }
  }, [inputRef, onSnippetFound]);

  return { checkForTrigger };
}
