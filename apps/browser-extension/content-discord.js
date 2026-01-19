// AppMeee Connector - Discord Content Script
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)

(function() {
  'use strict';

  // Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
  const api = typeof browser !== 'undefined' ? browser : chrome;

  // Don't run on non-Discord pages (proper hostname validation)
  const hostname = window.location.hostname;
  if (hostname !== 'discord.com' && !hostname.endsWith('.discord.com')) return;

  // Extract token from localStorage (Discord stores it differently)
  function getDiscordToken() {
    try {
      // Discord stores token in various places, try common ones
      // Method 1: localStorage token key
      const token = localStorage.getItem('token');
      if (token) {
        // Remove quotes if present
        return token.replace(/"/g, '');
      }

      // Method 2: Check for token in other storage
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        const value = localStorage.getItem(key);
        if (value && value.includes('mfa.') || (value && value.length > 50 && value.match(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/))) {
          return value.replace(/"/g, '');
        }
      }
    } catch (e) {
      console.error('[AppMeee] Failed to extract Discord token:', e);
    }
    return null;
  }

  // Create and add the floating button
  function addConnectButton() {
    // Check if button already exists
    if (document.getElementById('appmeee-connect-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'appmeee-connect-btn';
    btn.innerHTML = '📤 Send to AppMeee';
    btn.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 99999;
      padding: 12px 20px;
      background: linear-gradient(135deg, #5865F2 0%, #4752C4 100%);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 15px rgba(88, 101, 242, 0.4);
      transition: all 0.2s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    btn.onmouseover = () => {
      btn.style.transform = 'scale(1.05)';
      btn.style.boxShadow = '0 6px 20px rgba(88, 101, 242, 0.5)';
    };
    btn.onmouseout = () => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 4px 15px rgba(88, 101, 242, 0.4)';
    };

    btn.onclick = async () => {
      btn.innerHTML = '⏳ Connecting...';
      btn.disabled = true;
      btn.style.opacity = '0.7';

      const token = getDiscordToken();
      if (!token) {
        alert('❌ Could not find Discord token. Make sure you are logged in.');
        resetButton();
        return;
      }

      // Send message to background script to store credentials AND notify AppMeee tab
      // Use Promise-based API for cross-browser compatibility
      (async () => {
        try {
          const response = await api.runtime.sendMessage({ type: 'CONNECT_DISCORD_AND_NOTIFY', token });

          if (response.success) {
            btn.innerHTML = '✅ Sent to AppMeee!';
            btn.style.background = 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)';

            // Close this tab after a brief delay
            setTimeout(async () => {
              btn.innerHTML = '✅ Closing tab...';
              await api.runtime.sendMessage({ type: 'CLOSE_TAB' });
            }, 1500);
          } else {
            alert('❌ ' + (response.error || 'Unknown error'));
            resetButton();
          }
        } catch (err) {
          alert('❌ Extension error: ' + err.message);
          resetButton();
        }
      })();

      function resetButton() {
        btn.innerHTML = '📤 Send to AppMeee';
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
