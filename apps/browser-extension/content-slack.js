// AppMeee Connector - Slack Content Script
// Cross-browser compatible (Chrome, Firefox, Safari, Opera, Edge, Brave, Arc)

(function() {
  'use strict';

  // Browser API compatibility - use 'browser' if available (Firefox), else 'chrome'
  const api = typeof browser !== 'undefined' ? browser : chrome;

  // Don't run on non-Slack pages (proper hostname validation)
  const hostname = window.location.hostname;
  if (hostname !== 'slack.com' && !hostname.endsWith('.slack.com')) return;

  // Get current team ID from URL (format: app.slack.com/client/TEAM_ID/CHANNEL_ID)
  function getCurrentTeamId() {
    const match = window.location.pathname.match(/\/client\/([A-Z0-9]+)/i);
    return match ? match[1] : null;
  }

  // Extract token from localStorage for the CURRENT workspace
  function getSlackToken() {
    try {
      const config = localStorage.getItem('localConfig_v2');
      if (config) {
        const parsed = JSON.parse(config);
        if (parsed.teams) {
          // Get the team ID from the current URL
          const currentTeamId = getCurrentTeamId();

          if (currentTeamId && parsed.teams[currentTeamId]) {
            // Return token for the workspace the user is currently viewing
            console.log('[AppMeee] Extracting token for team:', currentTeamId);
            return parsed.teams[currentTeamId].token;
          }

          // Fallback: if URL parsing failed, use first team
          const teamIds = Object.keys(parsed.teams);
          if (teamIds.length > 0) {
            console.warn('[AppMeee] Could not determine current team, using first team:', teamIds[0]);
            return parsed.teams[teamIds[0]].token;
          }
        }
      }
    } catch (e) {
      console.error('[AppMeee] Failed to extract Slack token:', e);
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
      background: linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%);
      color: white;
      border: none;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 15px rgba(124, 58, 237, 0.4);
      transition: all 0.2s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    btn.onmouseover = () => {
      btn.style.transform = 'scale(1.05)';
      btn.style.boxShadow = '0 6px 20px rgba(124, 58, 237, 0.5)';
    };
    btn.onmouseout = () => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 4px 15px rgba(124, 58, 237, 0.4)';
    };

    btn.onclick = async () => {
      btn.innerHTML = '⏳ Connecting...';
      btn.disabled = true;
      btn.style.opacity = '0.7';

      const token = getSlackToken();
      if (!token) {
        alert('❌ Could not find Slack token. Make sure you are logged into a workspace.');
        resetButton();
        return;
      }

      // Send message to background script to store credentials AND notify AppMeee tab
      // Use Promise-based API for cross-browser compatibility
      (async () => {
        try {
          const response = await api.runtime.sendMessage({ type: 'CONNECT_SLACK_AND_NOTIFY', token });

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
    // Small delay to ensure localStorage is populated
    setTimeout(addConnectButton, 1000);
  }
})();
