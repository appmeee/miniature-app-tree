// AppMeee Connector - Facebook Messenger Content Script
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)
// Extracts cookies for mautrix-meta bridge authentication

(function() {
  'use strict';

  // Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
  const api = typeof browser !== 'undefined' ? browser : chrome;

  // Don't run on non-Facebook/Messenger pages (proper hostname validation)
  const hostname = window.location.hostname;
  const isFacebook = hostname === 'facebook.com' || hostname.endsWith('.facebook.com');
  const isMessenger = hostname === 'messenger.com' || hostname.endsWith('.messenger.com');
  if (!isFacebook && !isMessenger) return;

  // Create and add the floating button
  function addConnectButton() {
    // Check if button already exists
    if (document.getElementById('appmeee-connect-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'appmeee-connect-btn';
    btn.textContent = '\uD83D\uDCE4 Send to AppMeee';
    btn.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 99999;
      padding: 12px 20px;
      background: linear-gradient(135deg, #0084ff 0%, #0066cc 100%);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 15px rgba(0, 132, 255, 0.4);
      transition: all 0.2s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    btn.onmouseover = () => {
      btn.style.transform = 'scale(1.05)';
      btn.style.boxShadow = '0 6px 20px rgba(0, 132, 255, 0.5)';
    };
    btn.onmouseout = () => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 4px 15px rgba(0, 132, 255, 0.4)';
    };

    btn.onclick = async () => {
      btn.textContent = '\u23F3 Connecting...';
      btn.disabled = true;
      btn.style.opacity = '0.7';

      // Send message to background script to extract cookies AND notify AppMeee tab
      // Background script has access to cookies API for HTTP-only cookies
      (async () => {
        try {
          const response = await api.runtime.sendMessage({ type: 'CONNECT_MESSENGER_AND_NOTIFY' });

          if (response.success) {
            btn.textContent = '\u2705 Sent to AppMeee!';
            btn.style.background = 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)';

            // Close this tab after a brief delay
            setTimeout(async () => {
              btn.textContent = '\u2705 Closing tab...';
              await api.runtime.sendMessage({ type: 'CLOSE_TAB' });
            }, 1500);
          } else {
            alert('\u274C ' + (response.error || 'Unknown error'));
            resetButton();
          }
        } catch (err) {
          alert('\u274C Extension error: ' + err.message);
          resetButton();
        }
      })();

      function resetButton() {
        btn.textContent = '\uD83D\uDCE4 Send to AppMeee';
        btn.disabled = false;
        btn.style.opacity = '1';
      }
    };

    document.body.appendChild(btn);
  }

  // Wait for page to load, then add button
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addConnectButton);
  } else {
    setTimeout(addConnectButton, 1000);
  }
})();
