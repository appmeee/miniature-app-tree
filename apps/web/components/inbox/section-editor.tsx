"use client";

import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface FilterRule {
  field: string;
  operator: string;
  value: string | boolean | string[];
}

interface SectionData {
  id?: string;
  name: string;
  icon: string;
  color: string;
  rules: FilterRule[];
}

const ICONS = [
  { value: "star", label: "Star" },
  { value: "mail", label: "Mail" },
  { value: "users", label: "Users" },
  { value: "message-circle", label: "Chat" },
  { value: "inbox", label: "Inbox" },
];

const COLORS = [
  "#F59E0B", "#3B82F6", "#8B5CF6", "#10B981", "#EF4444",
  "#EC4899", "#F97316", "#06B6D4",
];

const FIELDS = [
  { value: "platform", label: "Platform" },
  { value: "sender", label: "Sender" },
  { value: "subject", label: "Subject" },
  { value: "starred", label: "Starred" },
  { value: "isUnread", label: "Unread" },
  { value: "hasAttachment", label: "Has Attachment" },
  { value: "aiCategory", label: "AI Category" },
  { value: "priority", label: "Priority" },
  { value: "label", label: "Label" },
];

const OPERATORS: Record<string, { value: string; label: string }[]> = {
  platform: [
    { value: "in", label: "is one of" },
    { value: "notIn", label: "is not one of" },
  ],
  sender: [
    { value: "contains", label: "contains" },
    { value: "equals", label: "equals" },
    { value: "notContains", label: "does not contain" },
  ],
  subject: [
    { value: "contains", label: "contains" },
    { value: "equals", label: "equals" },
    { value: "notContains", label: "does not contain" },
  ],
  starred: [{ value: "equals", label: "is" }],
  isUnread: [{ value: "equals", label: "is" }],
  hasAttachment: [{ value: "equals", label: "is" }],
  aiCategory: [
    { value: "in", label: "is one of" },
    { value: "notIn", label: "is not one of" },
  ],
  priority: [
    { value: "in", label: "is one of" },
    { value: "notIn", label: "is not one of" },
  ],
  label: [{ value: "contains", label: "includes" }],
};

const PLATFORM_OPTIONS = [
  "GMAIL", "SLACK", "DISCORD", "TEAMS", "OUTLOOK",
  "IMESSAGE", "WHATSAPP", "SIGNAL", "MATRIX",
];

const AI_CATEGORY_OPTIONS = ["Marketing", "News", "Pitch", "Social"];
const PRIORITY_OPTIONS = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "DEFER"];

interface SectionEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (section: SectionData) => void;
  initialData?: SectionData;
}

