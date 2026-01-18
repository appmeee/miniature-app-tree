'use client';

import { useEffect } from 'react';
import { useFaceTime } from '@/hooks/use-facetime';
import { IncomingCallNotification } from './incoming-call-notification';

interface FaceTimeProviderProps {
  children: React.ReactNode;
}

/**
 * FaceTime provider that monitors for incoming calls across the app.
 * Shows incoming call notifications when a FaceTime call is detected.
 *
 * This uses AppleScript-based monitoring to detect incoming FaceTime calls
 * on macOS when running in the Electron desktop app.
 */
export function FaceTimeProvider({ children }: FaceTimeProviderProps) {
  const {
    isAvailable,
    incomingCall,
    isLoading,
    startCallMonitoring,
    acceptCall,
    declineCall,
  } = useFaceTime();

  // Start monitoring when available
  useEffect(() => {
    if (isAvailable) {
      console.log('[FaceTimeProvider] Starting call monitoring...');
      startCallMonitoring();
    }
  }, [isAvailable, startCallMonitoring]);

  const handleAccept = async (callId: string) => {
    const success = await acceptCall(callId);
    if (success) {
      console.log('[FaceTimeProvider] Call accepted');
    }
  };

  const handleDecline = async (callId: string) => {
    const success = await declineCall(callId);
    if (success) {
      console.log('[FaceTimeProvider] Call declined');
    }
  };

  return (
    <>
      {children}

      {/* Incoming call notification overlay */}
      {incomingCall && (
        <IncomingCallNotification
          call={incomingCall}
          onAccept={handleAccept}
          onDecline={handleDecline}
          isLoading={isLoading}
        />
      )}
    </>
  );
}
