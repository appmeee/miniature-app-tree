'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, AlertCircle, CheckCircle, Monitor, Download, ExternalLink } from 'lucide-react';
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider';
import { useMatrixCore } from '@/components/providers/matrix/core-provider';

// Chrome extension API types
declare global {
  interface Window {
    chrome?: {
      runtime?: {
        sendMessage: (
          extensionId: string,
          message: { type: string },
          callback: (response: { success: boolean; token?: string; cookie?: string; version?: string; error?: string }) => void
        ) => void;
        lastError?: { message: string };
      };
    };
  }
}

interface SlackLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus = 'idle' | 'checking_extension' | 'connecting' | 'browser_login' | 'success' | 'error';

// Extension ID - update this after publishing to Chrome Web Store
// For development, Chrome assigns a random ID when loading unpacked
const EXTENSION_ID = process.env.NEXT_PUBLIC_EXTENSION_ID || '';

// Check if we're running in Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron?.();

export function SlackLogin({ onSuccess, onError }: SlackLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected } = useMatrixCore();
  const [status, setStatus] = useState<LoginStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(null);

  // Check if extension is installed
  useEffect(() => {
    if (isElectron || !EXTENSION_ID) {
      setExtensionInstalled(false);
      return;
    }

    // Try to ping the extension
    try {
      window.chrome?.runtime?.sendMessage(
        EXTENSION_ID,
        { type: 'PING' },
        (response) => {
          if (window.chrome?.runtime?.lastError || !response?.success) {
            setExtensionInstalled(false);
          } else {
            setExtensionInstalled(true);
          }
        }
      );
    } catch {
      setExtensionInstalled(false);
    }
  }, []);

  // Pending credentials received from extension (via custom event)
  const [pendingCredentials, setPendingCredentials] = useState<{ token: string; cookie: string } | null>(null);

  // Listen for credentials from extension content script (direct message, no redirect)
  useEffect(() => {
    if (typeof window === 'undefined' || isElectron) return;

    const handleCredentials = (event: CustomEvent<{ platform: string; credentials: { token: string; cookie: string } }>) => {
      console.log('[SlackLogin] Received credentials from extension:', event.detail.platform);
      if (event.detail.platform === 'slack') {
        setPendingCredentials(event.detail.credentials);
      }
    };

    window.addEventListener('appmeee-extension-credentials', handleCredentials as EventListener);
    return () => window.removeEventListener('appmeee-extension-credentials', handleCredentials as EventListener);
  }, []);

  // Also check for ?connect=slack on page load (fallback for redirect flow)
  useEffect(() => {
    if (typeof window === 'undefined' || isElectron || !EXTENSION_ID) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get('connect') === 'slack') {
      // Remove the query param immediately
      const url = new URL(window.location.href);
      url.searchParams.delete('connect');
      window.history.replaceState({}, '', url.toString());

      // Get credentials from extension via external message
      window.chrome?.runtime?.sendMessage(
        EXTENSION_ID,
        { type: 'GET_SLACK_CREDENTIALS' },
        (response) => {
          if (window.chrome?.runtime?.lastError || !response?.success) {
            console.error('[SlackLogin] Could not get credentials from extension');
            return;
          }
          setPendingCredentials({ token: response.token, cookie: response.cookie });
        }
      );
    }
  }, []);

  // Process pending credentials when Matrix is ready
  useEffect(() => {
    console.log('[SlackLogin] Checking credentials processing:', {
      hasPendingCredentials: !!pendingCredentials,
      matrixConnected,
    });

    if (!pendingCredentials || !matrixConnected) return;

    console.log('[SlackLogin] Processing credentials, Matrix is connected');
    // Process the credentials
    setStatus('connecting');
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        const bridgeResponse = await sendBridgeCommand(
          'slack',
          `login token ${credentials.token} ${credentials.cookie}`
        );

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes('error')) {
          setStatus('success');
          const usernameMatch = bridgeResponse.match(/logged in (?:as |to )?([^\s]+)/i);
          setBridgeConnected('slack', true, usernameMatch?.[1]);
          onSuccess();
        } else {
          setStatus('error');
          setError(bridgeResponse || 'Bridge login failed');
          onError(bridgeResponse || 'Bridge login failed');
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to connect';
        setStatus('error');
        setError(message);
        onError(message);
      }
    })();
  }, [pendingCredentials, matrixConnected, sendBridgeCommand, setBridgeConnected, onSuccess, onError]);

  // Browser-based login (Electron only)
  const initiateBrowserLogin = useCallback(async () => {
    if (!window.electronAPI?.slack) {
      setStatus('error');
      setError('Browser login requires the desktop app');
      return;
    }

    setStatus('browser_login');

    try {
      const result = await window.electronAPI.slack.startBrowserLogin();

      if (result.success && result.token && result.cookie) {
        setStatus('connecting');
        const bridgeResponse = await sendBridgeCommand(
          'slack',
          `login token ${result.token} ${result.cookie}`
        );

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes('error')) {
          setStatus('success');
          const usernameMatch = bridgeResponse.match(/logged in (?:as |to )?([^\s]+)/i);
          setBridgeConnected('slack', true, usernameMatch?.[1]);
          onSuccess();
        } else {
          setStatus('error');
          setError(bridgeResponse || 'Bridge login failed');
          onError(bridgeResponse || 'Bridge login failed');
        }
      } else {
        setStatus('error');
        setError(result.error || 'Could not capture Slack credentials');
        onError(result.error || 'Login failed');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setStatus('error');
      setError(message);
      onError(message);
    }
  }, [sendBridgeCommand, setBridgeConnected, onSuccess, onError]);

  // Open Slack (extension will handle the rest)
  const openSlack = useCallback(() => {
    window.open('https://app.slack.com/client', '_blank');
  }, []);

  // Loading state - waiting for Matrix or connecting
  if (pendingCredentials && !matrixConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">Waiting for Matrix connection...</p>
      </div>
    );
  }

  if (status === 'checking_extension' || status === 'connecting') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">
          {status === 'checking_extension' ? 'Checking extension...' : 'Connecting to Slack...'}
        </p>
      </div>
    );
  }

  if (status === 'browser_login') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">Waiting for Slack login...</p>
        <p className="text-xs text-muted-foreground">
          A browser window has opened. Please log in to Slack.
        </p>
        <Button variant="outline" size="sm" onClick={() => setStatus('idle')}>
          Cancel
        </Button>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <p className="font-medium text-green-700">Connected successfully!</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
        <Button
          onClick={() => {
            setStatus('idle');
            setError(null);
          }}
          className="w-full bg-purple-600 hover:bg-purple-700"
        >
          Try Again
        </Button>
      </div>
    );
  }

  // Electron: Browser login
  if (isElectron) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Log in to Slack using your browser.
        </p>
        <Button
          onClick={initiateBrowserLogin}
          className="w-full bg-purple-600 hover:bg-purple-700"
          size="lg"
        >
          <Monitor className="mr-2 h-5 w-5" />
          Log in with Browser
        </Button>
      </div>
    );
  }

  // Web: Extension-based flow
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center">
        Connect your Slack workspace to sync messages.
      </p>

      {extensionInstalled === false && (
        <div className="p-4 rounded-lg border-2 border-dashed border-purple-300 bg-purple-50/50 space-y-3">
          <div className="flex items-center gap-2 text-purple-800">
            <Download className="h-5 w-5" />
            <span className="font-medium">Install Browser Extension</span>
          </div>
          <p className="text-xs text-purple-700">
            Install the AppMeee Connector extension to connect Slack and Discord.
          </p>
          <a
            href="https://chrome.google.com/webstore/detail/appmeee-connector/YOUR_EXTENSION_ID"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg font-medium text-sm hover:bg-purple-700 transition-colors w-full justify-center"
          >
            <ExternalLink className="h-4 w-4" />
            Install Extension
          </a>
          <p className="text-xs text-purple-600 text-center">
            Or load unpacked from <code>apps/browser-extension</code> for development
          </p>
        </div>
      )}

      {extensionInstalled && (
        <>
          <Button
            onClick={openSlack}
            className="w-full bg-purple-600 hover:bg-purple-700"
            size="lg"
          >
            <ExternalLink className="mr-2 h-5 w-5" />
            Open Slack
          </Button>
          <div className="p-3 rounded-lg bg-purple-50 text-purple-800 text-sm">
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-purple-700 text-xs">
              <li>Click the button above to open Slack</li>
              <li>Log in to your workspace (if needed)</li>
              <li>Click the purple &quot;Send to AppMeee&quot; button</li>
              <li>You&apos;ll be redirected back here automatically</li>
            </ol>
          </div>
        </>
      )}

      {extensionInstalled === null && (
        <div className="flex justify-center py-4">
          <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
        </div>
      )}
    </div>
  );
}
