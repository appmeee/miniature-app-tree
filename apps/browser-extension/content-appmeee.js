// AppMeee Connector - AppMeee Page Content Script
// Receives messages from background script and dispatches to the page

(function() {
  'use strict';

  console.log('[AppMeee Extension] Content script loaded on AppMeee page');

  // Listen for messages from the background script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[AppMeee Extension] Received message:', message.type);

    if (message.type === 'APPMEEE_CREDENTIALS') {
      // Dispatch a custom event that the React app can listen for
      const event = new CustomEvent('appmeee-extension-credentials', {
        detail: {
          platform: message.platform,
          credentials: message.credentials
        }
      });
      window.dispatchEvent(event);
      console.log('[AppMeee Extension] Dispatched credentials event for:', message.platform);
      sendResponse({ success: true });
    }

    return true;
  });

  // Announce that the content script is ready
  window.dispatchEvent(new CustomEvent('appmeee-extension-ready'));
})();
