'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, addDays, addWeeks, addMonths } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CuteChevronRightIcon } from '@/components/icons/cute-icons';

// Bell icon for reminder
function BellIcon({ className }: { className?: string }) {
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
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

// Calendar icon
function CalendarIcon({ className }: { className?: string }) {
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
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

// Clock icon
function ClockIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

// Reminder preset type
interface ReminderPreset {
  id: string;
  label: string;
  sublabel: string;
  getTime: () => Date;
  icon: React.ReactNode;
}

// Generate reminder presets
function getReminderPresets(): ReminderPreset[] {
  const now = new Date();

  return [
    {
      id: '2d',
      label: 'In 2 days',
      sublabel: format(addDays(now, 2), 'EEE, MMM d'),
      getTime: () => {
        const date = addDays(new Date(), 2);
        date.setHours(9, 0, 0, 0);
        return date;
      },
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: '1w',
      label: 'In 1 week',
      sublabel: format(addWeeks(now, 1), 'EEE, MMM d'),
      getTime: () => {
        const date = addWeeks(new Date(), 1);
        date.setHours(9, 0, 0, 0);
        return date;
      },
      icon: <CalendarIcon className="w-4 h-4" />,
    },
    {
      id: '2w',
      label: 'In 2 weeks',
      sublabel: format(addWeeks(now, 2), 'EEE, MMM d'),
      getTime: () => {
        const date = addWeeks(new Date(), 2);
        date.setHours(9, 0, 0, 0);
        return date;
      },
      icon: <CalendarIcon className="w-4 h-4" />,
    },
    {
      id: '1m',
      label: 'In 1 month',
      sublabel: format(addMonths(now, 1), 'EEE, MMM d'),
      getTime: () => {
        const date = addMonths(new Date(), 1);
        date.setHours(9, 0, 0, 0);
        return date;
      },
      icon: <CalendarIcon className="w-4 h-4" />,
    },
  ];
}

export interface AutoReminderPickerProps {
  /** Called when a reminder is selected */
  onSelect: (remindAt: Date | null) => void;
  /** Current reminder value */
  value: Date | null;
  /** Trigger element (defaults to icon button) */
  trigger?: React.ReactNode;
  /** Popover side */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Popover alignment */
  align?: 'start' | 'center' | 'end';
  /** Disable the picker */
  disabled?: boolean;
}

export function AutoReminderPicker({
  onSelect,
  value,
  trigger,
  side = 'top',
  align = 'end',
  disabled = false,
}: AutoReminderPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [customDate, setCustomDate] = React.useState('');
  const [customTime, setCustomTime] = React.useState('09:00');

  const presets = React.useMemo(() => getReminderPresets(), [open]);

  const handlePresetSelect = (preset: ReminderPreset) => {
    onSelect(preset.getTime());
    setOpen(false);
  };

  const handleCustomSelect = () => {
    if (!customDate || !customTime) return;
    const [hours, minutes] = customTime.split(':').map(Number);
    const date = new Date(customDate);
    date.setHours(hours, minutes, 0, 0);
    onSelect(date);
    setOpen(false);
    setShowCustom(false);
  };

  const handleClearReminder = () => {
    onSelect(null);
    setOpen(false);
  };

  // Reset state when closing
  React.useEffect(() => {
    if (!open) {
      setShowCustom(false);
      setCustomDate('');
      setCustomTime('09:00');
    }
  }, [open]);

  const hasReminder = value !== null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {trigger || (
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              'gap-1.5 text-muted-foreground hover:text-foreground',
              hasReminder && 'text-brand-500 hover:text-brand-600'
            )}
            disabled={disabled}
          >
            <BellIcon className="w-4 h-4" />
            {hasReminder ? (
              <span className="text-xs">
                {format(value, 'MMM d')}
              </span>
            ) : (
              <span className="text-xs hidden sm:inline">Remind me</span>
            )}
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        className={cn(
          'w-80 p-0 overflow-hidden',
          'bg-gradient-to-b from-popover to-popover/95',
          'border-border/50 shadow-xl shadow-black/20',
          'backdrop-blur-xl'
        )}
      >
        <AnimatePresence mode="wait">
          {!showCustom ? (
            <motion.div
              key="presets"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-brand-500/10">
                    <BellIcon className="w-4 h-4 text-brand-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">Set Follow-up Reminder</h4>
                    <p className="text-xs text-muted-foreground">
                      Get reminded if no reply
                    </p>
                  </div>
                </div>
              </div>

              {/* Preset Options */}
              <div className="p-2">
                {presets.map((preset, index) => (
                  <motion.button
                    key={preset.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03, duration: 0.15 }}
                    onClick={() => handlePresetSelect(preset)}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                      'text-left transition-all duration-150',
                      'hover:bg-accent/50 active:scale-[0.98]',
                      'focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                      'group'
                    )}
                  >
                    <div
                      className={cn(
                        'p-2 rounded-lg transition-colors',
                        'bg-muted/50 group-hover:bg-brand-500/10',
                        'text-muted-foreground group-hover:text-brand-500'
                      )}
                    >
                      {preset.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{preset.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {preset.sublabel}
                      </div>
                    </div>
                  </motion.button>
                ))}

                {/* Divider */}
                <div className="my-2 border-t border-border/50" />

                {/* Custom Time Button */}
                <motion.button
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12, duration: 0.15 }}
                  onClick={() => setShowCustom(true)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                    'text-left transition-all duration-150',
                    'hover:bg-accent/50 active:scale-[0.98]',
                    'focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                    'group'
                  )}
                >
                  <div className="p-2 rounded-lg bg-muted/50 group-hover:bg-accent text-muted-foreground">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">Pick date & time</div>
                    <div className="text-xs text-muted-foreground">
                      Choose a custom time
                    </div>
                  </div>
                  <CuteChevronRightIcon className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </motion.button>

                {/* Clear Reminder (if set) */}
                {hasReminder && (
                  <>
                    <div className="my-2 border-t border-border/50" />
                    <motion.button
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15, duration: 0.15 }}
                      onClick={handleClearReminder}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                        'text-left transition-all duration-150',
                        'hover:bg-destructive/10 active:scale-[0.98]',
                        'focus:outline-none focus:ring-2 focus:ring-destructive/30',
                        'text-destructive'
                      )}
                    >
                      <div className="p-2 rounded-lg bg-destructive/10">
                        <svg
                          className="w-4 h-4"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">Clear reminder</div>
                        <div className="text-xs opacity-70">
                          Currently set for {format(value, 'MMM d')}
                        </div>
                      </div>
                    </motion.button>
                  </>
                )}
              </div>

              {/* Info Footer */}
              <div className="px-4 py-3 border-t border-border/50 bg-muted/30">
                <div className="flex items-start gap-2">
                  <div className="p-1 rounded bg-semantic-info/10 mt-0.5">
                    <svg
                      className="w-3 h-3 text-semantic-info"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    You&apos;ll only be reminded if no reply is received by
                    this date.
                  </p>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="custom"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
            >
              {/* Custom Header */}
              <div className="px-4 py-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowCustom(false)}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    <CuteChevronRightIcon className="w-4 h-4 rotate-180" />
                  </button>
                  <h4 className="text-sm font-medium">Pick date & time</h4>
                </div>
              </div>

              {/* Custom Form */}
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Date
                  </label>
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    min={format(new Date(), 'yyyy-MM-dd')}
                    className={cn(
                      'mt-1.5 w-full px-3 py-2 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                      'transition-colors'
                    )}
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Time
                  </label>
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className={cn(
                      'mt-1.5 w-full px-3 py-2 rounded-lg',
                      'bg-muted/50 border border-border/50',
                      'text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30',
                      'transition-colors'
                    )}
                  />
                </div>

                {/* Preview */}
                {customDate && customTime && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-3 rounded-lg bg-brand-500/5 border border-brand-500/20"
                  >
                    <div className="text-xs text-brand-500 font-medium">
                      Remind at
                    </div>
                    <div className="text-sm font-medium mt-0.5">
                      {format(
                        new Date(`${customDate}T${customTime}`),
                        'EEEE, MMMM d \u00b7 h:mm a'
                      )}
                    </div>
                  </motion.div>
                )}

                <Button
                  onClick={handleCustomSelect}
                  disabled={!customDate || !customTime}
                  className="w-full"
                >
                  <BellIcon className="w-4 h-4 mr-2" />
                  Set Reminder
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}

