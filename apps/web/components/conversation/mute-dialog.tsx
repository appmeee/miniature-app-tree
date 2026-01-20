'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, addHours, addDays, addWeeks, addMonths } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CuteChevronRightIcon } from '@/components/icons/cute-icons';

// Mute preset option
interface MutePreset {
  id: string;
  label: string;
  sublabel: string;
  getTime: () => Date | null;
  icon: React.ReactNode;
}

// Bell off icon for mute
function BellOffIcon({ className }: { className?: string }) {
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
      <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
      <path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

// Clock icon for time presets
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

// Moon icon for overnight
function MoonIcon({ className }: { className?: string }) {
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
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// Calendar icon for longer periods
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

// Infinity icon for permanent
function InfinityIcon({ className }: { className?: string }) {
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
      <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" />
    </svg>
  );
}

// User icon for sender mute
function UserXIcon({ className }: { className?: string }) {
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
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="17" y1="8" x2="22" y2="13" />
      <line x1="22" y1="8" x2="17" y2="13" />
    </svg>
  );
}

// Generate mute presets
function getMutePresets(): MutePreset[] {
  const now = new Date();

  return [
    {
      id: '1h',
      label: 'For 1 hour',
      sublabel: `Until ${format(addHours(now, 1), 'h:mm a')}`,
      getTime: () => addHours(new Date(), 1),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: '8h',
      label: 'For 8 hours',
      sublabel: `Until ${format(addHours(now, 8), 'h:mm a')}`,
      getTime: () => addHours(new Date(), 8),
      icon: <MoonIcon className="w-4 h-4" />,
    },
    {
      id: '24h',
      label: 'For 24 hours',
      sublabel: `Until ${format(addDays(now, 1), 'EEE h:mm a')}`,
      getTime: () => addDays(new Date(), 1),
      icon: <ClockIcon className="w-4 h-4" />,
    },
    {
      id: '1w',
      label: 'For 1 week',
      sublabel: `Until ${format(addWeeks(now, 1), 'EEE, MMM d')}`,
      getTime: () => addWeeks(new Date(), 1),
      icon: <CalendarIcon className="w-4 h-4" />,
    },
    {
      id: '1m',
      label: 'For 1 month',
      sublabel: `Until ${format(addMonths(now, 1), 'MMM d')}`,
      getTime: () => addMonths(new Date(), 1),
      icon: <CalendarIcon className="w-4 h-4" />,
    },
    {
      id: 'forever',
      label: 'Forever',
      sublabel: 'Until you unmute',
      getTime: () => null,
      icon: <InfinityIcon className="w-4 h-4" />,
    },
  ];
}

export type MuteType = 'THREAD' | 'SENDER';

interface MuteDialogProps {
  conversationId: string;
  conversationTitle?: string;
  senderEmail?: string;
  senderName?: string;
  onMute: (
    mutedUntil: Date | null,
    muteType: MuteType
  ) => Promise<void>;
  trigger?: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
}

