"use client";

import {
  CuteSearchIcon,
  CuteCommandIcon,
  CuteMoreVerticalIcon,
  CuteTargetIcon,
} from "@/components/icons/cute-icons";
import { useTheme } from "next-themes";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { AppMeeeIcon } from "@/components/icons/channel-icons";
import { useElectron } from "@/hooks/use-electron";
import {
  NotificationIcon,
  AgentIcon,
  ThemeIcon,
} from "@/components/icons/feature-icons";
import { NotificationsPeek } from "@/components/header/notifications-peek";
import { useFocusMode } from "@/contexts/focus-mode-context";
import { CalendarPeek } from "@/components/header/calendar-peek";
import { ContactsPeek } from "@/components/header/contacts-peek";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface HeaderProps {
  className?: string;
  title?: string;
  subtitle?: string;
  agentActive?: boolean;
  agentProcessing?: boolean;
  pendingActionsCount?: number;
  showMobileMenu?: boolean;
  onSearchClick?: () => void;
  onCommandPaletteClick?: () => void;
  onAgentClick?: () => void;
  onNotificationsClick?: () => void;
  onOpenNotificationSettings?: () => void;
  onSelectNotification?: (notification: {
    id: string;
    conversationId?: string;
  }) => void;
  // Full panel openers (optional - for "View All" in peek cards)
  onOpenFullCalendar?: () => void;
  onOpenFullContacts?: () => void;
  onSelectContact?: (contact: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
    metadata: { platforms?: string[]; phone?: string } | null;
    conversationCount: number;
    updatedAt: string;
  }) => void;
}