export function SectionEditor({
  open,
  onClose,
  onSave,
  initialData,
}: SectionEditorProps) {
  const [name, setName] = useState(initialData?.name || "");
  const [icon, setIcon] = useState(initialData?.icon || "inbox");
  const [color, setColor] = useState(initialData?.color || COLORS[0]);
  const [rules, setRules] = useState<FilterRule[]>(
    initialData?.rules || [{ field: "platform", operator: "in", value: [] }],
  );

  const addRule = useCallback(() => {
    setRules((prev) => [
      ...prev,
      { field: "platform", operator: "in", value: [] },
    ]);
  }, []);

  const removeRule = useCallback((index: number) => {
    setRules((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const updateRule = useCallback(
    (index: number, updates: Partial<FilterRule>) => {
      setRules((prev) =>
        prev.map((rule, i) => {
          if (i !== index) return rule;
          const updated = { ...rule, ...updates };
          // Reset value when field changes
          if (updates.field && updates.field !== rule.field) {
            const boolFields = ["starred", "isUnread", "hasAttachment"];
            const arrayFields = ["platform", "aiCategory", "priority"];
            if (boolFields.includes(updates.field)) {
              updated.value = true;
              updated.operator = "equals";
            } else if (arrayFields.includes(updates.field)) {
              updated.value = [];
              updated.operator = "in";
            } else {
              updated.value = "";
              updated.operator = "contains";
            }
          }
          return updated;
        }),
      );
    },
    [],
  );

  const handleSave = () => {
    if (!name.trim()) {
      toast.error("Section name is required");
      return;
    }
    if (rules.length === 0) {
      toast.error("At least one rule is required");
      return;
    }
    onSave({
      id: initialData?.id,
      name: name.trim(),
      icon,
      color,
      rules,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {initialData?.id ? "Edit Section" : "New Section"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Name */}
          <div>
            <label className="text-sm font-medium mb-1 block">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Section name"
              maxLength={50}
            />
          </div>

          {/* Icon & Color */}
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="text-sm font-medium mb-1 block">Icon</label>
              <Select value={icon} onValueChange={setIcon}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICONS.map((i) => (
                    <SelectItem key={i.value} value={i.value}>
                      {i.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Color</label>
              <div className="flex gap-1.5">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={cn(
                      "w-7 h-7 rounded-full transition-all",
                      color === c && "ring-2 ring-white ring-offset-2 ring-offset-background",
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Rules */}
          <div>
            <label className="text-sm font-medium mb-2 block">
              Filter Rules
            </label>
            <div className="space-y-2">
              {rules.map((rule, idx) => (
                <RuleRow
                  key={idx}
                  rule={rule}
                  onChange={(updates) => updateRule(idx, updates)}
                  onRemove={rules.length > 1 ? () => removeRule(idx) : undefined}
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={addRule}
              className="mt-2"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Rule
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RuleRow({
  rule,
  onChange,
  onRemove,
}: {
  rule: FilterRule;
  onChange: (updates: Partial<FilterRule>) => void;
  onRemove?: () => void;
}) {
  const operators = OPERATORS[rule.field] || OPERATORS.sender;
  const boolFields = ["starred", "isUnread", "hasAttachment"];
  const multiSelectFields = ["platform", "aiCategory", "priority"];

  const getOptions = (field: string): string[] => {
    switch (field) {
      case "platform": return PLATFORM_OPTIONS;
      case "aiCategory": return AI_CATEGORY_OPTIONS;
      case "priority": return PRIORITY_OPTIONS;
      default: return [];
    }
  };

  const toggleArrayValue = (val: string) => {
    const current = Array.isArray(rule.value) ? rule.value : [];
    const next = current.includes(val)
      ? current.filter((v) => v !== val)
      : [...current, val];
    onChange({ value: next });
  };

  return (
    <div className="flex items-start gap-2 p-2 rounded-lg bg-muted/30">
      {/* Field selector */}
      <Select
        value={rule.field}
        onValueChange={(v) => onChange({ field: v })}
      >
        <SelectTrigger className="w-[130px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FIELDS.map((f) => (
            <SelectItem key={f.value} value={f.value}>
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Operator */}
      <Select
        value={rule.operator}
        onValueChange={(v) => onChange({ operator: v })}
      >
        <SelectTrigger className="w-[130px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {operators.map((op) => (
            <SelectItem key={op.value} value={op.value}>
              {op.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Value */}
      <div className="flex-1">
        {boolFields.includes(rule.field) ? (
          <Select
            value={String(rule.value)}
            onValueChange={(v) => onChange({ value: v === "true" })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Yes</SelectItem>
              <SelectItem value="false">No</SelectItem>
            </SelectContent>
          </Select>
        ) : multiSelectFields.includes(rule.field) ? (
          <div className="flex flex-wrap gap-1">
            {getOptions(rule.field).map((opt) => {
              const selected = Array.isArray(rule.value) && rule.value.includes(opt);
              return (
                <button
                  key={opt}
                  onClick={() => toggleArrayValue(opt)}
                  className={cn(
                    "px-2 py-0.5 text-xs rounded-md border transition-colors",
                    selected
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted/50 text-muted-foreground border-transparent hover:border-muted-foreground/30",
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : (
          <Input
            value={typeof rule.value === "string" ? rule.value : ""}
            onChange={(e) => onChange({ value: e.target.value })}
            placeholder="Value..."
            className="h-9"
          />
        )}
      </div>

      {/* Remove */}
      {onRemove && (
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          onClick={onRemove}
        >
          <Trash2 className="h-3.5 w-3.5 text-red-400" />
        </Button>
      )}
    </div>
  );
}
