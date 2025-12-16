'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider';
import { cn } from '@/lib/utils';

interface WhatsAppLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus = 'idle' | 'requesting' | 'showing_qr' | 'waiting' | 'success' | 'error';
type DeviceType = 'iphone' | 'android';

interface LoginState {
  status: LoginStatus;
  qrUrl: string | null;
  error: string | null;
}

export function WhatsAppLogin({ onSuccess, onError }: WhatsAppLoginProps) {
  const { sendBridgeCommand, setBridgeConnected, bridgeStatuses } = useMatrixBridges();
  const [state, setState] = useState<LoginState>({
    status: 'idle',
    qrUrl: null,
    error: null,
  });
  const [deviceType, setDeviceType] = useState<DeviceType>('iphone');
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Auto-start login on mount
  useEffect(() => {
    initiateLogin();
  }, []);

  // Extract QR code data from bridge response
  const extractQRData = (response: string): string | null => {
    // mautrix-whatsapp QR format: "2@BASE64,BASE64,BASE64,BASE64"
    // Example: "2@voSdVyE/cnwouFGo4ScZBD..."
    const whatsappQRMatch = response.match(/2@[A-Za-z0-9+/=,]+/);
    if (whatsappQRMatch) {
      console.log('[WhatsApp Login] Found WhatsApp QR data:', whatsappQRMatch[0].substring(0, 50) + '...');
      return whatsappQRMatch[0];
    }

    // Fallback: long base64-like string
    const base64Match = response.match(/[A-Za-z0-9+/=]{100,}/);
    if (base64Match) {
      return base64Match[0];
    }

    const urlMatch = response.match(/https?:\/\/[^\s"<>]+/);
    if (urlMatch) {
      return urlMatch[0];
    }

    if (response.length > 50 && !response.includes(' ')) {
      return response;
    }

    return null;
  };

  // Check bridge response for success indicators
  const checkLoginSuccess = useCallback((response: string): boolean => {
    const lowerResponse = response.toLowerCase();
    // mautrix-whatsapp success indicators
    if (lowerResponse.includes('successfully logged in') ||
        lowerResponse.includes('logged in as') ||
        lowerResponse.includes('connected to whatsapp') ||
        (lowerResponse.includes('logged in') && lowerResponse.includes('+'))) {
      // Extract phone number from response
      const phoneMatch = response.match(/\+\d[\d\s-]+/);
      console.log('[WhatsApp Login] Login successful, phone:', phoneMatch?.[0]);
      setBridgeConnected('whatsapp', true, phoneMatch?.[0]?.replace(/[\s-]/g, ''));
      setState({ status: 'success', qrUrl: null, error: null });
      onSuccess();
      return true;
    }
    return false;
  }, [setBridgeConnected, onSuccess]);

  // Poll for login completion by sending login command to check status
  const startPolling = useCallback(() => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    let pollCount = 0;
    const maxPolls = 60; // 60 polls * 3s = 3 minutes

    const checkStatus = async () => {
      pollCount++;

      if (pollCount > maxPolls) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState(s => ({
          ...s,
          status: 'error',
          error: 'Login timed out. Please try again.',
        }));
        return;
      }

      // First check local status
      const status = bridgeStatuses['whatsapp'];
      if (status?.connected) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState({ status: 'success', qrUrl: null, error: null });
        onSuccess();
        return;
      }

      // Send login qr command - if already logged in, it will return status
      // mautrix-whatsapp requires 'login qr' or 'login phone', not just 'login'
      try {
        const response = await sendBridgeCommand('whatsapp', 'login qr');
        console.log('[WhatsApp Login] Poll response:', response?.substring(0, 100));

        if (response && checkLoginSuccess(response)) {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          return;
        }
      } catch (err) {
        // Ignore polling errors - bridge might still be processing
        console.log('[WhatsApp Login] Poll check failed (continuing):', err);
      }
    };

    // Poll every 3 seconds
    pollIntervalRef.current = setInterval(checkStatus, 3000);

    timeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setState(s => {
        if (s.status === 'showing_qr' || s.status === 'waiting') {
          return { ...s, status: 'error', error: 'QR code expired. Please try again.' };
        }
        return s;
      });
    }, 180000);
  }, [bridgeStatuses, onSuccess, sendBridgeCommand, checkLoginSuccess]);

  // Initiate QR login
  const initiateLogin = useCallback(async () => {
    setState({ status: 'requesting', qrUrl: null, error: null });

    try {
      console.log('[WhatsApp Login] Sending login qr command to bridge...');
      const response = await sendBridgeCommand('whatsapp', 'login qr');
      console.log('[WhatsApp Login] Bridge response:', response);

      if (!response) {
        setState({ status: 'error', qrUrl: null, error: 'No response from bridge' });
        onError('No response from bridge');
        return;
      }

      // Check if already logged in or just became logged in
      if (checkLoginSuccess(response)) {
        return; // checkLoginSuccess handles state updates
      }

      // Check for "already logged in" variations
      if (response.toLowerCase().includes('already logged in') ||
          response.toLowerCase().includes('already connected')) {
        setState({ status: 'success', qrUrl: null, error: null });
        const usernameMatch = response.match(/logged in (?:as |to )?([^\s]+)/i);
        setBridgeConnected('whatsapp', true, usernameMatch?.[1]);
        onSuccess();
        return;
      }

      const qrData = extractQRData(response);

      if (qrData) {
        setState({ status: 'showing_qr', qrUrl: qrData, error: null });
        startPolling();
      } else if (response.toLowerCase().includes('error')) {
        setState({ status: 'error', qrUrl: null, error: response });
        onError(response);
      } else {
        setState({
          status: 'showing_qr',
          qrUrl: response.trim(),
          error: null
        });
        startPolling();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to connect to bridge';
      console.error('[WhatsApp Login] Error:', err);
      setState({ status: 'error', qrUrl: null, error: message });
      onError(message);
    }
  }, [sendBridgeCommand, startPolling, onSuccess, onError, setBridgeConnected, checkLoginSuccess]);

  // Instructions based on device type
  const instructions = deviceType === 'iphone' ? [
    'Open WhatsApp on your phone',
    'Tap "Settings" in the bottom right',
    'Tap "Linked Devices" → "Link device"',
    { text: 'Scan the QR code below', subtext: 'Grant WhatsApp camera access if prompted' },
  ] : [
    'Open WhatsApp on your phone',
    'Tap the three dots (⋮) in the top right',
    'Tap "Linked Devices" → "Link device"',
    { text: 'Scan the QR code below', subtext: 'Grant WhatsApp camera access if prompted' },
  ];

  // Render based on status
  if (state.status === 'requesting') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <Loader2 className="h-6 w-6 animate-spin text-green-600" />
        <p className="text-sm text-muted-foreground">Connecting to WhatsApp...</p>
      </div>
    );
  }

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="font-medium text-green-700 dark:text-green-400">Connected successfully!</p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span className="line-clamp-2">{state.error}</span>
        </div>

        <Button
          onClick={initiateLogin}
          className="w-full bg-green-600 hover:bg-green-700"
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // Main QR code view (idle or showing_qr)
  return (
    <div className="space-y-2">
      {/* Device type toggle */}
      <div className="flex rounded-lg border border-border overflow-hidden">
        <button
          type="button"
          onClick={() => setDeviceType('iphone')}
          className={cn(
            "flex-1 py-1.5 text-sm font-medium transition-colors",
            deviceType === 'iphone'
              ? "bg-green-600 text-white"
              : "bg-transparent text-muted-foreground hover:bg-muted"
          )}
        >
          iPhone
        </button>
        <button
          type="button"
          onClick={() => setDeviceType('android')}
          className={cn(
            "flex-1 py-1.5 text-sm font-medium transition-colors",
            deviceType === 'android'
              ? "bg-green-600 text-white"
              : "bg-transparent text-muted-foreground hover:bg-muted"
          )}
        >
          Android
        </button>
      </div>

      {/* Instructions - compact */}
      <div className="space-y-1">
        {instructions.map((instruction, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
              {index + 1}
            </div>
            <div>
              {typeof instruction === 'string' ? (
                <p className="text-sm leading-5">{instruction}</p>
              ) : (
                <>
                  <p className="text-sm leading-5">{instruction.text}</p>
                  <p className="text-xs text-muted-foreground leading-4">{instruction.subtext}</p>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* QR Code - smaller */}
      {state.qrUrl ? (
        <div className="flex justify-center py-1">
          <div className="p-2 bg-white rounded-lg shadow-sm">
            <QRCodeSVG
              value={state.qrUrl}
              size={140}
              level="M"
              marginSize={0}
            />
          </div>
        </div>
      ) : (
        <div className="flex justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Refresh button */}
      <div className="flex justify-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={initiateLogin}
          className="text-muted-foreground text-xs h-7"
        >
          <RefreshCw className="mr-1.5 h-3 w-3" />
          Refresh QR Code
        </Button>
      </div>

      {/* Syncing note */}
      <p className="text-xs text-muted-foreground text-center border-t border-border pt-2">
        Keep WhatsApp open on your phone during initial sync.
      </p>
    </div>
  );
}