export function Header({
  className,
  title,
  subtitle,
  agentActive = false,
  agentProcessing = false,
  pendingActionsCount = 0,
  showMobileMenu = true,
  onSearchClick,
  onCommandPaletteClick,
  onAgentClick,
  onNotificationsClick,
  onOpenNotificationSettings,
  onSelectNotification,
  onOpenFullCalendar,
  onOpenFullContacts,
  onSelectContact,
}: HeaderProps) {
  const { t } = useTranslation();
  const { setTheme, resolvedTheme } = useTheme();
  const { isElectron, platform } = useElectron();
  const { isFocusMode, toggleFocusMode } = useFocusMode();
  const isMacElectron = isElectron && platform === "darwin";

  return (
    <header
      role="banner"
      className={cn(
        "flex items-center justify-between h-14 px-4 border-b",
        "bg-background/90 backdrop-blur-sm",
        "border-black/5 dark:border-white/5",
        className,
      )}
    >
      {/* Left: Logo + Title */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Logo - always visible on desktop, adds traffic light space on Mac Electron */}
        <div
          className={cn(
            "hidden lg:flex items-center justify-center w-12 h-10 flex-shrink-0",
            isMacElectron && "ml-16", // Space for macOS traffic lights
          )}
        >
          <AppMeeeIcon size={28} className="text-brand-500" />
        </div>

        {/* Mobile Logo */}
        <div className="lg:hidden flex items-center gap-2">
          <AppMeeeIcon size={24} className="text-brand-500 flex-shrink-0" />
          <span className="font-semibold text-sm">{t("common.appName")}</span>
        </div>

        {/* Desktop Title */}
        {title ? (
          <div className="hidden lg:block min-w-0">
            <h1 className="font-semibold text-sm truncate">{title}</h1>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">
                {subtitle}
              </p>
            )}
          </div>
        ) : (
          <h1 className="sr-only">AppMeee Inbox</h1>
        )}
      </div>

      {/* Center: Search (desktop) */}
      <div className="hidden md:flex flex-1 max-w-md mx-4">
        <Button
          variant="ghost"
          onClick={onSearchClick}
          aria-label={t("accessibility.searchAndCommands")}
          className={cn(
            "flex items-center gap-2 w-full px-3 py-2 rounded-lg h-auto",
            "bg-black/[0.03] dark:bg-white/[0.05]",
            "text-slate-500 dark:text-gray-400 text-sm",
            "hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors",
          )}
        >
          <CuteSearchIcon className="h-4 w-4" aria-hidden="true" />
          <span className="flex-1 text-left">{t("common.search")}</span>
          <kbd
            className="hidden lg:flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium bg-white dark:bg-white/[0.08] rounded border border-black/10 dark:border-white/10"
            aria-hidden="true"
          >
            <CuteCommandIcon className="h-2.5 w-2.5" />K
          </kbd>
        </Button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        {/* Search (mobile) */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden h-9 w-9"
          onClick={onSearchClick}
          aria-label={t("common.search")}
        >
          <CuteSearchIcon className="h-5 w-5" aria-hidden="true" />
        </Button>

        {/* Notifications - hidden on mobile, visible on desktop */}
        <div className="hidden lg:flex">
          <NotificationsPeek
            onOpenSettings={onOpenNotificationSettings}
            onSelectNotification={onSelectNotification}
          />
        </div>

        {/* Contacts Peek - hidden on mobile, visible on desktop */}
        <div className="hidden lg:flex">
          <ContactsPeek
            onOpenFullContacts={onOpenFullContacts}
            onSelectContact={onSelectContact}
          />
        </div>

        {/* Calendar Peek - hidden on mobile, visible on desktop */}
        <div className="hidden lg:flex">
          <CalendarPeek onOpenFullCalendar={onOpenFullCalendar} />
        </div>

        {/* Agent Status */}
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "hidden sm:flex h-9 w-9 relative",
            agentActive && "text-brand-600 dark:text-brand-400",
          )}
          onClick={onAgentClick}
          aria-label={agentActive ? t("agent.active") : t("agent.title")}
        >
          <AgentStatusIcon active={agentActive} processing={agentProcessing} />
          {pendingActionsCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] flex items-center justify-center px-1 text-[9px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
              {pendingActionsCount > 9 ? "9+" : pendingActionsCount}
            </span>
          )}
        </Button>

        {/* Focus Mode Toggle */}
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "hidden sm:flex h-9 w-9",
            isFocusMode && "bg-brand-500/10 text-brand-600 dark:text-brand-400",
          )}
          onClick={toggleFocusMode}
          aria-label={t("common.focusMode") || "Focus Mode"}
          title={
            isFocusMode
              ? t("common.exitFocusMode") || "Exit Focus Mode"
              : t("common.enterFocusMode") || "Enter Focus Mode"
          }
        >
          <CuteTargetIcon className="h-5 w-5" aria-hidden="true" />
        </Button>

        {/* Dark/Light Mode Toggle - CSS-based to avoid hydration mismatch */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden sm:flex h-9 w-9"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          aria-label={t("common.toggleTheme")}
        >
          {/* Both icons rendered, CSS shows/hides based on dark class */}
          <ThemeIcon size={20} isDark className="hidden dark:block" />
          <ThemeIcon size={20} className="block dark:hidden" />
        </Button>

        {/* Command Palette Button */}
        <Button
          variant="default"
          size="sm"
          className="hidden sm:flex h-9 gap-1.5 bg-black dark:bg-white text-white dark:text-black hover:bg-black/80 dark:hover:bg-white/90 rounded-full"
          onClick={onCommandPaletteClick}
          aria-label="Open command palette"
        >
          <CuteCommandIcon className="h-4 w-4" />
          <span className="text-sm">Command</span>
        </Button>

        {/* Mobile Menu */}
        {showMobileMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="sm:hidden h-9 w-9"
                aria-label={t("common.menu")}
              >
                <CuteMoreVerticalIcon className="h-5 w-5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={onAgentClick}>
                <AgentIcon size={16} className="mr-2" />
                {t("agent.title")}
                {pendingActionsCount > 0 && (
                  <span className="ml-auto text-xs text-brand-600 dark:text-brand-400">
                    {pendingActionsCount}
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onNotificationsClick}>
                <NotificationIcon size={16} className="mr-2" />
                {t("common.notifications")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={toggleFocusMode}>
                <CuteTargetIcon
                  className={cn(
                    "h-4 w-4 mr-2",
                    isFocusMode && "text-brand-600 dark:text-brand-400",
                  )}
                />
                {t("common.focusMode") || "Focus Mode"}
                {isFocusMode && (
                  <span className="ml-auto text-xs text-brand-600 dark:text-brand-400">ON</span>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onCommandPaletteClick}>
                <CuteCommandIcon className="h-4 w-4 mr-2" />
                {t("common.commandPalette")}
                <kbd className="ml-auto text-[10px] text-muted-foreground">
                  <CuteCommandIcon className="h-2.5 w-2.5 inline" />K
                </kbd>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}

interface AgentStatusIconProps {
  active?: boolean;
  processing?: boolean;
  className?: string;
}

function AgentStatusIcon({
  active,
  processing,
  className,
}: AgentStatusIconProps) {
  return (
    <div className={cn("relative flex items-center justify-center", className)}>
      {/* Outer glow ring — always visible when active */}
      <AnimatePresence>
        {active && (
          <motion.div
            className="absolute inset-[-4px] rounded-full"
            style={{
              background: "radial-gradient(circle, rgba(20,184,166,0.25) 0%, transparent 70%)",
            }}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{
              scale: processing ? [1, 1.4, 1] : [1, 1.2, 1],
              opacity: processing ? [0.6, 0.15, 0.6] : [0.4, 0.1, 0.4],
            }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{
              duration: processing ? 1.2 : 3,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        )}
      </AnimatePresence>

      {/* Orb body */}
      <div
        className={cn(
          "relative w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300",
          active
            ? "bg-gradient-to-br from-brand-400 to-brand-600 shadow-glow-sm"
            : "bg-white/10 dark:bg-white/5",
        )}
      >
        <AgentIcon size={14} className={active ? "text-white" : ""} />

        {/* Processing orbital ring */}
        {processing && (
          <motion.div
            className="absolute inset-[-3px] rounded-full border border-brand-400/60 border-t-transparent"
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          />
        )}
      </div>
    </div>
  );
}
