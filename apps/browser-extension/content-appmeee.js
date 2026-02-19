// AppMeee Connector - AppMeee Page Content Script
// SECURITY: Credentials are stored in content script's isolated world,
// NOT broadcast via CustomEvent (which would be visible to XSS)
// CSP-compliant: No inline script injection
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)

(function() {
  'use strict';

  // Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
  const api = typeof browser !== 'undefined' ? browser : chrome;

  console.log('[AppMeee Extension] Content script loaded on AppMeee page');

  // SECURITY: Store pending credentials in isolated world (inaccessible to page scripts/XSS)
  let pendingCredentials = null;

  // Listen for messages from the background script
  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[AppMeee Extension] Received message:', message.type);

    if (message.type === 'APPMEEE_CREDENTIALS') {
      // SECURITY: Store credentials in isolated world, don't broadcast
      pendingCredentials = {
        platform: message.platform,
        credentials: message.credentials,
        timestamp: Date.now()
      };
      console.log('[AppMeee Extension] Stored credentials securely for:', message.platform);

      // Signal that credentials are ready via postMessage (crosses isolation boundary)
      // CustomEvent doesn't cross from content script to page's JS world
      window.postMessage({
        type: 'APPMEEE_CREDENTIALS_READY',
        platform: message.platform,
        nonce: message.credentials?.nonce // Page needs this to retrieve
      }, '*');
      console.log('[AppMeee Extension] Sent credentials-ready signal via postMessage');

      sendResponse({ success: true });
    }

    return true;
  });

  // SECURITY: Listen for credential retrieval requests from the page via postMessage
  // Page creates MessageChannel for private response (not broadcast)
  // No inline script injection needed - page creates channel directly
  window.addEventListener('message', (event) => {
    if (event.source !== window) return;

    // Respond to extension detection ping
    if (event.data?.type === 'APPMEEE_EXTENSION_PING') {
      console.log('[AppMeee Extension] Ping received, sending pong');
      window.postMessage({ type: 'APPMEEE_EXTENSION_PONG' }, '*');
      return;
    }

    // Handle on-demand credential refresh (for auto-reconnect, no nonce required)
    if (event.data?.type === 'APPMEEE_REFRESH_CREDENTIALS') {
      const { platform } = event.data;
      const port = event.ports?.[0];

      if (!port) {
        console.warn('[AppMeee Extension] No MessagePort for credential refresh');
        return;
      }

      if (platform === 'linkedin') {
        // Ask background to grab fresh LinkedIn cookies from the browser
        api.runtime.sendMessage({ type: 'REFRESH_LINKEDIN_CREDENTIALS' }, (response) => {
          if (api.runtime.lastError) {
            port.postMessage({ success: false, error: api.runtime.lastError.message });
            return;
          }
          port.postMessage(response || { success: false, error: 'No response' });
        });
      } else {
        port.postMessage({ success: false, error: `Unsupported platform: ${platform}` });
      }
      return;
    }

    if (event.data?.type !== 'APPMEEE_RETRIEVE_CREDENTIALS') return;

    const { nonce } = event.data;
    // Get the MessagePort from the transfer (secure point-to-point channel)
    const port = event.ports?.[0];

    if (!port) {
      console.warn('[AppMeee Extension] No MessagePort provided for credential retrieval');
      return;
    }

    // Validate and retrieve credentials
    if (!pendingCredentials) {
      port.postMessage({ success: false, error: 'No pending credentials' });
      return;
    }

    if (!nonce || nonce !== pendingCredentials.credentials?.nonce) {
      console.warn('[AppMeee Extension] Credential retrieval rejected: nonce mismatch');
      port.postMessage({ success: false, error: 'Invalid nonce' });
      return;
    }

    // Check timestamp (credentials expire after 30 seconds for extra security)
    if (Date.now() - pendingCredentials.timestamp > 30000) {
      console.warn('[AppMeee Extension] Credential retrieval rejected: expired');
      pendingCredentials = null;
      port.postMessage({ success: false, error: 'Credentials expired' });
      return;
    }

    // Return credentials via private channel and clear (one-time use)
    const creds = pendingCredentials;
    pendingCredentials = null;

    // Don't return the nonce in response
    const { nonce: _, ...safeCreds } = creds.credentials;
    port.postMessage({ success: true, platform: creds.platform, ...safeCreds });
    console.log('[AppMeee Extension] Credentials retrieved securely via MessageChannel');
  });

  // Announce that the content script is ready
  window.dispatchEvent(new CustomEvent('appmeee-extension-ready'));
})();
