"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CuteMailIcon,
  CutePlusIcon,
  CuteTrashIcon,
  CuteEditIcon,
  CuteLoaderIcon,
  CuteXIcon,
  CuteCheckIcon,
} from "@/components/icons/cute-icons";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

type ConditionType = "domain" | "keyword" | "label";
type ConditionField = "to" | "cc" | "subject" | "from";
type ConditionOperator =
  | "contains"
  | "equals"
  | "starts_with"
  | "ends_with"
  | "matches"
  | "not_contains";

interface AutoBccCondition {
  type: ConditionType;
  field?: ConditionField;
  operator: ConditionOperator;
  value: string;
}

interface AutoBccRule {
  id: string;
  name: string;
  conditions: AutoBccCondition[];
  bccAddresses: string[];
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface RuleFormData {
  name: string;
  bccAddresses: string[];
  conditions: AutoBccCondition[];
  enabled: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const CONDITION_TYPES: {
  value: ConditionType;
  label: string;
  description: string;
}[] = [
  {
    value: "domain",
    label: "Domain Match",
    description: "Match recipient email domain",
  },
  {
    value: "keyword",
    label: "Keyword",
    description: "Match text in subject or addresses",
  },
  {
    value: "label",
    label: "Contact Label",
    description: "Match contacts with specific label",
  },
];

const CONDITION_FIELDS: { value: ConditionField; label: string }[] = [
  { value: "to", label: "To" },
  { value: "cc", label: "CC" },
  { value: "subject", label: "Subject" },
  { value: "from", label: "From" },
];

const CONDITION_OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: "contains", label: "Contains" },
  { value: "equals", label: "Equals" },
  { value: "starts_with", label: "Starts with" },
  { value: "ends_with", label: "Ends with" },
  { value: "matches", label: "Matches (regex)" },
  { value: "not_contains", label: "Does not contain" },
];

const EMPTY_CONDITION: AutoBccCondition = {
  type: "domain",
  operator: "contains",
  value: "",
};

const EMPTY_FORM: RuleFormData = {
  name: "",
  bccAddresses: [""],
  conditions: [],
  enabled: true,
};

