"use client";

import { useState, useCallback } from "react";
import { motion, Reorder, AnimatePresence } from "framer-motion";
import {
  Star,
  Mail,
  Users,
  MessageCircle,
  Inbox,
  Plus,
  GripVertical,
  Settings2,
  Eye,
  EyeOff,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslation } from "@/lib/i18n";

// Icon mapping for section icons
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  star: Star,
  mail: Mail,
  users: Users,
  "message-circle": MessageCircle,
  inbox: Inbox,
};

export interface InboxSection {
  id: string;
  name: string;
  icon: string;
  color: string;
  unreadCount?: number;
  isDefault?: boolean;
  isVisible?: boolean;
}

interface SplitInboxTabsProps {
  sections: InboxSection[];
  activeSection: string | null;
  onSectionChange: (sectionId: string | null) => void;
  onReorder?: (sections: InboxSection[]) => void;
  onToggleVisibility?: (sectionId: string) => void;
  onDeleteSection?: (sectionId: string) => void;
  onAddSection?: () => void;
  onEditSection?: (sectionId: string) => void;
  className?: string;
}

export function SplitInboxTabs({
  sections,
  activeSection,
  onSectionChange,
  onReorder,
  onToggleVisibility,
  onDeleteSection,
  onAddSection,
  onEditSection,
  className,
}: SplitInboxTabsProps) {
  const { t } = useTranslation();
  const [isDragging, setIsDragging] = useState(false);
  const visibleSections = sections.filter((s) => s.isVisible !== false);

  const handleReorder = useCallback(
    (newOrder: InboxSection[]) => {
      // Preserve hidden sections in their positions
      const hiddenSections = sections.filter((s) => s.isVisible === false);
      onReorder?.([...newOrder, ...hiddenSections]);
    },
    [sections, onReorder],
  );

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          "flex items-center gap-1 px-2 py-1.5",
          "bg-background/80 backdrop-blur-sm",
          "border-b border-border",
          "overflow-x-auto scrollbar-none",
          className,
        )}
      >
        {/* All Inbox tab */}
        <motion.button
          onClick={() => onSectionChange(null)}
          className={cn(
            "relative flex items-center gap-2 px-3 py-1.5 rounded-md",
            "text-sm font-medium transition-all duration-200",
            "whitespace-nowrap select-none",
            activeSection === null
              ? "bg-brand-500/20 text-brand-600 dark:text-brand-300 shadow-[0_0_12px_rgba(74,137,104,0.15)]"
              : "text-muted-foreground hover:text-foreground hover:bg-muted",
          )}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Inbox className="w-4 h-4" aria-hidden="true" />
          <span>{t("inbox.sections.all")}</span>
          {activeSection === null && (
            <motion.div
              layoutId="activeTab"
              className="absolute inset-0 rounded-md bg-brand-500/10 border border-brand-500/30"
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          )}
        </motion.button>

        {/* Divider */}
        <div className="w-px h-5 bg-border mx-1" />

        {/* Section tabs with reorder */}
        <Reorder.Group
          axis="x"
          values={visibleSections}
          onReorder={handleReorder}
          className="flex items-center gap-1"
        >
          <AnimatePresence mode="popLayout">
            {visibleSections.map((section) => (
              <SectionTab
                key={section.id}
                section={section}
                isActive={activeSection === section.id}
                isDragging={isDragging}
                onSelect={() => onSectionChange(section.id)}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={() => setIsDragging(false)}
                onToggleVisibility={onToggleVisibility}
                onDelete={onDeleteSection}
                onEdit={onEditSection}
                t={t}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>

        {/* Add section button */}
        {onAddSection && (
          <>
            <div className="w-px h-5 bg-border mx-1" />
            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button
                  onClick={onAddSection}
                  aria-label={t("inbox.sections.addSection")}
                  className={cn(
                    "flex items-center justify-center w-7 h-7 rounded-md",
                    "text-muted-foreground hover:text-foreground",
                    "hover:bg-muted transition-colors",
                  )}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p>{t("inbox.sections.addSection")}</p>
              </TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </TooltipProvider>
  );
}

// Translation function type
type TranslationFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

interface SectionTabProps {
  section: InboxSection;
  isActive: boolean;
  isDragging: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onToggleVisibility?: (sectionId: string) => void;
  onDelete?: (sectionId: string) => void;
  onEdit?: (sectionId: string) => void;
  t: TranslationFn;
}

function SectionTab({
  section,
  isActive,
  isDragging,
  onSelect,
  onDragStart,
  onDragEnd,
  onToggleVisibility,
  onDelete,
  onEdit,
  t,
}: SectionTabProps) {
  const IconComponent = ICON_MAP[section.icon] || Inbox;

  return (
    <Reorder.Item
      value={section}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="relative"
      whileDrag={{
        scale: 1.05,
        boxShadow: "0 8px 20px rgba(0,0,0,0.3)",
        zIndex: 50,
      }}
    >
      <DropdownMenu>
        <div className="group relative flex items-center">
          {/* Drag handle - visible on hover */}
          <motion.div
            className={cn(
              "absolute -left-1 opacity-0 group-hover:opacity-100",
              "cursor-grab active:cursor-grabbing transition-opacity",
              isDragging && "opacity-100",
            )}
          >
            <GripVertical className="w-3 h-3 text-muted-foreground" />
          </motion.div>

          {/* Tab button */}
          <motion.button
            onClick={onSelect}
            className={cn(
              "relative flex items-center gap-2 px-3 py-1.5 rounded-md ml-2",
              "text-sm font-medium transition-all duration-200",
              "whitespace-nowrap select-none",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            )}
            style={{
              backgroundColor: isActive ? `${section.color}20` : undefined,
              color: isActive ? section.color : undefined,
            }}
            whileHover={{ scale: isDragging ? 1 : 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <IconComponent className="w-4 h-4" />
            <span>{section.name}</span>

            {/* Unread badge */}
            {section.unreadCount && section.unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className={cn(
                  "flex items-center justify-center min-w-[18px] h-[18px] px-1",
                  "text-[10px] font-bold rounded-full",
                  "bg-muted text-muted-foreground",
                )}
                style={{
                  backgroundColor: isActive ? section.color : undefined,
                  color: isActive ? "#fff" : undefined,
                }}
              >
                {section.unreadCount > 99 ? "99+" : section.unreadCount}
              </motion.span>
            )}

            {/* Active indicator */}
            {isActive && (
              <motion.div
                layoutId="activeTab"
                className="absolute inset-0 rounded-md border"
                style={{
                  borderColor: `${section.color}50`,
                  boxShadow: `0 0 12px ${section.color}20`,
                }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            )}
          </motion.button>

          {/* Context menu trigger */}
          <DropdownMenuTrigger asChild>
            <motion.button
              className={cn(
                "absolute -right-1 top-1/2 -translate-y-1/2",
                "opacity-0 group-hover:opacity-100",
                "w-5 h-5 flex items-center justify-center rounded",
                "text-muted-foreground hover:text-foreground hover:bg-muted",
                "transition-opacity",
              )}
              onClick={(e) => e.stopPropagation()}
            >
              <Settings2 className="w-3 h-3" />
            </motion.button>
          </DropdownMenuTrigger>
        </div>

        <DropdownMenuContent align="start" className="w-40">
          {onEdit && (
            <DropdownMenuItem onClick={() => onEdit(section.id)}>
              <Settings2 className="w-4 h-4 mr-2" aria-hidden="true" />
              {t("inbox.sections.editSection")}
            </DropdownMenuItem>
          )}
          {onToggleVisibility && (
            <DropdownMenuItem onClick={() => onToggleVisibility(section.id)}>
              {section.isVisible === false ? (
                <>
                  <Eye className="w-4 h-4 mr-2" aria-hidden="true" />
                  {t("inbox.sections.showSection")}
                </>
              ) : (
                <>
                  <EyeOff className="w-4 h-4 mr-2" aria-hidden="true" />
                  {t("inbox.sections.hideSection")}
                </>
              )}
            </DropdownMenuItem>
          )}
          {onDelete && !section.isDefault && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(section.id)}
                className="text-red-400 focus:text-red-400"
              >
                <Trash2 className="w-4 h-4 mr-2" aria-hidden="true" />
                {t("inbox.sections.deleteSection")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </Reorder.Item>
  );
}

// Hook for managing split inbox state
export function useSplitInbox() {
  const [sections, setSections] = useState<InboxSection[]>([]);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSections = useCallback(async () => {
    try {
      const res = await fetch("/api/inbox/sections");
      if (res.ok) {
        const data = await res.json();
        setSections(data.sections || []);
      }
    } catch (error) {
      console.error("Failed to fetch sections:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const initializeSections = useCallback(async () => {
    try {
      const res = await fetch("/api/inbox/sections/initialize", {
        method: "POST",
      });
      if (res.ok) {
        const data = await res.json();
        setSections(data.sections || []);
      }
    } catch (error) {
      console.error("Failed to initialize sections:", error);
    }
  }, []);

  const reorderSections = useCallback(async (newSections: InboxSection[]) => {
    setSections(newSections);
    // Optimistic update, then sync with server
    try {
      await Promise.all(
        newSections.map((section, index) =>
          fetch(`/api/inbox/sections/${section.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order: index }),
          }),
        ),
      );
    } catch (error) {
      console.error("Failed to reorder sections:", error);
    }
  }, []);

  const toggleVisibility = useCallback(
    async (sectionId: string) => {
      const section = sections.find((s) => s.id === sectionId);
      if (!section) return;

      const newVisibility = section.isVisible === false;
      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId ? { ...s, isVisible: newVisibility } : s,
        ),
      );

      try {
        await fetch(`/api/inbox/sections/${sectionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isVisible: newVisibility }),
        });
      } catch (error) {
        console.error("Failed to toggle visibility:", error);
      }
    },
    [sections],
  );

  const deleteSection = useCallback(async (sectionId: string) => {
    setSections((prev) => prev.filter((s) => s.id !== sectionId));
    try {
      await fetch(`/api/inbox/sections/${sectionId}`, {
        method: "DELETE",
      });
    } catch (error) {
      console.error("Failed to delete section:", error);
    }
  }, []);

  return {
    sections,
    activeSection,
    setActiveSection,
    isLoading,
    fetchSections,
    initializeSections,
    reorderSections,
    toggleVisibility,
    deleteSection,
  };
}
