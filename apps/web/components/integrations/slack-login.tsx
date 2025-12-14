'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, AlertCircle, RefreshCw, ExternalLink, CheckCircle, Monitor } from 'lucide-react';
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider';

interface SlackLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus = 'idle' | 'requesting' | 'waiting_oauth' | 'browser_login' | 'success' | 'error';

interface LoginState {
  status: LoginStatus;
  oauthUrl: string | null;
  error: string | null;
}

// Check if we're running in Electron
const isElectron = typeof window !== 'undefined' && window.electronAPI?.isElectron?.();

export function SlackLogin({ onSuccess, onError }: SlackLoginProps) {
  const { sendBridgeCommand, setBridgeConnected, bridgeStatuses } = useMatrixBridges();
  const [state, setState] = useState<LoginState>({
    status: 'idle',
    oauthUrl: null,
    error: null,
  });
  const [loginMethod, setLoginMethod] = useState<'browser' | 'oauth'>(isElectron ? 'browser' : 'oauth');
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Parse OAuth URL from bridge response
  const extractOAuthUrl = (response: string): string | null => {
    // mautrix-slack typically responds with something like:
    // "Open https://slack.com/oauth/v2/authorize?... to log in"
    const urlMatch = response.match(/https:\/\/[^\s"<>]+/);
    return urlMatch ? urlMatch[0] : null;
  };

  // Browser-based login (Electron only)
  const initiateBrowserLogin = useCallback(async () => {
    if (!window.electronAPI?.slack) {
      setState({ oauthUrl: null, status: 'error', error: 'Browser login requires the desktop app' });
      return;
    }

    setState({ oauthUrl: null, status: 'browser_login', error: null });

    try {
      const result = await window.electronAPI.slack.startBrowserLogin();

      if (result.success && result.token && result.cookie) {
        // Send both token and cookie to the Slack bridge via Matrix
        console.log('[Slack Login] Credentials captured, sending to bridge via Matrix...');

        try {
          // mautrix-slack uses "login token <xoxc-token> <xoxd-cookie>" command
          const bridgeResponse = await sendBridgeCommand('slack', `login token ${result.token} ${result.cookie}`);
          console.log('[Slack Login] Bridge response:', bridgeResponse);

          if (bridgeResponse && !bridgeResponse.toLowerCase().includes('error') && !bridgeResponse.toLowerCase().includes('failed')) {
            setState({ oauthUrl: null, status: 'success', error: null });
            // Extract username from bridge response (e.g., "Successfully logged in as user@workspace")
            const usernameMatch = bridgeResponse.match(/logged in (?:as |to )?([^\s]+)/i);
            const username = usernameMatch?.[1];
            // Set bridge status to connected so sidebar shows connected
            setBridgeConnected('slack', true, username);
            onSuccess();
          } else {
            setState({
              oauthUrl: null,
              status: 'error',
              error: bridgeResponse || 'Bridge login failed',
            });
            onError(bridgeResponse || 'Bridge login failed');
          }
        } catch (bridgeErr) {
          const bridgeMessage = bridgeErr instanceof Error ? bridgeErr.message : 'Failed to send credentials to bridge';
          console.error('[Slack Login] Bridge error:', bridgeErr);
          setState({ oauthUrl: null, status: 'error', error: bridgeMessage });
          onError(bridgeMessage);
        }
      } else if (result.success && result.token && !result.cookie) {
        // Token captured but no cookie
        setState({ oauthUrl: null, status: 'error', error: 'Could not capture Slack cookie. Please try again.' });
        onError('Could not capture Slack cookie');
      } else if (result.success && !result.token) {
        // No token captured
        setState({ oauthUrl: null, status: 'error', error: 'Could not capture Slack token. Please try again.' });
        onError('Could not capture Slack token');
      } else {
        setState({
          oauthUrl: null,
          status: 'error',
          error: result.error || 'Login failed',
        });
        onError(result.error || 'Login failed');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Login failed';
      setState({ oauthUrl: null, status: 'error', error: message });
      onError(message);
    }
  }, [onSuccess, onError, sendBridgeCommand, setBridgeConnected]);

  // Poll for login completion
  const startPolling = useCallback(() => {
    // Clear any existing polling
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    let pollCount = 0;
    const maxPolls = 60; // 2 minutes at 2-second intervals

    pollIntervalRef.current = setInterval(async () => {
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

      // Bridge status is automatically updated by parseBridgeBotResponse
      // when the bridge bot sends a message confirming login
      // Just check the current status from context
      const status = bridgeStatuses['slack'];
      if (status?.connected) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState({ status: 'success', oauthUrl: null, error: null });
        onSuccess();
      }
    }, 2000);

    // Timeout after 2 minutes
    timeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setState(s => {
        if (s.status === 'waiting_oauth') {
          return { ...s, status: 'error', error: 'Login timed out. Please try again.' };
        }
        return s;
      });
    }, 120000);
  }, [bridgeStatuses, onSuccess]);

  // OAuth login (Matrix bridge method)
  const initiateOAuthLogin = useCallback(async () => {
    setState({ status: 'requesting', oauthUrl: null, error: null });

    try {
      console.log('[Slack Login] Sending login command to bridge...');
      const response = await sendBridgeCommand('slack', 'login');
      console.log('[Slack Login] Bridge response:', response);

      if (!response) {
        setState({ status: 'error', oauthUrl: null, error: 'No response from bridge' });
        onError('No response from bridge');
        return;
      }

      // Check if already logged in
      if (response.toLowerCase().includes('already logged in')) {
        setState({ status: 'success', oauthUrl: null, error: null });
        onSuccess();
        return;
      }

      // Extract OAuth URL from response
      const oauthUrl = extractOAuthUrl(response);

      if (oauthUrl) {
        setState({ status: 'waiting_oauth', oauthUrl, error: null });

        // Open URL in new tab
        window.open(oauthUrl, '_blank', 'noopener,noreferrer');

        // Start polling for login completion
        startPolling();
      } else if (response.toLowerCase().includes('error')) {
        setState({ status: 'error', oauthUrl: null, error: response });
        onError(response);
      } else {
        // Might be a different format, show the response
        setState({
          status: 'error',
          oauthUrl: null,
          error: `Unexpected response: ${response.substring(0, 200)}`
        });
        onError('Unexpected bridge response');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to connect to bridge';
      console.error('[Slack Login] Error:', err);
      setState({ status: 'error', oauthUrl: null, error: message });
      onError(message);
    }
  }, [sendBridgeCommand, startPolling, onSuccess, onError]);

  // Cancel login
  const cancelLogin = useCallback(() => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    window.electronAPI?.slack?.cancelLogin();
    setState({ status: 'idle', oauthUrl: null, error: null });
  }, []);

  // Render based on status
  if (state.status === 'requesting') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">Connecting to Slack bridge...</p>
      </div>
    );
  }

  if (state.status === 'browser_login') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">Waiting for Slack login...</p>
        <p className="text-xs text-muted-foreground">
          A browser window has opened. Please log in to Slack.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={cancelLogin}
        >
          Cancel
        </Button>
      </div>
    );
  }

  if (state.status === 'waiting_oauth') {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center justify-center py-6 space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
          <div className="text-center">
            <p className="font-medium">Complete login in the browser</p>
            <p className="text-sm text-muted-foreground mt-1">
              A new tab has opened. Please sign in to your Slack workspace.
            </p>
          </div>
        </div>

        {state.oauthUrl && (
          <div className="p-3 rounded-lg bg-purple-50 text-purple-800 text-sm">
            <p className="font-medium mb-2">Didn&apos;t open? Click here:</p>
            <a
              href={state.oauthUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-purple-600 hover:text-purple-800 underline break-all"
            >
              <ExternalLink className="h-4 w-4 flex-shrink-0" />
              Open Slack Login
            </a>
          </div>
        )}

        <Button
          variant="outline"
          onClick={cancelLogin}
          className="w-full"
        >
          Cancel
        </Button>
      </div>
    );
  }

  if (state.status === 'success') {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <CheckCircle className="h-8 w-8 text-green-600" />
        </div>
        <p className="font-medium text-green-700">Connected successfully!</p>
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
              className="flex-1 bg-purple-600 hover:bg-purple-700"
            >
              <Monitor className="mr-2 h-4 w-4" />
              Browser Login
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setLoginMethod('oauth');
                initiateOAuthLogin();
              }}
              className="flex-1"
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              OAuth
            </Button>
          </div>
        ) : (
          <Button
            onClick={initiateOAuthLogin}
            className="w-full bg-purple-600 hover:bg-purple-700"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        )}
      </div>
    );
  }

  // Electron: Show browser login option as primary
  if (isElectron && (state.status === 'idle' || loginMethod === 'browser')) {
    return (
      <div className="space-y-4">
        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Log in to Slack using your browser. This is the most reliable method.
          </p>
        </div>

        <Button
          onClick={initiateBrowserLogin}
          className="w-full bg-purple-600 hover:bg-purple-700"
          size="lg"
        >
          <Monitor className="mr-2 h-5 w-5" />
          Log in with Browser
        </Button>

        <div className="flex items-start gap-3 p-3 rounded-lg bg-purple-50 text-purple-800 text-sm">
          <Monitor className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-purple-700 text-xs">
              <li>Click the button above to open Slack</li>
              <li>Choose your workspace and log in</li>
              <li>AppMeee will securely capture your session</li>
            </ol>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => {
              setLoginMethod('oauth');
              initiateOAuthLogin();
            }}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use OAuth method instead
          </button>
        </div>
      </div>
    );
  }

  // Non-Electron: OAuth login view
  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          Connect your Slack workspace to sync messages and channels.
        </p>
      </div>

      <Button
        onClick={initiateOAuthLogin}
        className="w-full bg-purple-600 hover:bg-purple-700"
        size="lg"
      >
        <ExternalLink className="mr-2 h-5 w-5" />
        Sign in with Slack
      </Button>

      <div className="flex items-start gap-3 p-3 rounded-lg bg-purple-50 text-purple-800 text-sm">
        <ExternalLink className="h-5 w-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium">How it works:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-purple-700 text-xs">
            <li>Click the button above to start</li>
            <li>Sign in to your Slack workspace in the new tab</li>
            <li>Authorize AppMeee to access your messages</li>
            <li>Return here - we&apos;ll detect when you&apos;re done</li>
          </ol>
        </div>
      </div>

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