// ═══════════════════════════════════════════════════════════════════════════
// CONDITION BUILDER COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function ConditionBuilder({
  condition,
  index,
  onChange,
  onRemove,
}: {
  condition: AutoBccCondition;
  index: number;
  onChange: (index: number, condition: AutoBccCondition) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border/30"
    >
      <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* Condition Type */}
        <Select
          value={condition.type}
          onValueChange={(value: ConditionType) =>
            onChange(index, { ...condition, type: value })
          }
        >
          <SelectTrigger className="bg-background">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            {CONDITION_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Field (only for keyword type) */}
        {condition.type === "keyword" && (
          <Select
            value={condition.field || "subject"}
            onValueChange={(value: ConditionField) =>
              onChange(index, { ...condition, field: value })
            }
          >
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Field" />
            </SelectTrigger>
            <SelectContent>
              {CONDITION_FIELDS.map((field) => (
                <SelectItem key={field.value} value={field.value}>
                  {field.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Operator */}
        <Select
          value={condition.operator}
          onValueChange={(value: ConditionOperator) =>
            onChange(index, { ...condition, operator: value })
          }
        >
          <SelectTrigger className="bg-background">
            <SelectValue placeholder="Operator" />
          </SelectTrigger>
          <SelectContent>
            {CONDITION_OPERATORS.map((op) => (
              <SelectItem key={op.value} value={op.value}>
                {op.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Value */}
        <div
          className={cn(
            condition.type === "keyword" ? "sm:col-span-3" : "sm:col-span-2",
          )}
        >
          <Input
            placeholder={
              condition.type === "domain"
                ? "e.g., example.com"
                : condition.type === "keyword"
                  ? "e.g., proposal, contract"
                  : "e.g., VIP, Client"
            }
            value={condition.value}
            onChange={(e) =>
              onChange(index, { ...condition, value: e.target.value })
            }
            className="bg-background"
          />
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(index)}
        className="shrink-0 text-muted-foreground hover:text-destructive"
      >
        <CuteXIcon className="h-4 w-4" />
      </Button>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// RULE FORM DIALOG
// ═══════════════════════════════════════════════════════════════════════════

function RuleFormDialog({
  open,
  onOpenChange,
  editingRule,
  onSave,
  isSaving,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRule: AutoBccRule | null;
  onSave: (data: RuleFormData) => Promise<void>;
  isSaving: boolean;
}) {
  const [formData, setFormData] = useState<RuleFormData>(EMPTY_FORM);
  const [newBccEmail, setNewBccEmail] = useState("");

  useEffect(() => {
    if (editingRule) {
      setFormData({
        name: editingRule.name,
        bccAddresses:
          editingRule.bccAddresses.length > 0 ? editingRule.bccAddresses : [""],
        conditions: editingRule.conditions,
        enabled: editingRule.enabled,
      });
    } else {
      setFormData(EMPTY_FORM);
    }
    setNewBccEmail("");
  }, [editingRule, open]);

  const handleAddBccEmail = () => {
    const email = newBccEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (formData.bccAddresses.includes(email)) {
      toast.error("Email already added");
      return;
    }
    setFormData({
      ...formData,
      bccAddresses: [...formData.bccAddresses.filter((e) => e), email],
    });
    setNewBccEmail("");
  };

  const handleRemoveBccEmail = (email: string) => {
    setFormData({
      ...formData,
      bccAddresses: formData.bccAddresses.filter((e) => e !== email),
    });
  };

  const handleAddCondition = () => {
    setFormData({
      ...formData,
      conditions: [...formData.conditions, { ...EMPTY_CONDITION }],
    });
  };

  const handleUpdateCondition = (
    index: number,
    condition: AutoBccCondition,
  ) => {
    const newConditions = [...formData.conditions];
    newConditions[index] = condition;
    setFormData({ ...formData, conditions: newConditions });
  };

  const handleRemoveCondition = (index: number) => {
    setFormData({
      ...formData,
      conditions: formData.conditions.filter((_, i) => i !== index),
    });
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a rule name");
      return;
    }

    const validEmails = formData.bccAddresses.filter(
      (e) => e && e.includes("@"),
    );
    if (validEmails.length === 0) {
      toast.error("Please add at least one BCC email address");
      return;
    }

    // Validate conditions
    for (const condition of formData.conditions) {
      if (!condition.value.trim()) {
        toast.error("Please fill in all condition values");
        return;
      }
    }

    await onSave({
      ...formData,
      bccAddresses: validEmails,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingRule ? "Edit Rule" : "Create Auto-BCC Rule"}
          </DialogTitle>
          <DialogDescription>
            {editingRule
              ? "Update the rule settings below."
              : "Create a rule to automatically BCC emails based on conditions."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Rule Name */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Rule Name</label>
            <Input
              placeholder="e.g., CRM Integration"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
            />
          </div>

          {/* BCC Addresses */}
          <div className="space-y-2">
            <label className="text-sm font-medium">BCC Addresses</label>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="email@example.com"
                value={newBccEmail}
                onChange={(e) => setNewBccEmail(e.target.value)}
                onKeyDown={(e) =>
                  e.key === "Enter" && (e.preventDefault(), handleAddBccEmail())
                }
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddBccEmail}
              >
                <CutePlusIcon className="h-4 w-4" />
              </Button>
            </div>
            {formData.bccAddresses.filter((e) => e).length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {formData.bccAddresses
                  .filter((e) => e)
                  .map((email) => (
                    <Badge key={email} variant="secondary" className="gap-1">
                      {email}
                      <button
                        type="button"
                        onClick={() => handleRemoveBccEmail(email)}
                        className="ml-1 hover:text-destructive"
                      >
                        <CuteXIcon className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
              </div>
            )}
          </div>

          {/* Conditions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">
                Conditions (Optional)
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddCondition}
                className="text-xs"
              >
                <CutePlusIcon className="h-3 w-3 mr-1" />
                Add Condition
              </Button>
            </div>

            {formData.conditions.length === 0 ? (
              <p className="text-sm text-muted-foreground p-3 bg-muted/20 rounded-lg">
                No conditions means this rule will apply to all outgoing emails.
              </p>
            ) : (
              <AnimatePresence>
                <div className="space-y-2">
                  {formData.conditions.map((condition, index) => (
                    <ConditionBuilder
                      key={index}
                      condition={condition}
                      index={index}
                      onChange={handleUpdateCondition}
                      onRemove={handleRemoveCondition}
                    />
                  ))}
                </div>
              </AnimatePresence>
            )}

            {formData.conditions.length > 1 && (
              <p className="text-xs text-muted-foreground">
                All conditions must match (AND logic)
              </p>
            )}
          </div>

          {/* Enabled Toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20">
            <div>
              <p className="text-sm font-medium">Enable Rule</p>
              <p className="text-xs text-muted-foreground">
                Disabled rules will not be applied to outgoing emails
              </p>
            </div>
            <Switch
              checked={formData.enabled}
              onCheckedChange={(enabled) =>
                setFormData({ ...formData, enabled })
              }
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSaving}>
            {isSaving ? (
              <>
                <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <CuteCheckIcon className="h-4 w-4 mr-2" />
                {editingRule ? "Update Rule" : "Create Rule"}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// RULE CARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function RuleCard({
  rule,
  onToggle,
  onEdit,
  onDelete,
  isUpdating,
}: {
  rule: AutoBccRule;
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (rule: AutoBccRule) => void;
  onDelete: (id: string) => void;
  isUpdating: boolean;
}) {
  const formatCondition = (condition: AutoBccCondition): string => {
    const type =
      CONDITION_TYPES.find((t) => t.value === condition.type)?.label ||
      condition.type;
    const operator =
      CONDITION_OPERATORS.find((o) => o.value === condition.operator)?.label ||
      condition.operator;
    const field = condition.field
      ? ` (${CONDITION_FIELDS.find((f) => f.value === condition.field)?.label})`
      : "";
    return `${type}${field} ${operator.toLowerCase()} "${condition.value}"`;
  };

  return (
    <Card className={cn("transition-opacity", !rule.enabled && "opacity-60")}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 flex-1">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <CuteMailIcon className="h-4 w-4 text-brand-500" />
              {rule.name}
            </CardTitle>
            <CardDescription className="text-xs">
              BCC to: {rule.bccAddresses.join(", ")}
            </CardDescription>
          </div>
          <Switch
            checked={rule.enabled}
            onCheckedChange={(enabled) => onToggle(rule.id, enabled)}
            disabled={isUpdating}
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {/* Conditions */}
        {rule.conditions.length > 0 ? (
          <div className="space-y-1 mb-3">
            <p className="text-xs text-muted-foreground font-medium">
              Conditions:
            </p>
            <div className="flex flex-wrap gap-1">
              {rule.conditions.map((condition, index) => (
                <Badge key={index} variant="outline" className="text-xs">
                  {formatCondition(condition)}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground mb-3">
            Applies to all outgoing emails
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-2 border-t border-border/30">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(rule)}
            className="text-xs"
          >
            <CuteEditIcon className="h-3 w-3 mr-1" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(rule.id)}
            className="text-xs text-destructive hover:text-destructive"
          >
            <CuteTrashIcon className="h-3 w-3 mr-1" />
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function AutoBccRules() {
  const [rules, setRules] = useState<AutoBccRule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AutoBccRule | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Fetch rules
  const fetchRules = useCallback(async () => {
    try {
      const response = await fetch("/api/settings/auto-bcc");
      if (!response.ok) throw new Error("Failed to fetch rules");
      const data = await response.json();
      setRules(data.rules || []);
    } catch (error) {
      console.error("Failed to fetch auto-BCC rules:", error);
      toast.error("Failed to load rules");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  // Create or update rule
  const handleSaveRule = async (data: RuleFormData) => {
    setIsSaving(true);
    try {
      const url = editingRule
        ? `/api/settings/auto-bcc/${editingRule.id}`
        : "/api/settings/auto-bcc";

      const response = await fetch(url, {
        method: editingRule ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to save rule");
      }

      toast.success(editingRule ? "Rule updated" : "Rule created");
      setDialogOpen(false);
      setEditingRule(null);
      fetchRules();
    } catch (error) {
      console.error("Failed to save rule:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save rule",
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle rule enabled/disabled
  const handleToggleRule = async (id: string, enabled: boolean) => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/settings/auto-bcc/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });

      if (!response.ok) throw new Error("Failed to update rule");

      setRules(rules.map((r) => (r.id === id ? { ...r, enabled } : r)));
      toast.success(enabled ? "Rule enabled" : "Rule disabled");
    } catch (error) {
      console.error("Failed to toggle rule:", error);
      toast.error("Failed to update rule");
    } finally {
      setIsUpdating(false);
    }
  };

  // Delete rule
  const handleDeleteRule = async (id: string) => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/settings/auto-bcc/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete rule");

      setRules(rules.filter((r) => r.id !== id));
      toast.success("Rule deleted");
    } catch (error) {
      console.error("Failed to delete rule:", error);
      toast.error("Failed to delete rule");
    } finally {
      setIsUpdating(false);
      setDeleteConfirmId(null);
    }
  };

  // Open edit dialog
  const handleEditRule = (rule: AutoBccRule) => {
    setEditingRule(rule);
    setDialogOpen(true);
  };

  // Open create dialog
  const handleCreateRule = () => {
    setEditingRule(null);
    setDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Auto-BCC Rules</h3>
          <p className="text-sm text-muted-foreground">
            Automatically BCC outgoing emails to CRM, compliance, or team
            members
          </p>
        </div>
        <Button onClick={handleCreateRule}>
          <CutePlusIcon className="h-4 w-4 mr-2" />
          Add Rule
        </Button>
      </div>

      {/* Rules List */}
      {rules.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CuteMailIcon className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h4 className="text-lg font-medium mb-2">No Auto-BCC Rules</h4>
            <p className="text-sm text-muted-foreground mb-4 max-w-md">
              Create rules to automatically BCC outgoing emails based on
              recipient domain, subject keywords, or contact labels.
            </p>
            <Button onClick={handleCreateRule}>
              <CutePlusIcon className="h-4 w-4 mr-2" />
              Create Your First Rule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rules.map((rule) => (
            <RuleCard
              key={rule.id}
              rule={rule}
              onToggle={handleToggleRule}
              onEdit={handleEditRule}
              onDelete={(id) => setDeleteConfirmId(id)}
              isUpdating={isUpdating}
            />
          ))}
        </div>
      )}

      {/* Rule Form Dialog */}
      <RuleFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingRule={editingRule}
        onSave={handleSaveRule}
        isSaving={isSaving}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteConfirmId}
        onOpenChange={() => setDeleteConfirmId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Rule</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this rule? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                deleteConfirmId && handleDeleteRule(deleteConfirmId)
              }
              disabled={isUpdating}
            >
              {isUpdating ? (
                <>
                  <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default AutoBccRules;