// Hook for managing auto-reminders via API
export function useAutoReminder() {
  const createReminder = React.useCallback(
    async (params: {
      conversationId: string;
      messageId: string;
      remindAt: Date;
    }) => {
      const response = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId: params.conversationId,
          messageId: params.messageId,
          remindAt: params.remindAt.toISOString(),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create reminder');
      }

      return response.json();
    },
    []
  );

  const cancelReminder = React.useCallback(async (reminderId: string) => {
    const response = await fetch(`/api/reminders/${reminderId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error('Failed to cancel reminder');
    }

    return response.json();
  }, []);

  const getReminders = React.useCallback(async (status?: string) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);

    const response = await fetch(`/api/reminders?${params}`);
    if (!response.ok) {
      throw new Error('Failed to fetch reminders');
    }

    return response.json();
  }, []);

  const getConversationReminder = React.useCallback(
    async (conversationId: string) => {
      const response = await fetch(`/api/reminders?status=PENDING`);
      if (!response.ok) {
        throw new Error('Failed to fetch reminders');
      }

      const data = await response.json();
      return data.reminders.find(
        (r: { conversationId: string }) => r.conversationId === conversationId
      );
    },
    []
  );

  return {
    createReminder,
    cancelReminder,
    getReminders,
    getConversationReminder,
  };
}
