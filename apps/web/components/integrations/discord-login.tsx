'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, AlertCircle, RefreshCw, Smartphone, Monitor } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider';

interface DiscordLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

interface QRLoginState {
  qrUrl: string | null;
  status: 'idle' | 'loading' | 'showing_qr' | 'waiting' | 'success' | 'error' | 'browser_login';
  error: string | null;
}

// Check if we're running in Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron?.();

export function DiscordLogin({ onSuccess, onError }: DiscordLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const [state, setState] = useState<QRLoginState>({
    qrUrl: null,
    status: 'idle',
    error: null,
  });
  const [loginMethod, setLoginMethod] = useState<'browser' | 'qr'>(isElectron ? 'browser' : 'qr');

  // Browser-based login (Electron only)
  const initiateBrowserLogin = useCallback(async () => {
    if (!window.electronAPI?.discord) {
      setState({ qrUrl: null, status: 'error', error: 'Browser login requires the desktop app' });
      return;
    }

    setState({ qrUrl: null, status: 'browser_login', error: null });

    try {
      const result = await window.electronAPI.discord.startBrowserLogin();

      if (result.success && result.token) {
        // Send the token to the Discord bridge via Matrix
        console.log('[Discord Login] Token captured, sending to bridge via Matrix...');

        try {
          // login-token requires type: user, bot, or oauth
          // For browser login with user token, use "user"
          const bridgeResponse = await sendBridgeCommand('discord', `login-token user ${result.token}`);
          console.log('[Discord Login] Bridge response:', bridgeResponse);

          if (bridgeResponse && !bridgeResponse.toLowerCase().includes('error')) {
            setState({ qrUrl: null, status: 'success', error: null });
            // Extract username from bridge response (e.g., "Logged in as username#1234")
            const usernameMatch = bridgeResponse.match(/logged in as\s+([^\s]+)/i);
            const username = usernameMatch?.[1];
            // Set bridge status to connected so sidebar shows connected
            setBridgeConnected('discord', true, username);
            onSuccess();
          } else {
            setState({
              qrUrl: null,
              status: 'error',
              error: bridgeResponse || 'Bridge login failed',
            });
            onError(bridgeResponse || 'Bridge login failed');
          }
        } catch (bridgeErr) {
          const bridgeMessage = bridgeErr instanceof Error ? bridgeErr.message : 'Failed to send token to bridge';
          console.error('[Discord Login] Bridge error:', bridgeErr);
          setState({ qrUrl: null, status: 'error', error: bridgeMessage });
          onError(bridgeMessage);
        }
      } else if (result.success) {
        // Token capture succeeded but no token returned (shouldn't happen)
        setState({ qrUrl: null, status: 'error', error: 'No token received from login' });
        onError('No token received from login');
      } else {
        setState({
          qrUrl: null,
          status: 'error',
          error: result.error || 'Login failed',
        });
        onError(result.error || 'Login failed');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setState({ qrUrl: null, status: 'error', error: message });
      onError(message);
    }
  }, [onSuccess, onError, sendBridgeCommand, setBridgeConnected]);

  // QR code login (original method)
  const initiateQRLogin = useCallback(async () => {
    setState({ qrUrl: null, status: 'loading', error: null });

    try {
      const response = await fetch('/api/integrations/discord/qr-login', {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        setState({
          qrUrl: null,
          status: 'error',
          error: data.error || 'Failed to start login',
        });
        onError(data.error || 'Failed to start login');
        return;
      }

      if (data.qrUrl) {
        setState({
          qrUrl: data.qrUrl,
          status: 'showing_qr',
          error: null,
        });
      } else {
        setState({
          qrUrl: null,
          status: 'error',
          error: 'No QR code received',
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error';
      setState({ qrUrl: null, status: 'error', error: message });
      onError(message);
    }
  }, [onError]);

  // Poll for login completion when showing QR
  useEffect(() => {
    if (state.status !== 'showing_qr') return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch('/api/integrations/discord/qr-login/status');
        const data = await response.json();

        if (data.status === 'success') {
          setState(s => ({ ...s, status: 'success' }));
          clearInterval(pollInterval);
          onSuccess();
        } else if (data.status === 'expired' || data.status === 'error') {
          setState(s => ({
            ...s,
            status: 'error',
            error: data.error || 'QR code expired. Please try again.',
          }));
          clearInterval(pollInterval);
        }
      } catch {
        // Ignore polling errors
      }
    }, 2000);

    // QR codes typically expire after 2 minutes
    const timeout = setTimeout(() => {
      clearInterval(pollInterval);
      setState(s => {
        if (s.status === 'showing_qr') {
          return { ...s, status: 'error', error: 'QR code expired. Please try again.' };
        }
        return s;
      });
    }, 120000);

    return () => {
      clearInterval(pollInterval);
      clearTimeout(timeout);
    };
  }, [state.status, onSuccess]);

  // Auto-start login on mount based on selected method
  useEffect(() => {
    if (loginMethod === 'browser' && isElectron) {
      // Don't auto-start browser login - let user click the button
    } else if (loginMethod === 'qr') {
      initiateQRLogin();
    }
  }, [loginMethod, initiateQRLogin]);

  if (state.status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">Generating QR code...</p>
      </div>
    );
  }

  if (state.status === 'browser_login') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">Waiting for Discord login...</p>
        <p className="text-xs text-muted-foreground">
          A browser window has opened. Please log in to Discord.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.electronAPI?.discord?.cancelLogin()}
        >
          Cancel
        </Button>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{state.error}</span>
        </div>
        {isElectron ? (
          <div className="flex gap-2">
            <Button
              onClick={initiateBrowserLogin}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700"
            >
              <Monitor className="mr-2 h-4 w-4" />
              Browser Login
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setLoginMethod('qr');
                initiateQRLogin();
              }}
              className="flex-1"
            >
              <Smartphone className="mr-2 h-4 w-4" />
              QR Code
            </Button>
          </div>
        ) : (
          <Button
            onClick={initiateQRLogin}
            className="w-full bg-indigo-600 hover:bg-indigo-700"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        )}
      </div>
    );
  }

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="font-medium text-green-700">Connected successfully!</p>
      </div>
    );
  }

  // Electron: Show browser login option as primary
  if (isElectron && (state.status === 'idle' || loginMethod === 'browser')) {
    return (
      <div className="space-y-4">
        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Log in to Discord using your browser. This is the most reliable method.
          </p>
        </div>

        <Button
          onClick={initiateBrowserLogin}
          className="w-full bg-indigo-600 hover:bg-indigo-700"
          size="lg"
        >
          <Monitor className="mr-2 h-5 w-5" />
          Log in with Browser
        </Button>

        <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
          <Monitor className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
              <li>Click the button above to open Discord</li>
              <li>Log in with your Discord account</li>
              <li>AppMeee will securely capture your session</li>
            </ol>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => {
              setLoginMethod('qr');
              initiateQRLogin();
            }}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use QR code instead
          </button>
        </div>
      </div>
    );
  }

  // QR code login view
  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          Scan this QR code with the Discord mobile app to connect your account.
        </p>
      </div>

      {state.qrUrl && (
        <div className="flex justify-center py-4">
          <div className="p-4 bg-white rounded-xl shadow-sm border">
            <QRCodeSVG
              value={state.qrUrl}
              size={200}
              level="M"
              includeMargin={false}
            />
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
        <Smartphone className="h-5 w-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium">How to scan:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
            <li>Open Discord on your phone</li>
            <li>Tap your profile picture (bottom right)</li>
            <li>Tap the QR code icon (top right)</li>
            <li>Scan this code</li>
          </ol>
        </div>
      </div>

      <Button
        variant="outline"
        onClick={initiateQRLogin}
        className="w-full"
      >
        <RefreshCw className="mr-2 h-4 w-4" />
        Generate New Code
      </Button>

      {isElectron && (
        <div className="text-center">
          <button
            onClick={() => setLoginMethod('browser')}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use browser login instead
          </button>
        </div>
      )}
    </div>
  );
}
