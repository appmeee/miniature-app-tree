'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, PhoneOff, Video, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type FaceTimeCallInfo } from '@/hooks/use-facetime';

interface IncomingCallNotificationProps {
  call: FaceTimeCallInfo;
  onAccept: (callId: string) => void;
  onDecline: (callId: string) => void;
  isLoading?: boolean;
}

export function IncomingCallNotification({
  call,
  onAccept,
  onDecline,
  isLoading = false,
}: IncomingCallNotificationProps) {
  const [elapsedTime, setElapsedTime] = useState(0);

  // Track call duration
  useEffect(() => {
    const startTime = call.timestamp;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setElapsedTime(elapsed);
    }, 1000);

    return () => clearInterval(interval);
  }, [call.timestamp]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -100, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -100, scale: 0.9 }}
        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[340px]"
      >
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl shadow-2xl border border-gray-700/50 overflow-hidden">
          {/* Animated call ring effect */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-20 -left-20 w-40 h-40 bg-green-500/20 rounded-full animate-ping" />
            <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-green-500/10 rounded-full animate-ping animation-delay-500" />
          </div>

          <div className="relative p-5">
            {/* Header */}
            <div className="flex items-center gap-3 mb-4">
              <div className="relative">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
                  <User className="w-7 h-7 text-white" />
                </div>
                {/* Pulsing ring */}
                <div className="absolute inset-0 rounded-full border-2 border-green-400 animate-ping" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold text-lg truncate">
                  {call.caller}
                </p>
                <p className="text-gray-400 text-sm flex items-center gap-1">
                  {call.isVideo ? (
                    <>
                      <Video className="w-3.5 h-3.5" />
                      FaceTime Video
                    </>
                  ) : (
                    <>
                      <Phone className="w-3.5 h-3.5" />
                      FaceTime Audio
                    </>
                  )}
                </p>
              </div>
              <div className="text-gray-400 text-sm">
                {formatTime(elapsedTime)}
              </div>
            </div>

            {/* Call actions */}
            <div className="flex gap-3">
              <Button
                onClick={() => onDecline(call.callId)}
                disabled={isLoading}
                className="flex-1 h-12 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium transition-all hover:scale-105 active:scale-95"
              >
                <PhoneOff className="w-5 h-5 mr-2" />
                Decline
              </Button>
              <Button
                onClick={() => onAccept(call.callId)}
                disabled={isLoading}
                className="flex-1 h-12 bg-green-500 hover:bg-green-600 text-white rounded-xl font-medium transition-all hover:scale-105 active:scale-95"
              >
                <Phone className="w-5 h-5 mr-2" />
                Accept
              </Button>
            </div>

            {/* FaceTime branding */}
            <div className="mt-3 text-center">
              <p className="text-xs text-gray-500">
                Powered by FaceTime
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