export function MuteDialog({
  conversationId,
  conversationTitle,
  senderEmail,
  senderName,
  onMute,
  trigger,
  side = 'bottom',
  align = 'end',
}: MuteDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(false);
  const [loading, setLoading] = React.useState<string | null>(null);
  const [customDate, setCustomDate] = React.useState('');
  const [customTime, setCustomTime] = React.useState('09:00');
  const [muteType, setMuteType] = React.useState<MuteType>('THREAD');

  const presets = React.useMemo(() => getMutePresets(), [open]);

  const handleMute = async (preset: MutePreset) => {
    setLoading(preset.id);
    try {
      await onMute(preset.getTime(), muteType);
      setOpen(false);
    } catch (error) {
      console.error('Mute failed:', error);
    } finally {
      setLoading(null);
    }
  };

  const handleCustomMute = async () => {
    if (!customDate || !customTime) return;
    setLoading('custom');
    try {
      const [hours, minutes] = customTime.split(':').map(Number);
      const date = new Date(customDate);
      date.setHours(hours, minutes, 0, 0);
      await onMute(date, muteType);
      setOpen(false);
      setShowCustom(false);
    } catch (error) {
      console.error('Custom mute failed:', error);
    } finally {
      setLoading(null);
    }
  };

  // Reset state when closing
  React.useEffect(() => {
    if (!open) {
      setShowCustom(false);
      setCustomDate('');
      setCustomTime('09:00');
      setMuteType('THREAD');
    }
  }, [open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" className="gap-2">
            <BellOffIcon className="w-4 h-4" />
            <span>Mute</span>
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
                  <div className="p-1.5 rounded-lg bg-orange-500/10">
                    <BellOffIcon className="w-4 h-4 text-orange-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium">Mute</h4>
                    {conversationTitle && (
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {conversationTitle}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Mute Type Toggle */}
              {senderEmail && (
                <div className="px-4 py-3 border-b border-border/50">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setMuteType('THREAD')}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg',
                        'text-sm font-medium transition-all',
                        muteType === 'THREAD'
                          ? 'bg-orange-500/10 text-orange-600 border border-orange-500/30'
                          : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                      )}
                    >
                      <BellOffIcon className="w-4 h-4" />
                      Thread
                    </button>
                    <button
                      onClick={() => setMuteType('SENDER')}
                      className={cn(
                        'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg',
                        'text-sm font-medium transition-all',
                        muteType === 'SENDER'
                          ? 'bg-orange-500/10 text-orange-600 border border-orange-500/30'
                          : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                      )}
                    >
                      <UserXIcon className="w-4 h-4" />
                      Sender
                    </button>
                  </div>
                  {muteType === 'SENDER' && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Mute all conversations from{' '}
                      <span className="font-medium">{senderName || senderEmail}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Preset Options */}
              <div className="p-2">
                {presets.map((preset, index) => (
                  <motion.button
                    key={preset.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03, duration: 0.15 }}
                    onClick={() => handleMute(preset)}
                    disabled={loading !== null}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                      'text-left transition-all duration-150',
                      'hover:bg-accent/50 active:scale-[0.98]',
                      'focus:outline-none focus:ring-2 focus:ring-orange-500/30',
                      'disabled:opacity-50 disabled:pointer-events-none',
                      'group'
                    )}
                  >
                    <div
                      className={cn(
                        'p-2 rounded-lg transition-colors',
                        'bg-muted/50 group-hover:bg-orange-500/10',
                        'text-muted-foreground group-hover:text-orange-500'
                      )}
                    >
                      {preset.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{preset.label}</div>
                      <div className="text-xs text-muted-foreground">{preset.sublabel}</div>
                    </div>
                    {loading === preset.id && (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        className="w-4 h-4 border-2 border-orange-500/30 border-t-orange-500 rounded-full"
                      />
                    )}
                  </motion.button>
                ))}

                {/* Divider */}
                <div className="my-2 border-t border-border/50" />

                {/* Custom Time Button */}
                <motion.button
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18, duration: 0.15 }}
                  onClick={() => setShowCustom(true)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg',
                    'text-left transition-all duration-150',
                    'hover:bg-accent/50 active:scale-[0.98]',
                    'focus:outline-none focus:ring-2 focus:ring-orange-500/30',
                    'group'
                  )}
                >
                  <div className="p-2 rounded-lg bg-muted/50 group-hover:bg-accent text-muted-foreground">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">Pick date & time</div>
                    <div className="text-xs text-muted-foreground">Choose a custom time</div>
                  </div>
                  <CuteChevronRightIcon className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </motion.button>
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
                      'text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30',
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
                      'text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30',
                      'transition-colors'
                    )}
                  />
                </div>

                {/* Preview */}
                {customDate && customTime && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/20"
                  >
                    <div className="text-xs text-orange-500 font-medium">Mute until</div>
                    <div className="text-sm font-medium mt-0.5">
                      {format(
                        new Date(`${customDate}T${customTime}`),
                        'EEEE, MMMM d · h:mm a'
                      )}
                    </div>
                  </motion.div>
                )}

                <Button
                  onClick={handleCustomMute}
                  disabled={!customDate || !customTime || loading === 'custom'}
                  className="w-full bg-orange-500 hover:bg-orange-600"
                >
                  {loading === 'custom' ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                    />
                  ) : (
                    <>
                      <BellOffIcon className="w-4 h-4 mr-2" />
                      Mute {muteType === 'SENDER' ? 'Sender' : 'Thread'}
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PopoverContent>
    </Popover>
  );
}

// Hook for muting/unmuting conversations
export function useMute() {
  const mute = React.useCallback(
    async (
      conversationId: string,
      mutedUntil: Date | null,
      muteType: MuteType = 'THREAD'
    ) => {
      const body: Record<string, unknown> = { muteType };

      if (mutedUntil === null) {
        body.preset = 'forever';
      } else {
        body.mutedUntil = mutedUntil.toISOString();
      }

      const response = await fetch(`/api/conversations/${conversationId}/mute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to mute conversation');
      }

      return response.json();
    },
    []
  );

  const unmute = React.useCallback(async (conversationId: string) => {
    const response = await fetch(`/api/conversations/${conversationId}/mute`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to unmute conversation');
    }

    return response.json();
  }, []);

  const getMuteStatus = React.useCallback(async (conversationId: string) => {
    const response = await fetch(`/api/conversations/${conversationId}/mute`);

    if (!response.ok) {
      throw new Error('Failed to get mute status');
    }

    return response.json();
  }, []);

  const getMutedConversations = React.useCallback(async () => {
    const response = await fetch('/api/conversations/muted');

    if (!response.ok) {
      throw new Error('Failed to get muted conversations');
    }

    return response.json();
  }, []);

  const unmuteSender = React.useCallback(async (senderEmail: string) => {
    const response = await fetch('/api/conversations/muted', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderEmail }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to unmute sender');
    }

    return response.json();
  }, []);

  return { mute, unmute, getMuteStatus, getMutedConversations, unmuteSender };
}
